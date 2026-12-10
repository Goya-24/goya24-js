/** The messenger's language. It follows the page's `<html lang>` when unset. */
type Locale = "fa" | "en";
/** The messenger's theme. Unset, it matches the page's own colour scheme. */
type Theme = "light" | "dark";
/** Which bottom corner the messenger sits in, on phones too. Unset, the
 *  workspace's own choice in Settings → Messenger decides, and failing that
 *  the right. */
type Alignment = "left" | "right";
/**
 * Who is signed in on your site.
 *
 * With `id` and `hash` the identity is **proven**: `hash` is the HMAC of `id`
 * computed by your server with the signing key from Settings → Install, and
 * the messenger checks it before trusting a word of it. Without them the
 * details are sent as a **claim** — useful, but the inbox marks it as one.
 */
interface User {
    /** Your own id for the customer. Required for a proven identity. */
    id?: string;
    /** HMAC-SHA256 of `id`, hex, computed server-side with your signing key. */
    hash?: string;
    email?: string;
    name?: string;
    /** Their phone number, as your site has it. Shown to the agent and to your team. */
    phone?: string;
    /** The plan they are on, in your own words. Shown to the agent. */
    plan?: string;
    /** Anything else the agent may read as context. */
    traits?: Record<string, string | number | boolean | null>;
}
interface MessengerOptions {
    /** The workspace's public key, from Settings → Install. Looks like `d24_pk_…`. */
    key: string;
    /**
     * Where the messenger is served from. Defaults to `https://goya24.com`;
     * a self-hosted deployment passes its own address.
     */
    origin?: string;
    locale?: Locale;
    theme?: Theme;
    alignment?: Alignment;
    /** Distance from the corner, in px. Floors at 20. Also what lifts the
     *  open panel past a close button of your own living in that corner —
     *  your button's height plus its gap. */
    padding?: {
        x?: number;
        y?: number;
    };
    /**
     * Whether the messenger draws its own launcher — the bubble in the corner.
     *
     * `false` takes it away for a site that has its own support button and
     * opens the panel with `open()`: nothing is drawn in the corner, the shut
     * messenger takes no space and no clicks, and the open panel has no bubble
     * under it either — its header's close button is the way out. Everything
     * else about the messenger is unchanged.
     *
     * The open panel still occupies the corner it opens in. If your own close
     * button lives there too, raise it past the panel with `padding.y`; a
     * button under the frame cannot be clicked.
     *
     * @default true
     */
    launcher?: boolean;
    /** The signed-in customer, if any. Can also be given later with `identify()`. */
    user?: User;
}
/**
 * What `update()` changes once the messenger is on the page, without
 * reloading it. A key left out keeps its value; `null` hands it back to the
 * workspace's setting in Settings → Messenger, or to the default where there
 * is none.
 */
interface UpdateOptions {
    /** Draw our launcher (`true`), or leave the corner to a button of your own (`false`). */
    launcher?: boolean | null;
    alignment?: Alignment | null;
    /** Distance from the corner, in px. Floors at 20. */
    padding?: {
        x?: number | null;
        y?: number | null;
    } | null;
    /**
     * The starting questions on the messenger's home screen, in place of the
     * workspace's: up to 4, each up to 80 characters. `false` shows none —
     * for a page that has its own questions beside a block, say.
     */
    suggestions?: string[] | false | null;
}
/**
 * How the messenger looks in one block of the page, over the workspace's
 * own look — a campaign landing in its own colours and words, the FAQ in
 * the workspace's. The same settings a block's `data-goya24-*` attributes
 * give, in code. Every key is optional; one left out is the workspace's.
 *
 * These are the site's words and colours: the messenger checks each one (a
 * colour must parse, a picture must be https) and draws text as text, so a
 * value it cannot use is as if it were not given.
 */
