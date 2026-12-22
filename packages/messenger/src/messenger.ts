import type {
  LoaderApi,
  Messenger,
  MessengerEvent,
  MessengerEvents,
  MessengerLook,
  MessengerOptions,
  MessengerState,
  MountTarget,
  Unsubscribe,
  UpdateOptions,
  User,
} from "./types";

/** Where the messenger is served from unless told otherwise. */
export const DEFAULT_ORIGIN = "https://goya24.com";

/** Marks the tag this package injected, so `destroy()` removes only its own. */
const SCRIPT_ATTRIBUTE = "data-goya24-sdk";

const EVENTS: readonly MessengerEvent[] = [
  "ready",
  "open",
  "close",
  "unread",
  "error",
  "message",
  "typing",
];

type Handler = (detail: unknown) => void;

/** The one instance a page has. A second `load()` returns it. */
let current: MessengerImpl | null = null;

/**
 * Put the messenger on the page, or take hold of one the site's own script
 * tag already installed.
 *
 * Idempotent: calling it twice returns the same instance. Browser-only —
 * from a server-rendered framework, call it in an effect.
 */
export function load(options: MessengerOptions): Messenger {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error(
      "@goya24/messenger: load() needs a browser. Call it from an effect, after hydration.",
    );
  }
  const normalised = normalise(options);
  if (current && !current.destroyed) {
    if (current.options.key !== normalised.key) {
      console.warn(
        `@goya24/messenger: load() was called again with a different key (${normalised.key}); ` +
          `the messenger already on the page (${current.options.key}) is kept. ` +
          "Call destroy() first to switch workspaces.",
      );
    }
    return current;
  }
  current = new MessengerImpl(normalised);
  current.start();
  return current;
}

/** The instance `load()` created, if the page has one. */
export function get(): Messenger | null {
  return current && !current.destroyed ? current : null;
}

type Normalised = MessengerOptions & { key: string; origin: string };

function normalise(options: MessengerOptions): Normalised {
  if (!options || typeof options !== "object") {
    throw new TypeError("@goya24/messenger: load() takes an options object.");
  }
  const key = typeof options.key === "string" ? options.key.trim() : "";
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
  return { ...options, key, origin };
}

/** The `data-user` value: everything the loader knows how to carry. */
function tagUser(user: User): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (user.id !== undefined) out.id = String(user.id);
  if (user.token) out.token = user.token;
  if (user.hash) out.hash = user.hash;
  if (user.email) out.email = user.email;
  if (user.name) out.name = user.name;
  if (user.phone) out.phone = user.phone;
  if (user.plan) out.plan = user.plan;
  if (user.traits && Object.keys(user.traits).length) out.traits = user.traits;
  return out;
}

/** A JWT the loader should put on the tag, or empty when there is none. */
function tokenOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** The `identify()` payload: a claim, in the shape the messenger stores. */
function claim(user: User): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (user.email) out.email = user.email;
  if (user.name) out.name = user.name;
  if (user.phone) out.phone = user.phone;
  if (user.plan) out.plan = user.plan;
  out.attributes = user.traits ?? {};
  return out;
}

/**
 * The `update()` payload: the keys given, each one checked. A value the
 * loader would ignore is dropped here with a warning rather than sent, so a
 * typo says so on the site's own console instead of doing nothing quietly.
 * `null` goes through: it hands the key back to the workspace's setting.
 */
function layout(options: UpdateOptions): Record<string, unknown> | null {
  if (!options || typeof options !== "object") return null;
  const out: Record<string, unknown> = {};
  const { launcher, alignment, padding, suggestions } = options;
  if (launcher === null || typeof launcher === "boolean") out.launcher = launcher;
  else if (launcher !== undefined) refuse("launcher is true, false or null");
  if (alignment === null || alignment === "left" || alignment === "right") {
    out.alignment = alignment;
  } else if (alignment !== undefined) refuse('alignment is "left", "right" or null');
  if (padding === null) out.padding = null;
  else if (padding !== undefined && typeof padding !== "object") {
    refuse("padding is { x, y } in px, or null");
  } else if (padding) {
    const sides: Record<string, number | null> = {};
    for (const axis of ["x", "y"] as const) {
      const value = padding[axis];
      if (value === null || (typeof value === "number" && Number.isFinite(value))) {
        sides[axis] = value;
      } else if (value !== undefined) refuse(`padding.${axis} is a number of px, or null`);
    }
    if (Object.keys(sides).length) out.padding = sides;
  }
  if (suggestions === null || suggestions === false) out.suggestions = suggestions;
  else if (Array.isArray(suggestions) && suggestions.every((q) => typeof q === "string")) {
    out.suggestions = suggestions;
  } else if (suggestions !== undefined) refuse("suggestions is a list of questions, false or null");
  return Object.keys(out).length ? out : null;
}

function refuse(what: string, call = "update()"): void {
  console.warn(`@goya24/messenger: ${call} left a value out — ${what}.`);
}

