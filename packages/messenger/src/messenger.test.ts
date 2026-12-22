import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ORIGIN, get, load } from "./messenger";
import type { LoaderApi, MessengerState } from "./types";

/**
 * A stand-in for `widget.js`. jsdom does not run external scripts, so the
 * test installs what the loader would have installed and fires the tag's
 * `load` event — the same moment the real one exposes `window.dastyar24`.
 */
function fakeLoader() {
  const listeners = new Map<string, Set<(detail: unknown) => void>>();
  const state: MessengerState = { ready: false, open: false, unread: 0, inline: false };
  const api = {
    identify: vi.fn(),
    // The real one seats the frame at once, so getState() says so straight after.
    mount: vi.fn(() => {
      state.inline = true;
    }),
    unmount: vi.fn(() => {
      state.inline = false;
    }),
    destroy: vi.fn(() => {
      window.__dastyar24Loaded = false;
    }),
    open: vi.fn(() => emit("state", { open: true })),
    close: vi.fn(() => emit("state", { open: false })),
    toggle: vi.fn(() => emit("state", { open: !state.open })),
    update: vi.fn(),
    logout: vi.fn(() => Promise.resolve()),
    getState: () => ({ ...state }),
    on: vi.fn((name: string, handler: (detail: unknown) => void) => {
      let set = listeners.get(name);
      if (!set) listeners.set(name, (set = new Set()));
      set.add(handler);
      if (name === "ready" && state.ready) handler({});
      return () => set.delete(handler);
    }),
    off: vi.fn(),
  } satisfies LoaderApi;

  function emit(name: string, detail: Record<string, unknown> = {}) {
    if (name === "state") {
      const wasOpen = state.open;
      const had = state.unread;
      if (typeof detail.open === "boolean") state.open = detail.open;
      if (typeof detail.unread === "number") state.unread = detail.unread;
      if (state.open !== wasOpen) emit(state.open ? "open" : "close");
      if (state.unread !== had) emit("unread", { count: state.unread });
      return;
    }
    if (name === "ready") state.ready = true;
    for (const handler of listeners.get(name) ?? []) handler(detail);
  }

  function install() {
    window.dastyar24 = api;
    window.__dastyar24Loaded = true;
  }

  return { api, state, emit, install, listeners };
}

/** The tag `load()` injected, and the moment its script "arrives". */
function tag(): HTMLScriptElement {
  const script = document.head.querySelector<HTMLScriptElement>("script[data-goya24-sdk]");
  if (!script) throw new Error("no sdk script tag");
  return script;
}

function arrive(loader: ReturnType<typeof fakeLoader>) {
  loader.install();
  tag().dispatchEvent(new Event("load"));
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  get()?.destroy();
  delete window.dastyar24;
  delete window.__dastyar24Loaded;
  document.head.innerHTML = "";
  vi.restoreAllMocks();
});