interface BlockLook {
    /** The card's corners, 0 to 28 px. */
    radius?: number;
    /** `false`: no suggested next questions under a reply. */
    followUps?: boolean;
    /** The brand colour: the visitor's bubbles, the send button. */
    accent?: string;
    /** The header: one colour, or two for a gradient from the start side. */
    header?: string | [string] | [string, string];
    /** Behind the conversation. */
    background?: string;
    /** The header's name, in place of the agent's. Up to 60 characters. */
    title?: string;
    /** The line under it, while nobody is typing and the conversation is open. Up to 90 characters. */
    subtitle?: string;
    /** The header's picture: an https URL, or an image `data:` URL. */
    avatar?: string;
    /** The first words, in place of the workspace's greeting. */
    greeting?: string;
    /** `"bubble"`: the greeting as the agent's first message, not as a heading. */
    greetingStyle?: "hero" | "bubble";
    /** `"chips"`: starting questions as short chips rather than a list. */
    suggestionStyle?: "list" | "chips";
    /** A button in the header that starts a new conversation, with these
     *  words; `true` for the default label. */
    restart?: string | true;
    /** The composer's placeholder. */
    placeholder?: string;
    /** `"label"`: a send button that says so, beside the box, instead of an arrow in it. */
    send?: "icon" | "label";
    /** `false`: no paperclip. */
    attachments?: boolean;
    /** `false`: no microphone. */
    voice?: boolean;
    /**
     * One of the fonts the workspace's library offers, by its slug (Settings →
     * Messenger → Font lists them, with the code for each): `"lalezar"`, say.
     * It wins over the workspace's own pick; `"default"` is the messenger's
     * own font on this page. A slug the library does not have is the
     * workspace's font.
     */
    font?: string;
}
interface MessengerState {
    /** The messenger has booted and is listening. */
    ready: boolean;
    /** The panel is open. */
    open: boolean;
    /** Replies that arrived while the panel was shut. Resets to 0 on open. */
    unread: number;
    /** The messenger sits in a block of the page rather than its corner —
     *  open, filling the block, with nothing to close it down to. */
    inline: boolean;
}
interface MessengerEvents {
    ready: Record<string, never>;
    open: Record<string, never>;
    close: Record<string, never>;
    unread: {
        count: number;
    };
    error: {
        reason: string;
    };
}
type MessengerEvent = keyof MessengerEvents;
type Unsubscribe = () => void;
interface Messenger {
    /** Open the panel — from your own «پشتیبانی» button, say. */
    open(): void;
    close(): void;
    toggle(): void;
    /** Tell the messenger who is signed in. Safe to call before it is ready. */
    identify(user: User): void;
    /**
     * Move the messenger, or take our launcher away and bring it back, without
     * reloading it: a route that wants the bubble gone, a page that wants it on
     * the other side, a phone that wants it higher. Safe to call before it is
     * ready.
     */
    update(options: UpdateOptions): void;
    /**
     * Put the messenger in a block of the page — an element, or a selector
     * that finds one — instead of its corner: open, filling the block, with no
     * bubble. `look` gives the block its own colours, words and font. One
     * frame either way: the element given wins over a block marked
     * `data-goya24-inline`, and calling `mount()` again moves it, or gives the
     * same block a new look, without reloading. A block with no height of its
     * own gets 600px. Safe to call before it is ready.
     */
    mount(target: Element | string, look?: BlockLook): void;
    /**
     * Take the messenger out of the block `mount()` put it in: back into the
     * first block marked `data-goya24-inline` if the page has one, and to its
     * corner if not. Given an element, only if that is still the block it was
     * mounted in — so a component leaving the page does not take the
     * messenger out of the one that replaced it.
     */
    unmount(target?: Element | string): void;
    /** Remove the messenger from the page entirely. `load()` may be called again after. */
    destroy(): void;
    /** Listen for an event. Returns the function that stops listening. */
    on<E extends MessengerEvent>(event: E, handler: (detail: MessengerEvents[E]) => void): Unsubscribe;
    /** A snapshot of `ready`, `open`, `unread` and `inline`. */
    getState(): MessengerState;
    /** Resolves once the messenger has booted. Never rejects: a messenger that
     *  cannot start emits `error` instead, and the page goes on without it. */
    readonly ready: Promise<void>;
}
/**
 * What the loader script installs on `window`. Its names predate the goya24
 * brand and are a contract with every site that already embeds the script;
 * this package is a typed wrapper over exactly this surface.
 * @internal
 */
interface LoaderApi {
    identify(data: Record<string, unknown>): void;
    destroy(): void;
    open?(): void;
    close?(): void;
    toggle?(): void;
    update?(options: Record<string, unknown>): void;
    getState?(): Partial<MessengerState>;
    mount?(target: Element | string, look?: Record<string, unknown> | null): void;
    unmount?(): void;
    on?(name: string, handler: (detail: unknown) => void): () => void;
    off?(name: string, handler: (detail: unknown) => void): void;
}
declare global {
    interface Window {
        dastyar24?: LoaderApi;
        __dastyar24Loaded?: boolean;
    }
}

/** Where the messenger is served from unless told otherwise. */
declare const DEFAULT_ORIGIN = "https://goya24.com";
/**
 * Put the messenger on the page, or take hold of one the site's own script
 * tag already installed.
 *
 * Idempotent: calling it twice returns the same instance. Browser-only —
 * from a server-rendered framework, call it in an effect.
 */
declare function load(options: MessengerOptions): Messenger;
/** The instance `load()` created, if the page has one. */
declare function get(): Messenger | null;

export { type Alignment, type BlockLook, DEFAULT_ORIGIN, type Locale, type Messenger, type MessengerEvent, type MessengerEvents, type MessengerOptions, type MessengerState, type Theme, type Unsubscribe, type UpdateOptions, type User, get, load };