/** What each field of a look may be, and how to say so when it is not. */
const isText = (value: unknown): boolean => typeof value === "string";
const TEXT: [(value: unknown) => boolean, string] = [isText, "a string"];
const LOOK: Record<string, [(value: unknown) => boolean, string]> = {
  radius: [(v) => typeof v === "number" && Number.isFinite(v), "a number of px"],
  followUps: [(v) => v === false, "false"],
  accent: TEXT,
  header: [
    (v) => isText(v) || (Array.isArray(v) && v.length === 2 && v.every(isText)),
    "a colour, or [colour, colour]",
  ],
  background: TEXT,
  title: TEXT,
  subtitle: TEXT,
  avatar: TEXT,
  greeting: TEXT,
  greetingStyle: [(v) => v === "bubble", '"bubble"'],
  suggestionStyle: [(v) => v === "chips", '"chips"'],
  restart: [(v) => isText(v) || v === true, "a label, or true"],
  placeholder: TEXT,
  send: [(v) => v === "label", '"label"'],
  attachments: [(v) => v === false, "false"],
  voice: [(v) => v === false, "false"],
  font: TEXT,
};

/**
 * The `mount()` look: a copy of the fields given, each one checked, so a
 * typo says so on the site's own console, and a look the caller changes
 * afterwards does not change under a call still waiting for the loader.
 * The loader caps the lengths and the messenger checks colours and
 * pictures; this only checks shapes.
 */
function lookOf(look: MessengerLook | undefined): Record<string, unknown> | undefined {
  if (look === undefined || look === null) return undefined;
  if (typeof look !== "object") {
    refuse("the look is an object", "mount()");
    return undefined;
  }
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(look)) {
    if (value === undefined) continue;
    const rule = LOOK[name];
    if (!rule) refuse(`a look has no "${name}"`, "mount()");
    else if (!rule[0](value)) refuse(`${name} is ${rule[1]}`, "mount()");
    else out[name] = Array.isArray(value) ? [...value] : value;
  }
  return out;
}

/** An element (of this document or a frame's — so not `instanceof`), or a selector. */
function isTarget(target: unknown): target is MountTarget {
  return (
    (typeof target === "string" && target.trim() !== "") ||
    (!!target && typeof target === "object" && (target as Node).nodeType === 1)
  );
}

class MessengerImpl implements Messenger {
  destroyed = false;
  readonly ready: Promise<void>;

  private api: LoaderApi | null = null;
  private script: HTMLScriptElement | null = null;
  private readonly pending: Array<(api: LoaderApi) => void> = [];
  private readonly handlers = new Map<MessengerEvent, Set<Handler>>();
  private readonly detach: Array<() => void> = [];
  private state: MessengerState = { ready: false, open: false, unread: 0, inline: false };
  private resolveReady: () => void = () => {};
  private finishLogout: (() => void) | null = null;
  private readonly warnedOld = new Set<string>();

  constructor(readonly options: Normalised) {
    this.ready = new Promise<void>((resolve) => {
      this.resolveReady = resolve;
    });
  }

  start(): void {
    // The site may already have the script tag from the install page. Adopt
    // it rather than loading a second copy, which the loader would refuse.
    if (window.__dastyar24Loaded && window.dastyar24) {
      this.attach(window.dastyar24);
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = `${this.options.origin}/widget.js`;
    script.setAttribute(SCRIPT_ATTRIBUTE, "");
    script.dataset.key = this.options.key;
    if (this.options.locale) script.dataset.locale = this.options.locale;
    if (this.options.theme) script.dataset.theme = this.options.theme;
    if (this.options.alignment) script.dataset.alignment = this.options.alignment;
    if (this.options.padding?.x !== undefined) {
      script.dataset.horizontalPadding = String(this.options.padding.x);
    }
    if (this.options.padding?.y !== undefined) {
      script.dataset.verticalPadding = String(this.options.padding.y);
    }
    // Only ever written to turn the launcher off: the loader's default is to
    // draw it, and an attribute saying "yes, the normal thing" is one more
    // thing to get wrong in a tag manager.
    if (this.options.launcher === false) script.dataset.launcher = "none";
    // JWT first: the loader prefers `data-user-token` over anything in
    // `data-user`. Legacy HMAC (`id` + `hash`) still rides on `data-user`.
    const userToken = tokenOf(this.options.userToken);
    if (userToken) script.dataset.userToken = userToken;
    if (this.options.user) script.dataset.user = JSON.stringify(tagUser(this.options.user));
    script.addEventListener("load", () => {
      if (window.dastyar24) this.attach(window.dastyar24);
      else this.emit("error", { reason: "the loader ran but installed nothing" });
    });
    script.addEventListener("error", () => {
      this.emit("error", { reason: `could not load ${script.src}` });
    });
    this.script = script;
    document.head.appendChild(script);
  }

  private attach(api: LoaderApi): void {
    this.api = api;
    if (api.on) {
      for (const name of EVENTS) {
        const off = api.on(name, (detail) => this.fromLoader(name, detail));
        this.detach.push(off);
      }
    }
    // A loader adopted after it booted has state we never heard.
    const known = api.getState?.();
    if (known?.ready) {
      this.state = { ...this.state, ...known };
      this.resolveReady();
    }
    for (const call of this.pending.splice(0)) call(api);
  }

  private fromLoader(name: MessengerEvent, detail: unknown): void {
    const data = (detail ?? {}) as Record<string, unknown>;
    switch (name) {
      case "ready":
        if (this.state.ready) return;
        this.state = { ...this.state, ready: true };
        this.resolveReady();
        break;
      case "open":
        this.state = { ...this.state, open: true, unread: 0 };
        break;
      case "close":
        this.state = { ...this.state, open: false };
        break;
      case "unread":
        this.state = { ...this.state, unread: typeof data.count === "number" ? data.count : 0 };
        break;
      case "error":
      case "message":
      case "typing":
        break;
    }
    this.emit(name, data as MessengerEvents[typeof name]);
  }

  private emit<E extends MessengerEvent>(event: E, detail: MessengerEvents[E]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const handler of Array.from(set)) {
      try {
        handler(detail);
      } catch (error) {
        // A listener that throws is the page's bug; the others still run.
        console.error(error);
      }
    }
  }