describe("load()", () => {
  it("injects one loader tag with the options as data attributes", () => {
    load({
      key: "d24_pk_abc",
      locale: "fa",
      theme: "dark",
      alignment: "left",
      padding: { x: 24, y: 32 },
      user: {
        id: "u1",
        hash: "h1",
        email: "s@example.com",
        name: "Sara",
        phone: "09123456789",
        traits: { plan: "growth" },
      },
    });
    const script = tag();
    expect(script.async).toBe(true);
    expect(script.src).toBe(`${DEFAULT_ORIGIN}/widget.js`);
    expect(script.dataset.key).toBe("d24_pk_abc");
    expect(script.dataset.locale).toBe("fa");
    expect(script.dataset.theme).toBe("dark");
    expect(script.dataset.alignment).toBe("left");
    expect(script.dataset.horizontalPadding).toBe("24");
    expect(script.dataset.verticalPadding).toBe("32");
    // The phone rides with the rest: with id and hash the loader puts it in
    // the signed boot, where it used to be dropped before it got there.
    expect(JSON.parse(script.dataset.user!)).toEqual({
      id: "u1",
      hash: "h1",
      email: "s@example.com",
      name: "Sara",
      phone: "09123456789",
      traits: { plan: "growth" },
    });
  });

  it("hides our launcher only when asked, and never says so otherwise", () => {
    load({ key: "d24_pk_abc", launcher: false });
    expect(tag().dataset.launcher).toBe("none");

    get()?.destroy();
    delete window.dastyar24;
    delete window.__dastyar24Loaded;
    document.head.innerHTML = "";

    // The default and an explicit `true` both leave the attribute off: the
    // loader draws the bubble unless the tag says "none".
    load({ key: "d24_pk_abc", launcher: true });
    expect(tag().dataset.launcher).toBeUndefined();
  });

  it("leaves out what was not given, and points at a custom origin", () => {
    load({ key: "d24_pk_abc", origin: "https://support.shop.example/" });
    const script = tag();
    expect(script.src).toBe("https://support.shop.example/widget.js");
    expect(script.dataset.locale).toBeUndefined();
    expect(script.dataset.user).toBeUndefined();
    expect(script.dataset.userToken).toBeUndefined();
    expect(script.dataset.launcher).toBeUndefined();
  });

  it("puts a JWT on the tag as data-user-token, and still carries a legacy user", () => {
    load({
      key: "d24_pk_abc",
      userToken: "  jwt.for.sara  ",
      user: { id: "u1", hash: "h1", name: "Sara" },
    });
    const script = tag();
    expect(script.dataset.userToken).toBe("jwt.for.sara");
    expect(JSON.parse(script.dataset.user!)).toEqual({ id: "u1", hash: "h1", name: "Sara" });
  });

  it("carries user.token inside data-user when that is how the JWT was given", () => {
    load({ key: "d24_pk_abc", user: { token: "jwt.for.sara", name: "Sara" } });
    expect(JSON.parse(tag().dataset.user!)).toEqual({ token: "jwt.for.sara", name: "Sara" });
    expect(tag().dataset.userToken).toBeUndefined();
  });

  it("leaves out an empty userToken", () => {
    load({ key: "d24_pk_abc", userToken: "   " });
    expect(tag().dataset.userToken).toBeUndefined();
  });

  it("refuses a missing key or a bad origin before touching the page", () => {
    expect(() => load({ key: "" })).toThrow(/`key` is required/);
    expect(() => load({ key: "d24_pk_abc", origin: "goya24.com" })).toThrow(/bare origin/);
    expect(() => load({ key: "d24_pk_abc", origin: "https://goya24.com/fa" })).toThrow(
      /bare origin/,
    );
    expect(document.head.querySelector("script")).toBeNull();
  });

  it("is idempotent: a second call returns the same instance and warns on a different key", () => {
    const first = load({ key: "d24_pk_one" });
    expect(load({ key: "d24_pk_one" })).toBe(first);
    expect(load({ key: "d24_pk_two" })).toBe(first);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("different key"));
    expect(document.head.querySelectorAll("script")).toHaveLength(1);
  });

  it("adopts a loader the site's own script tag already installed", () => {
    const loader = fakeLoader();
    loader.install();
    loader.state.ready = true;
    const messenger = load({ key: "d24_pk_abc" });
    expect(document.head.querySelector("script")).toBeNull();
    expect(messenger.getState().ready).toBe(true);
    messenger.open();
    expect(loader.api.open).toHaveBeenCalledOnce();
  });
});

describe("calls before the loader arrives", () => {
  it("are queued and run once, in order", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    messenger.open();
    messenger.identify({
      email: "s@example.com",
      name: "Sara",
      phone: "09123456789",
      traits: { plan: "growth" },
    });
    messenger.update({ launcher: false });
    expect(loader.api.open).not.toHaveBeenCalled();

    arrive(loader);

    expect(loader.api.open).toHaveBeenCalledOnce();
    expect(loader.api.identify).toHaveBeenCalledWith({
      email: "s@example.com",
      name: "Sara",
      phone: "09123456789",
      attributes: { plan: "growth" },
    });
    expect(loader.api.update).toHaveBeenCalledWith({ launcher: false });
  });
});

describe("update({ suggestions })", () => {
  it("sends the page's own questions, none, or the workspace's back, and refuses anything else", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);

    messenger.update({ suggestions: ["کدوم ساز برای شروع خوبه؟"] });
    messenger.update({ suggestions: false });
    messenger.update({ suggestions: null });
    messenger.update({ suggestions: "none" as never });
    messenger.update({ suggestions: [1] as never });

    expect(loader.api.update.mock.calls).toEqual([
      [{ suggestions: ["کدوم ساز برای شروع خوبه؟"] }],
      [{ suggestions: false }],
      [{ suggestions: null }],
    ]);
    expect(console.warn).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("suggestions is a list of questions, false or null"),
    );
  });
});

