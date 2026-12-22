import * as react from 'react';
import { HTMLAttributes, ReactNode } from 'react';
import { MessengerOptions, User, UpdateOptions, MountTarget, MessengerLook, HeadlessConversation, ConversationMessage, HeadlessMessenger } from '@goya24/messenger';
export { Alignment, ConversationEvent, ConversationEvents, ConversationMessage, HeadlessConversation, HeadlessError, HeadlessMessenger, HeadlessOptions, Locale, Messenger, MessengerEvent, MessengerEvents, MessengerLook, MessengerOptions, MessengerState, MountTarget, Theme, UpdateOptions, User } from '@goya24/messenger';

interface Goya24Props extends Omit<MessengerOptions, "key"> {
    /** The workspace's public key, from Settings → Install. */
    workspaceKey: string;
    onReady?: () => void;
    onOpen?: () => void;
    onClose?: () => void;
    /** Replies that arrived while the panel was shut — for a badge on your own button. */
    onUnread?: (count: number) => void;
    onError?: (reason: string) => void;
}
interface Goya24Handle {
    open: () => void;
    close: () => void;
    toggle: () => void;
    /** Tell the messenger who is signed in. Prefer `userToken` (or the `user` prop) for a proven identity. */
    identify: (user: User) => void;
    /**
     * End a verified session. Resolves once the messenger is gone. Mount
     * again afterwards, without a token, to bring it back as anonymous.
     */
    logout: () => Promise<void>;
    /**
     * Move the messenger, or take our launcher away and bring it back, without
     * reloading it — from a page deep under the provider that wants the bubble
     * gone while it is on screen. The `launcher`, `alignment` and `padding`
     * props do the same from where the messenger is mounted.
     */
    update: (options: UpdateOptions) => void;
    /**
     * Put the messenger in a block of the page — an element, or a selector —
     * with an optional look for it. `<Goya24Inline>` does this for you; this
     * is for an element you render yourself. Safe before the messenger loads.
     */
    mount: (target: MountTarget, look?: MessengerLook) => void;
    /** Give the block back: the messenger returns to a `data-goya24-inline` block, else its corner. */
    unmount: () => void;
    /** Whether the messenger has booted. */
    ready: boolean;
    isOpen: boolean;
    /** Replies that arrived while the panel was shut. Resets on open. */
    unreadCount: number;
}
/**
 * Mounts the goya24 messenger for as long as it is rendered. Renders nothing
 * itself; the messenger lives in its own frame in the corner of the page.
 *
 * Put it once, in your root layout. To control it from your own buttons,
 * use `Goya24Provider` and `useGoya24()` instead.
 */
declare function Goya24(props: Goya24Props): null;
/**
 * The same as `<Goya24 />`, plus a context so any component underneath can
 * call `useGoya24()` to open the panel or read the unread count.
 */
declare function Goya24Provider({ children, ...props }: Goya24Props & {
    children?: ReactNode;
}): react.JSX.Element;
interface Goya24InlineProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
    /**
     * How the messenger looks in this block. Compared by value, so an object
     * written inline does not resend it on every render; a change restyles
     * the messenger where it is, without reloading it.
     */
    look?: MessengerLook;
    /**
     * The block's height until your own CSS says otherwise, so the page does
     * not jump when the messenger arrives. A number is px. Ignored when
     * `style.height` is given; `null` leaves the height to your stylesheet
     * (a `className` that sets one).
     * @default 600
     */
    height?: number | string | null;
}
/**
 * The messenger in a block of your page, rather than in its corner: open,
 * filling the block, with no bubble and nothing to close it down to.
 * Renders a `<div>` and hands it to the messenger once it is in the page.
 * Needs a `<Goya24>` or `<Goya24Provider>` somewhere in the app, which loads
 * the messenger; the block works whichever renders first.
 *
 * A page has one messenger, so one block: the last one rendered takes it,
 * and when it goes the messenger returns to a `data-goya24-inline` element
 * if the page has one, else to its corner.
 *
 * ```tsx
 * <Goya24Inline look={{ radius: 16, accent: "#7a4a2a", font: "lalezar" }} />
 * ```
 */
declare function Goya24Inline({ look, height, style, ...rest }: Goya24InlineProps): react.JSX.Element;
/**
 * Control the messenger from anywhere under a `Goya24Provider`.
 *
 * ```tsx
 * const { open, unreadCount } = useGoya24();
 * <button onClick={open}>پشتیبانی {unreadCount > 0 && `(${unreadCount})`}</button>
 * ```
 */
declare function useGoya24(): Goya24Handle;
interface UseHeadlessOptions {
    /** The workspace's public key, from Settings → Install. */
    workspaceKey: string;
    /** Where the messenger is served from. Defaults to `https://goya24.com`. */
    origin?: string;
    /**
     * The signed-in customer. Prefer a JWT (`userToken`, or `user.token`).
     * The legacy HMAC (`id` + `hash`) still proves the id alone.
     *
     * Sign on your server. Never put the signing key in browser code.
     */
    user?: User;
    /**
     * A JWT (HS256) your server signed for the signed-in customer. Takes
     * precedence over the legacy HMAC `user` (`id` + `hash`) and over
     * `user.token`. Changing it reconnects.
     *
     * Sign it on your server with the key from Settings → Install. Never
     * put that key in browser or app-bundle code.
     */
    userToken?: string;
}
/**
 * Connect a visitor for your own chat window (no frame, no bubble). Renders
 * nothing; hand `chat` to `useConversation`. Reconnects when the key, the
 * origin, the signed-in user's id, or the JWT (`userToken` / `user.token`)
 * changes.
 */
declare function useHeadless(options: UseHeadlessOptions): {
    chat: HeadlessMessenger | null;
    error: (Error & {
        code?: string;
    }) | null;
};
interface UseConversation {
    /** The open conversation, once it is. */
    conversation: HeadlessConversation | null;
    /** The messages so far, oldest first. */
    messages: ConversationMessage[];
    /** The assistant's answer while it is being written, or null. */
    draft: {
        turnId: string;
        text: string;
    } | null;
    /** The assistant is working (a tool's name at most). */
    thinking: {
        kind: string | null;
        tool: string | null;
    } | null;
    /** A teammate is writing: their name (or null when unnamed); undefined when nobody is. */
    typing: {
        name: string | null;
    } | undefined;
    /** `open`, `escalated`, `assigned` or `closed`, and the expected wait for a person in seconds. */
    state: {
        state: string;
        replyEta: number | null;
    };
    /** The last error event (`turn_failed`) or refusal. */
    error: {
        code: string;
    } | null;
    send: (text: string, options?: {
        attachments?: Array<{
            key: string;
            name?: string;
        }>;
    }) => Promise<void>;
    /** Call from the input's onChange. */
    typingPulse: () => void;
}
/**
 * The conversation as React state: messages, the answer as it is written,
 * thinking, a teammate typing, its state — and `send`. Opens the one named,
 * else the visitor's latest open one, else a new one.
 *
 * ```tsx
 * const { chat } = useHeadless({ workspaceKey: "d24_pk_…", userToken });
 * const { messages, draft, typing, send, typingPulse } = useConversation(chat);
 * ```
 */
declare function useConversation(chat: HeadlessMessenger | null, conversationId?: string): UseConversation;

export { Goya24, type Goya24Handle, Goya24Inline, type Goya24InlineProps, type Goya24Props, Goya24Provider, type UseConversation, type UseHeadlessOptions, useConversation, useHeadless, useGoya24 };