  /** Run now if the loader is here, else as soon as it is. */
  private call(fn: (api: LoaderApi) => void): void {
    if (this.destroyed) return;
    if (this.api) fn(this.api);
    else this.pending.push(fn);
  }

  open(): void {
    this.call((api) => api.open?.());
  }

  close(): void {
    this.call((api) => api.close?.());
  }

  toggle(): void {
    this.call((api) => api.toggle?.());
  }

  identify(user: User): void {
    if (!user || typeof user !== "object") return;
    this.call((api) => api.identify(claim(user)));
  }

  logout(): Promise<void> {
    if (this.destroyed) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.finishLogout = resolve;
      this.call((api) => {
        const done = () => {
          this.finishLogout = null;
          // The loader's logout() already took the frame down. Drop our
          // instance too, so load() can start the next session.
          this.destroy();
          resolve();
        };
        if (typeof api.logout !== "function") {
          this.finishLogout = null;
          this.old(
            "logout()",
            "the verified session was left as it was. Call destroy() and load() again.",
          );
          resolve();
          return;
        }
        try {
          Promise.resolve(api.logout()).then(done, (error: unknown) => {
            console.error(error);
            done();
          });
        } catch (error) {
          console.error(error);
          done();
        }
      });
    });
  }

  /**
   * A widget.js from before `call` — a self-hosted goya24 that has not
   * caught up. Said once, rather than on every route change.
   */
  private old(call: string, outcome: string): void {
    if (this.warnedOld.has(call)) return;
    this.warnedOld.add(call);
    console.warn(
      `@goya24/messenger: the widget.js at ${this.options.origin} has no ${call}; ${outcome}`,
    );
  }

  update(options: UpdateOptions): void {
    const changes = layout(options);
    if (!changes) return;
    this.call((api) => {
      if (api.update) api.update(changes);
      else {
        this.old(
          "update()",
          "the messenger was left where it was. Pass the options to load() instead.",
        );
      }
    });
  }

  mount(target: MountTarget, look?: MessengerLook): void {
    if (!isTarget(target)) {
      console.warn(
        "@goya24/messenger: mount() takes an element that is in the page, or a selector that finds one.",
      );
      return;
    }
    const said = lookOf(look);
    this.call((api) => {
      if (api.mount) api.mount(target, said);
      else this.old("mount()", "the messenger stayed in its corner.");
    });
  }

  unmount(): void {
    this.call((api) => api.unmount?.());
  }

  on<E extends MessengerEvent>(
    event: E,
    handler: (detail: MessengerEvents[E]) => void,
  ): Unsubscribe {
    if (typeof handler !== "function") return () => {};
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler);
    // Late to a party that already started: say so now.
    if (event === "ready" && this.state.ready) {
      (handler as Handler)({});
    }
    return () => {
      this.handlers.get(event)?.delete(handler as Handler);
    };
  }

  getState(): MessengerState {
    // Where the frame sits changes without an event — mount(), a marked
    // block added to the page or taken away — so it is asked, not kept.
    let inline = false;
    try {
      inline = Boolean(this.api?.getState?.().inline);
    } catch {
      /* a loader whose getState() throws is in its corner as far as we know */
    }
    return { ...this.state, inline };
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const off of this.detach.splice(0)) off();
    this.pending.length = 0;
    try {
      this.api?.destroy();
    } catch (error) {
      console.error(error);
    }
    this.script?.remove();
    this.script = null;
    this.api = null;
    this.handlers.clear();
    this.state = { ready: false, open: false, unread: 0, inline: false };
    if (current === this) current = null;
    const finish = this.finishLogout;
    this.finishLogout = null;
    finish?.();
  }
}