describe("update()", () => {
  it("sends only the keys given, and null to hand one back to the workspace", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);

    messenger.update({ launcher: false });
    messenger.update({ alignment: "left", padding: { y: 96 } });
    messenger.update({ launcher: true, alignment: null, padding: null });
    messenger.update({ padding: { x: null, y: 40 } });

    expect(loader.api.update.mock.calls).toEqual([
      [{ launcher: false }],
      [{ alignment: "left", padding: { y: 96 } }],
      [{ launcher: true, alignment: null, padding: null }],
      [{ padding: { x: null, y: 40 } }],
    ]);
  });

  it("refuses what the loader would ignore, and sends nothing for nothing", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);

    messenger.update({});
    messenger.update(null as never);
    messenger.update("left" as never);
    messenger.update({ launcher: "none" as never });
    messenger.update({ alignment: "center" as never });
    messenger.update({ padding: 40 as never });
    messenger.update({ padding: { x: "40px" as never, y: Number.NaN } });
    expect(loader.api.update).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledTimes(5);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('"left", "right" or null'));

    // A bad key does not take the good ones with it.
    messenger.update({ alignment: "center" as never, launcher: false });
    expect(loader.api.update).toHaveBeenCalledWith({ launcher: false });
  });

  it("says once, and does not throw, when the loader is older than update()", () => {
    const loader = fakeLoader();
    window.dastyar24 = { identify: loader.api.identify, destroy: loader.api.destroy };
    window.__dastyar24Loaded = true;
    const messenger = load({ key: "d24_pk_abc" });

    messenger.update({ launcher: false });
    messenger.update({ launcher: true });

    expect(console.warn).toHaveBeenCalledOnce();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("has no update()"));
  });
});

describe("mount() and unmount()", () => {
  it("are queued until the loader exists, then run in the order they were called", () => {
    const loader = fakeLoader();
    const block = document.createElement("div");
    document.body.appendChild(block);
    const messenger = load({ key: "d24_pk_abc" });

    messenger.mount(block, { radius: 20 });
    messenger.unmount();
    messenger.mount("#help");
    // Nothing exists to call yet: window.dastyar24 is installed by the loader.
    expect(window.dastyar24).toBeUndefined();

    arrive(loader);

    expect(loader.api.mount.mock.calls).toEqual([
      [block, { radius: 20 }],
      ["#help", undefined],
    ]);
    expect(loader.api.unmount).toHaveBeenCalledOnce();
    expect(loader.api.mount.mock.invocationCallOrder[0]).toBeLessThan(
      loader.api.unmount.mock.invocationCallOrder[0]!,
    );
    expect(loader.api.unmount.mock.invocationCallOrder[0]).toBeLessThan(
      loader.api.mount.mock.invocationCallOrder[1]!,
    );
    block.remove();
  });

  it("passes the element, a whole look, and unmount() with no arguments", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    const block = document.createElement("section");
    const look = {
      radius: 16,
      followUps: false,
      accent: "#7a4a2a",
      header: ["#1f2a44", "#4a2c1a"],
      background: "#fbf6ef",
      title: "Coffee help",
      subtitle: "Usually answers at once",
      avatar: "https://shop.example/a.png",
      greeting: "Hi!",
      greetingStyle: "bubble",
      suggestionStyle: "chips",
      restart: true,
      placeholder: "Ask about an order",
      send: "label",
      attachments: false,
      voice: false,
      font: "lalezar",
    } as const;

    messenger.mount(block, look);
    messenger.unmount();

    expect(loader.api.mount).toHaveBeenCalledWith(block, look);
    // A copy, so a look the page changes afterwards is not changed under us.
    expect(loader.api.mount.mock.calls[0]![1]).not.toBe(look);
    expect(loader.api.unmount).toHaveBeenCalledWith();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("re-mounts the same element when only the look changes, font included", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    const block = document.createElement("div");

    messenger.mount(block, { font: "lalezar" });
    messenger.mount(block, { font: "default", restart: "Start over" });

    expect(loader.api.mount.mock.calls).toEqual([
      [block, { font: "lalezar" }],
      [block, { font: "default", restart: "Start over" }],
    ]);
  });

  it("leaves out a look field of the wrong shape, keeps the rest, and says which", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    const block = document.createElement("div");

    messenger.mount(block, {
      radius: "16px" as never,
      title: 42 as never,
      header: ["#000"] as never,
      voice: true as never,
      colour: "red",
      accent: "#123456",
      followUps: undefined,
    } as never);

    expect(loader.api.mount).toHaveBeenCalledWith(block, { accent: "#123456" });
    expect(console.warn).toHaveBeenCalledTimes(5);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("radius is a number of px"));
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('a look has no "colour"'));
  });

  it("refuses a target that is not an element or a selector, before queueing anything", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });

    messenger.mount(null as never);
    messenger.mount("  ");
    messenger.mount({} as never);
    messenger.mount(document.createTextNode("x") as never);
    arrive(loader);

    expect(loader.api.mount).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledTimes(4);
  });

  it("reports `inline` from the loader, which moves the frame without an event", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    expect(messenger.getState().inline).toBe(false);
    arrive(loader);

    messenger.mount(document.createElement("div"));
    expect(messenger.getState().inline).toBe(true);
    // A marked block the page removed, say: no event, and still right.
    loader.state.inline = false;
    expect(messenger.getState().inline).toBe(false);
  });

  it("says once, and does not throw, when the loader is older than mount()", () => {
    const loader = fakeLoader();
    window.dastyar24 = { identify: loader.api.identify, destroy: loader.api.destroy };
    window.__dastyar24Loaded = true;
    const messenger = load({ key: "d24_pk_abc" });

    messenger.mount("#help");
    messenger.mount("#help", { radius: 8 });
    messenger.unmount();

    expect(console.warn).toHaveBeenCalledOnce();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("has no mount()"));
    expect(messenger.getState().inline).toBe(false);
  });

  it("does nothing after destroy()", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    messenger.destroy();

    messenger.mount("#help");
    messenger.unmount();

    expect(loader.api.mount).not.toHaveBeenCalled();
    expect(loader.api.unmount).not.toHaveBeenCalled();
  });
});

