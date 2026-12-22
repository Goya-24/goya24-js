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
 * The recommended proof is a JWT (`userToken` on `load()` / `connect()`, or
 * `token` here): your server signs it with the signing key from Settings →
 * Install, and every field in a valid token is stored as verified. The
 * legacy HMAC (`id` + `hash`) still proves the id alone. Without either,
 * the details are sent as a **claim** — useful, but the inbox marks it as
 * one.
 *
 * Sign on your server. Never put the signing key in browser code.
 */
interface User {
    /** Your own id for the customer. Required for a legacy HMAC identity. */
    id?: string;
    /**
     * A JWT (HS256) your server signed for this customer. The loader reads
     * `token` inside `data-user` when `data-user-token` is not set; prefer
     * `userToken` on `load()` or `connect()`.
     */
    token?: string;
    /**
     * Legacy: HMAC-SHA256 of `id`, hex, computed server-side with your
     * signing key. Prefer a JWT (`userToken`) for new work.
     */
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
    /**
     * A JWT (HS256) your server signed for the signed-in customer. Written
     * on the loader tag as `data-user-token`. Takes precedence over the
     * legacy HMAC `user` (`id` + `hash`) and over `user.token`.
     *
     * Sign it on your server with the key from Settings → Install. Never
     * put that key in browser or app-bundle code.
     */
    userToken?: string;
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
     * workspace's: up to 4, each up to 80 characters (the loader keeps the
     * first 4 and leaves out longer ones). `false` shows none — for a page
     * with its own questions beside a block, say.
     */
    suggestions?: string[] | false | null;
}
/**
 * How the messenger looks in a block of your page: `mount()`'s second
 * argument. Every field is optional, and one left out keeps the workspace's
 * own choice from Settings → Messenger. The loader checks and caps each
 * value and the messenger checks them again, so a colour that does not
 * parse or a picture that is not https is dropped, never drawn. Strings
 * are cut at 300 characters (`avatar` at 20,000).
 *
 * The same look can be written on the element as `data-goya24-*`
 * attributes; where both say something, this object wins.
 */
interface MessengerLook {
    /** The card's corners in px, rounded and held to 0–28. `data-goya24-radius`. */
    radius?: number;
    /** `false` hides the suggested next questions under the agent's answers. `data-goya24-follow-ups="none"`. */
    followUps?: false;
    /** The brand colour — the visitor's bubbles, the send button. Any CSS colour. `data-goya24-accent`. */
    accent?: string;
    /** The header: one CSS colour, or two for a gradient from the start side. `data-goya24-header`. */
    header?: string | [string, string];
    /** Behind the conversation. A CSS colour. `data-goya24-background`. */
    background?: string;
    /** The header's name, in place of the agent's. `data-goya24-title`. */
    title?: string;
    /** The line under the title, while nobody is typing. `data-goya24-subtitle`. */
    subtitle?: string;
    /** The header's picture: an `https://` URL or a `data:image/…` URL. `data-goya24-avatar`. */
    avatar?: string;
    /** The first words, in place of the workspace's greeting. `data-goya24-greeting`. */
    greeting?: string;
    /** `"bubble"`: the greeting as the agent's first message rather than a heading. `data-goya24-greeting-style`. */
    greetingStyle?: "bubble";
    /** `"chips"`: the starting questions as short chips. `data-goya24-suggestion-style`. */
    suggestionStyle?: "chips";
    /**
     * A button in the header that starts a new conversation: its label, or
     * `true` for the default label. `data-goya24-restart`.
     */
    restart?: string | true;
    /** The composer's placeholder. `data-goya24-placeholder`. */
    placeholder?: string;
    /** `"label"`: a send button that says so, beside the box, instead of an arrow in it. `data-goya24-send`. */
    send?: "label";
    /** `false`: no paperclip. `data-goya24-attachments="none"`. */
    attachments?: false;
    /** `false`: no microphone. `data-goya24-voice="none"`. */
    voice?: false;
    /**
     * A font from the workspace's library, by its slug — shown under the font
     * picker in Settings → Messenger → Font (`"lalezar"`, say) — or
     * `"default"` for the messenger's own built-in font. `data-goya24-font`.
     */
    font?: string;
}
/** Where `mount()` puts the messenger: an element in the page, or a CSS selector that finds one. */
type MountTarget = Element | string;
interface MessengerState {
    /** The messenger has booted and is listening. */
    ready: boolean;
    /** The panel is open. Always true in a block of the page, once the messenger is up. */
    open: boolean;
    /** Replies that arrived while the panel was shut. Resets to 0 on open. */
    unread: number;
    /** The messenger sits in a block of the page (`mount()` or `data-goya24-inline`), not in its corner. */
    inline: boolean;
}
/**
 * One message of the conversation, as your code is given it: what the visitor
 * can see, nothing only your team sees.
 */
