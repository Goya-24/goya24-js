import { DEFAULT_ORIGIN } from "./messenger";
import type { HeadlessMessenger, HeadlessOptions, LoaderApi, User } from "./types";

/** Marks the tag this package injected for the headless core. */
const SCRIPT_ATTRIBUTE = "data-goya24-headless";

/** One script per origin, however many times `connect()` is called. */
const loading = new Map<string, Promise<LoaderApi>>();

function installed(): LoaderApi | null {
  const api = window.dastyar24;
  return api && typeof api.connect === "function" ? api : null;
}

function loadCore(origin: string): Promise<LoaderApi> {
  const ready = installed();
  if (ready) return Promise.resolve(ready);
  let pending = loading.get(origin);
  if (pending) return pending;
  pending = new Promise<LoaderApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = `${origin}/headless.js`;
    script.setAttribute(SCRIPT_ATTRIBUTE, "");
    script.addEventListener("load", () => {
      const api = installed();
      if (api) resolve(api);
      else reject(new Error(`@goya24/messenger: ${script.src} ran but installed no connect()`));
    });
    script.addEventListener("error", () => {
      loading.delete(origin);
      reject(new Error(`@goya24/messenger: could not load ${script.src}`));
    });
    document.head.appendChild(script);
  });
  loading.set(origin, pending);
  return pending;
}

/** A JWT the headless core should boot with, or empty when there is none. */
function tokenOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function signed(user: User | undefined, userToken?: string): Record<string, unknown> | undefined {
  const token = tokenOf(userToken) || tokenOf(user?.token);
  if (!user && !token) return undefined;
  const out: Record<string, unknown> = {};
  if (user) {
    if (user.id !== undefined) out.id = String(user.id);
    if (user.hash) out.hash = user.hash;
    if (user.email) out.email = user.email;
    if (user.name) out.name = user.name;
    if (user.phone) out.phone = user.phone;
    if (user.plan) out.plan = user.plan;
    if (user.traits && Object.keys(user.traits).length) out.traits = user.traits;
  }
  // JWT first: the core reads `user.token` as `userToken` on boot. A
  // top-level `userToken` wins over `user.token`; profile fields still ride
  // along as claims when there is no proven identity.
  if (token) out.token = token;
  return out;
}

/**
 * Connect a visitor for **your own chat window**: no frame, no bubble — the
 * messages, the answer as it is written, typing and state, as events, and
 * you draw everything.
 *
 * The core (`headless.js`) is served by goya24, like the messenger
 * itself, so a fix on the server reaches every site without a redeploy; this
 * function loads it once and hands back its client. The visitor is the
 * messenger's own on this site, so pages with the messenger and pages with
 * your window share one history.
 *
 * ```ts
 * const chat = await connect({ key: "d24_pk_…", userToken: tokenFromYourServer });
 * const conversation = await chat.open();
 * conversation.on("message", (m) => draw(m));
 * conversation.on("stream", ({ turnId, text }) => drawDraft(turnId, text));
 * conversation.on("typing", ({ typing, name }) => dots(typing, name));
 * await conversation.send("Where is my order?");
 * ```
 *
 * Rejects with an error carrying `code` (`workspace_not_found`, …) when the
 * workspace refuses. Browser-only.
 */
export async function connect(options: HeadlessOptions): Promise<HeadlessMessenger> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error(
      "@goya24/messenger: connect() needs a browser. Call it from an effect, after hydration.",
    );
  }
  const key = typeof options?.key === "string" ? options.key.trim() : "";
  if (!key) {
    throw new TypeError(
      "@goya24/messenger: `key` is required — the workspace's public key from Settings → Install.",
    );
  }
  const origin = (options.origin || DEFAULT_ORIGIN).trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/\s]+$/.test(origin)) {
    throw new TypeError(
      `@goya24/messenger: \`origin\` must be a bare origin like https://goya24.com, got "${origin}".`,
    );
  }
  const api = await loadCore(origin);
  return (await api.connect!({
    key,
    origin,
    user: signed(options.user, options.userToken),
  })) as HeadlessMessenger;
}