describe("state and events", () => {
  it("resolves `ready` and reports open, close and unread as the loader does", async () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    const seen: string[] = [];
    messenger.on("ready", () => seen.push("ready"));
    messenger.on("open", () => seen.push("open"));
    messenger.on("close", () => seen.push("close"));
    messenger.on("unread", ({ count }) => seen.push(`unread:${count}`));

    arrive(loader);
    expect(messenger.getState().ready).toBe(false);
    loader.emit("ready");
    await messenger.ready;
    expect(messenger.getState().ready).toBe(true);

    loader.emit("state", { unread: 2 });
    expect(messenger.getState().unread).toBe(2);
    messenger.open();
    expect(messenger.getState()).toEqual({ ready: true, open: true, unread: 0, inline: false });
    messenger.close();
    expect(messenger.getState().open).toBe(false);

    expect(seen).toEqual(["ready", "unread:2", "open", "close"]);
  });

  it("passes the conversation on: each message and a teammate's typing", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    const heard: unknown[] = [];
    messenger.on("message", (m) => heard.push(["message", m.id, m.author, m.text]));
    messenger.on("typing", (t) => heard.push(["typing", t.typing, t.name]));
    arrive(loader);
    loader.emit("typing", { typing: true, name: "Sara" });
    loader.emit("message", {
      id: "m1",
      conversationId: "c1",
      author: "human",
      authorName: "Sara",
      text: "Shipped today.",
      attachments: [],
      at: null,
    });
    loader.emit("typing", { typing: false, name: null });
    expect(heard).toEqual([
      ["typing", true, "Sara"],
      ["message", "m1", "human", "Shipped today."],
      ["typing", false, null],
    ]);
  });

  it("tells a late `ready` listener straight away", async () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    loader.emit("ready");
    const handler = vi.fn();
    messenger.on("ready", handler);
    expect(handler).toHaveBeenCalledOnce();
  });

  it("unsubscribes, and one throwing listener does not silence the next", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    const bad = vi.fn(() => {
      throw new Error("page bug");
    });
    const good = vi.fn();
    const off = messenger.on("open", bad);
    messenger.on("open", good);
    arrive(loader);

    messenger.open();
    expect(bad).toHaveBeenCalledOnce();
    expect(good).toHaveBeenCalledOnce();
    expect(console.error).toHaveBeenCalled();

    off();
    messenger.close();
    messenger.open();
    expect(bad).toHaveBeenCalledOnce();
    expect(good).toHaveBeenCalledTimes(2);
  });

  it("reports a loader that could not be fetched", () => {
    const messenger = load({ key: "d24_pk_abc" });
    const handler = vi.fn();
    messenger.on("error", handler);
    tag().dispatchEvent(new Event("error"));
    expect(handler).toHaveBeenCalledWith({ reason: expect.stringContaining("/widget.js") });
  });

  it("reports a loader that ran but installed nothing", () => {
    const messenger = load({ key: "d24_pk_abc" });
    const handler = vi.fn();
    messenger.on("error", handler);
    tag().dispatchEvent(new Event("load"));
    expect(handler).toHaveBeenCalledWith({ reason: expect.stringContaining("installed nothing") });
  });
});