interface ConversationMessage {
    id: string;
    /** The conversation it belongs to; null only before the first message made one. */
    conversationId: string | null;
    /** `"customer"` (the visitor), `"agent"` (the AI assistant) or `"human"` (a teammate). */
    author: "customer" | "agent" | "human" | (string & {});
    authorName: string | null;
    /** Markdown. */
    text: string;
    /**
     * Cards under the text, each with a `kind` (`"product"`, `"form"`,
     * `"document"`, `"contact"`, `"link"`, …) for you to draw as you like.
     */
    attachments: Array<{
        kind: string;
        [field: string]: unknown;
    }>;
    /** ISO time. */
    at: string | null;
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
    /** A message arrived or was sent — each once: the visitor's, the assistant's, a teammate's. */
    message: ConversationMessage;
    /** A teammate in your inbox started or stopped writing. */
    typing: {
        typing: boolean;
        name: string | null;
    };
}
type MessengerEvent = keyof MessengerEvents;
type Unsubscribe = () => void;
interface Messenger {
    /** Open the panel — from your own «پشتیبانی» button, say. */
    open(): void;
    /** Close the panel. Does nothing while the messenger is in a block of the page. */
    close(): void;
    /** Open or close the panel. Does nothing while the messenger is in a block of the page. */
    toggle(): void;
    /**
     * Tell the messenger who is signed in. Safe to call before it is ready.
     * After boot this is always a claim: a JWT or legacy HMAC has to be
     * there when the messenger loads.
     */
    identify(user: User): void;
    /**
     * End a verified session: forget this visitor, drop what the messenger
     * remembers of them, and take the frame down. Resolves once that is
     * done (or at once if the loader has no `logout()`). Call `load()` again
     * afterwards, without a token, to bring the messenger back as anonymous.
     * Safe to call before the messenger is ready.
     */
    logout(): Promise<void>;
    /**
     * Move the messenger, or take our launcher away and bring it back, without
     * reloading it: a route that wants the bubble gone, a page that wants it on
     * the other side, a phone that wants it higher. Safe to call before it is
     * ready.
     */
    update(options: UpdateOptions): void;
    /**
     * Put the messenger in a block of your page: its one frame leaves the
     * corner and fills `target` (100% × 100%), open, with no bubble and no
     * close or expand button. A target under 240px tall gets a frame of
     * `min-height: 600px`. `look` restyles it for this block; calling
     * `mount()` again on the same element with a new look changes the look
     * without reloading the frame.
     *
     * A page has one frame, so one block: mounting another element moves the
     * messenger there. An element given here wins over any marked
     * `data-goya24-inline`. Moving the frame may reload it (not where the
     * browser has `Element.moveBefore`) — the same visitor and conversations,
     * and a fresh `ready`. Safe to call before the messenger is ready.
     */
    mount(target: MountTarget, look?: MessengerLook): void;
    /**
     * Take the messenger out of the block `mount()` put it in. It goes to the
     * first `[data-goya24-inline]` element on the page if there is one, else
     * back to its corner. An element that leaves the page gives the frame back
     * on its own; call this anyway when your component goes, so the next page
     * does not keep the claim.
     */
    unmount(): void;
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
    connect?(options: {
        key: string;
        origin: string;
        user?: Record<string, unknown> | undefined;
    }): Promise<unknown>;
    identify(data: Record<string, unknown>): void;
    destroy(): void;
    open?(): void;
    close?(): void;
    toggle?(): void;
    update?(options: Record<string, unknown>): void;
    mount?(target: Element | string, look?: Record<string, unknown>): void;
    unmount?(): void;
    logout?(): Promise<void> | void;
    getState?(): Partial<MessengerState>;
    on?(name: string, handler: (detail: unknown) => void): () => void;
    off?(name: string, handler: (detail: unknown) => void): void;
}
declare global {
    interface Window {
        dastyar24?: LoaderApi;
        __dastyar24Loaded?: boolean;
    }
}
interface HeadlessOptions {
    /** The workspace's public key, from Settings → Install. Looks like `d24_pk_…`. */
    key: string;
    /** Where the messenger is served from. Defaults to `https://goya24.com`. */
    origin?: string;
    /**
     * The signed-in customer. Prefer a JWT (`userToken`, or `user.token`):
     * every field in a valid token is stored as verified. The legacy HMAC
     * (`id` + `hash`) still proves the id alone and remains backward
     * compatible. Without either, the details are a claim.
     *
     * Sign on your server. Never put the signing key in browser code.
     */
    user?: User;
    /**
     * A JWT (HS256) your server signed for the signed-in customer. Forwarded
     * to the headless core as `user.token`. Takes precedence over the legacy
     * HMAC `user` (`id` + `hash`) and over `user.token`.
     *
     * Sign it on your server with the key from Settings → Install. Never
     * put that key in browser or app-bundle code.
     */
    userToken?: string;
}
/** A conversation's events (`conversation.on(name, handler)`). */
interface ConversationEvents {
    /** A message, once, whichever way it arrived. */
    message: ConversationMessage;
    /** A message changed in place: its link cards were read, a teammate edited it. */
    "message:updated": ConversationMessage;
    /** A teammate took a message back. */
    "message:deleted": {
        id: string;
    };
    /**
     * The assistant's answer as it is written: the whole text so far each
     * time. The finished answer follows as `message`; draw that and drop this
     * turn's draft.
     */
    stream: {
        turnId: string;
        text: string;
        done: boolean;
    };
    /** The assistant is working — a tool's name at most, never content. */
    thinking: {
        active: boolean;
        kind: string | null;
        tool: string | null;
    };
    /** A teammate started or stopped writing. */
    typing: {
        typing: boolean;
        name: string | null;
    };
    /** `open`, `escalated` or `assigned` (a person will answer; `replyEta` in seconds or null), `closed`. */
    state: {
        state: string;
        replyEta: number | null;
    };
    /** `turn_failed`: no answer came for the last message. */
    error: {
        code: string;
    };
}
type ConversationEvent = keyof ConversationEvents;
interface HeadlessConversation {
    /** Null until the first message is sent: the conversation is made then. */
    readonly id: string | null;
    readonly state: string;
    /** The messages so far, oldest first. Up to date before each event fires. */
    readonly messages: ConversationMessage[];
    /** Send the visitor's words, and files from `upload()`. */
    send(text: string, options?: {
        attachments?: Array<{
            key: string;
            name?: string;
        }>;
    }): Promise<{
        message: ConversationMessage | null;
        reply: ConversationMessage | null;
    }>;
    /** Call on every keystroke: sent at most every 2.5s, only while the line is up. */
    typing(): void;
    /** The visitor has these on screen (all the replies when left out). */
    markRead(ids?: string[]): Promise<void>;
    react(messageId: string, reaction: "up" | "down" | null): Promise<void>;
    /** Rate the conversation, 1 to 5. */
    rate(score: number, comment?: string): Promise<void>;
    /** Read the thread back; what was missed arrives as `message` events. */
    refresh(): Promise<void>;
    on<E extends ConversationEvent>(event: E, handler: (detail: ConversationEvents[E]) => void): Unsubscribe;
    /** Stop listening. The conversation stays on the server. */
    close(): void;
}
interface HeadlessConversationSummary {
    id: string;
    state: string;
    subject: string | null;
    at: string | null;
    messages: ConversationMessage[];
}
interface HeadlessMessenger {
    /**
     * The workspace as Settings → Messenger has it (name, colours, greeting,
     * starting questions, whether attachments are on), for a window that wants
     * to follow it.
     */
    readonly workspace: {
        name: string;
        [setting: string]: unknown;
    };
    readonly agent: {
        name: string;
        role: string;
        avatarUrl?: string | null;
    };
    /** The visitor as the server has them after boot (id, name, verified fields, …). */
    readonly contact: Record<string, unknown>;
    /** The visitor's conversations, newest first. */
    conversations(): Promise<HeadlessConversationSummary[]>;
    /** The conversation named, else the latest open one, else a new one. One at a time. */
    open(conversationId?: string): Promise<HeadlessConversation>;
    /** A new conversation, made when its first message is sent. */
    start(): HeadlessConversation;
    /**
     * More about the visitor, as a claim. A proven identity goes in
     * `connect({ userToken })` (or the legacy `connect({ user })`).
     */
    identify(user: Omit<User, "id" | "hash" | "token">): Promise<void>;
    /** A file for `send(text, { attachments: [file] })`. */
    upload(file: Blob, name?: string): Promise<{
        key: string;
        name: string;
        [field: string]: unknown;
    }>;
    /** The person signed out: forget this visitor in this browser and close the line. */
    logout(): void;
    /** Close the live line; the visitor and conversations stay. */
    disconnect(): void;
    /** `connected`, `disconnected` (it retries) or `refused` (an origin the workspace does not allow). */
    on(event: "connection", handler: (detail: {
        status: "connected" | "disconnected" | "refused";
    }) => void): Unsubscribe;
}
/** A refusal from the server or the line, by name: `workspace_not_found`, `identity_required`, … */
interface HeadlessError extends Error {
    code: string;
    status: number;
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
declare function connect(options: HeadlessOptions): Promise<HeadlessMessenger>;

export { type Alignment, type ConversationEvent, type ConversationEvents, type ConversationMessage, DEFAULT_ORIGIN, type HeadlessConversation, type HeadlessConversationSummary, type HeadlessError, type HeadlessMessenger, type HeadlessOptions, type Locale, type Messenger, type MessengerEvent, type MessengerEvents, type MessengerLook, type MessengerOptions, type MessengerState, type MountTarget, type Theme, type Unsubscribe, type UpdateOptions, type User, connect, get, load };
