import { afterEach, describe, expect, it, vi } from "vitest";
import { connect } from "./headless";
import type { LoaderApi } from "./types";

/** The tag `connect()` injected for the core. */
function tags(): HTMLScriptElement[] {
  return [...document.head.querySelectorAll<HTMLScriptElement>("script[data-goya24-headless]")];
}

/** What headless.js installs: `connect` on the loader's object. jsdom runs no
 *  external script, so the test installs it and fires the tag's `load`. */
function arrive(client: unknown = { workspace: { name: "Shop" } }) {
  const api = { identify: vi.fn(), destroy: vi.fn(), connect: vi.fn(async () => client) };
  window.dastyar24 = api as LoaderApi;
  for (const tag of tags()) tag.dispatchEvent(new Event("load"));
  return api;
}

afterEach(() => {
  delete window.dastyar24;
  document.head.innerHTML = "";
  vi.restoreAllMocks();
});

describe("connect()", () => {
  it("loads headless.js once from the origin and hands back its client", async () => {
    const first = connect({ key: " d24_pk_abc ", origin: "https://support.example.com/" });
    const second = connect({ key: "d24_pk_abc", origin: "https://support.example.com" });
    await Promise.resolve();
    expect(tags()).toHaveLength(1);
    expect(tags()[0].src).toBe("https://support.example.com/headless.js");
    const client = { workspace: { name: "Shop" } };
    const api = arrive(client);
    await expect(first).resolves.toBe(client);
    await expect(second).resolves.toBe(client);
    expect(api.connect).toHaveBeenCalledWith({
      key: "d24_pk_abc",
      origin: "https://support.example.com",
      user: undefined,
    });
  });

  it("defaults to goya24.com and carries a signed user", async () => {
    const pending = connect({
      key: "d24_pk_abc",
      user: { id: 42 as unknown as string, hash: "f00", name: "Sara", traits: { tier: "gold" } },
    });
    await Promise.resolve();
    expect(tags()[0].src).toBe("https://goya24.com/headless.js");
    const api = arrive();
    await pending;
    expect(api.connect).toHaveBeenCalledWith({
      key: "d24_pk_abc",
      origin: "https://goya24.com",
      user: { id: "42", hash: "f00", name: "Sara", traits: { tier: "gold" } },
    });
  });

  it("forwards a JWT from userToken as user.token", async () => {
    const api = arrive();
    await connect({ key: "d24_pk_abc", userToken: "  jwt.for.sara  " });
    expect(api.connect).toHaveBeenCalledWith({
      key: "d24_pk_abc",
      origin: "https://goya24.com",
      user: { token: "jwt.for.sara" },
    });
  });

  it("forwards user.token and still carries profile fields", async () => {
    const api = arrive();
    await connect({
      key: "d24_pk_abc",
      user: { token: "jwt.for.sara", name: "Sara", traits: { tier: "gold" } },
    });
    expect(api.connect).toHaveBeenCalledWith({
      key: "d24_pk_abc",
      origin: "https://goya24.com",
      user: { name: "Sara", traits: { tier: "gold" }, token: "jwt.for.sara" },
    });
  });

  it("lets userToken win over user.token and a legacy HMAC user", async () => {
    const api = arrive();
    await connect({
      key: "d24_pk_abc",
      userToken: "jwt.preferred",
      user: { id: "42", hash: "f00", token: "jwt.other", name: "Sara" },
    });
    expect(api.connect).toHaveBeenCalledWith({
      key: "d24_pk_abc",
      origin: "https://goya24.com",
      user: { id: "42", hash: "f00", name: "Sara", token: "jwt.preferred" },
    });
  });

  it("uses a core already on the page instead of loading another", async () => {
    const api = arrive();
    await connect({ key: "d24_pk_abc" });
    expect(tags()).toHaveLength(0);
    expect(api.connect).toHaveBeenCalledTimes(1);
  });

  it("passes the server's refusal on", async () => {
    const refusal = Object.assign(new Error("workspace_not_found"), {
      code: "workspace_not_found",
      status: 404,
    });
    window.dastyar24 = {
      identify: vi.fn(),
      destroy: vi.fn(),
      connect: vi.fn(async () => {
        throw refusal;
      }),
    } as LoaderApi;
    await expect(connect({ key: "d24_pk_nope" })).rejects.toMatchObject({
      code: "workspace_not_found",
    });
  });

  it("says so when the script cannot load, and tries again next time", async () => {
    const pending = connect({ key: "d24_pk_abc", origin: "https://down.example.com" });
    await Promise.resolve();
    tags()[0].dispatchEvent(new Event("error"));
    await expect(pending).rejects.toThrow("could not load https://down.example.com/headless.js");
    document.head.innerHTML = "";
    void connect({ key: "d24_pk_abc", origin: "https://down.example.com" }).catch(() => {});
    await Promise.resolve();
    expect(tags()).toHaveLength(1);
  });

  it("refuses a missing key and an origin that is not one", async () => {
    await expect(connect({ key: "" })).rejects.toThrow(/key/);
    await expect(
      connect({ key: "d24_pk_abc", origin: "https://x.example.com/path" }),
    ).rejects.toThrow(/bare origin/);
  });
});