describe("logout()", () => {
  it("asks the loader to end the session, then lets load() start over", async () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc", userToken: "jwt.for.sara" });
    arrive(loader);

    await messenger.logout();

    expect(loader.api.logout).toHaveBeenCalledOnce();
    expect(loader.api.destroy).toHaveBeenCalledOnce();
    expect(get()).toBeNull();
    expect(document.head.querySelector("script")).toBeNull();

    const again = load({ key: "d24_pk_abc" });
    expect(again).not.toBe(messenger);
    expect(tag().dataset.userToken).toBeUndefined();
  });

  it("is queued until the loader arrives", async () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    const done = messenger.logout();
    expect(loader.api.logout).not.toHaveBeenCalled();

    arrive(loader);
    await done;

    expect(loader.api.logout).toHaveBeenCalledOnce();
    expect(get()).toBeNull();
  });

  it("says once, and does not throw, when the loader is older than logout()", async () => {
    const loader = fakeLoader();
    window.dastyar24 = { identify: loader.api.identify, destroy: loader.api.destroy };
    window.__dastyar24Loaded = true;
    const messenger = load({ key: "d24_pk_abc" });

    await messenger.logout();
    await messenger.logout();

    expect(console.warn).toHaveBeenCalledOnce();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("has no logout()"));
    expect(get()).toBe(messenger);
  });

  it("still takes the messenger down when the loader's logout() rejects", async () => {
    const loader = fakeLoader();
    loader.api.logout.mockRejectedValue(new Error("frame gone"));
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);

    await messenger.logout();

    expect(console.error).toHaveBeenCalled();
    expect(get()).toBeNull();
  });

  it("still takes the messenger down when the loader's logout() throws", async () => {
    const loader = fakeLoader();
    loader.api.logout.mockImplementation(() => {
      throw new Error("old promise");
    });
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);

    await messenger.logout();

    expect(console.error).toHaveBeenCalled();
    expect(get()).toBeNull();
  });

  it("resolves at once after destroy(), and when destroy() cuts a queued logout short", async () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    const queued = messenger.logout();
    messenger.destroy();
    await queued;
    await messenger.logout();
    expect(loader.api.logout).not.toHaveBeenCalled();
  });
});

describe("destroy()", () => {
  it("takes the messenger down, drops listeners, and lets load() start over", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    const handler = vi.fn();
    messenger.on("open", handler);

    messenger.destroy();

    expect(loader.api.destroy).toHaveBeenCalledOnce();
    expect(document.head.querySelector("script")).toBeNull();
    expect(get()).toBeNull();
    // Nothing after the end: calls are dropped, not queued for a ghost.
    messenger.open();
    messenger.update({ launcher: false });
    expect(loader.api.open).not.toHaveBeenCalled();
    expect(loader.api.update).not.toHaveBeenCalled();
    expect(messenger.getState()).toEqual({ ready: false, open: false, unread: 0, inline: false });

    const again = load({ key: "d24_pk_abc" });
    expect(again).not.toBe(messenger);
    expect(document.head.querySelectorAll("script")).toHaveLength(1);
  });
});

describe("the edges", () => {
  it("get() is null before load() and after destroy()", () => {
    expect(get()).toBeNull();
    const messenger = load({ key: "d24_pk_abc" });
    expect(get()).toBe(messenger);
    messenger.destroy();
    expect(get()).toBeNull();
  });

  it("toggle() reaches the loader, and identify() ignores what is not a user", () => {
    const loader = fakeLoader();
    const messenger = load({ key: "d24_pk_abc" });
    arrive(loader);
    messenger.toggle();
    expect(loader.api.toggle).toHaveBeenCalledOnce();
    messenger.identify(null as never);
    messenger.identify("sara" as never);
    expect(loader.api.identify).not.toHaveBeenCalled();
  });

  it("survives a loader whose destroy() throws, and one with no event API", () => {
    const loader = fakeLoader();
    loader.api.destroy.mockImplementation(() => {
      throw new Error("old loader");
    });
    // An older widget.js: identify and destroy only.
    const bare = { identify: loader.api.identify, destroy: loader.api.destroy };
    window.dastyar24 = bare;
    window.__dastyar24Loaded = true;
    const messenger = load({ key: "d24_pk_abc" });
    messenger.open(); // nothing to call; must not throw
    messenger.destroy();
    expect(console.error).toHaveBeenCalled();
    expect(get()).toBeNull();
  });
});

describe("outside a browser", () => {
  it("load() says to call it from an effect, and rejects a non-object", () => {
    expect(() => load("d24_pk_abc" as never)).toThrow(/options object/);
    vi.stubGlobal("document", undefined);
    try {
      expect(() => load({ key: "d24_pk_abc" })).toThrow(/needs a browser/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
