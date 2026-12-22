import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import {
  connect,
  load,
  type ConversationMessage,
  type HeadlessConversation,
  type HeadlessMessenger,
  type Messenger,
  type MessengerLook,
  type MessengerOptions,
  type MountTarget,
  type UpdateOptions,
  type User,
} from "@goya24/messenger";

export type {
  Alignment,
  ConversationEvent,
  ConversationEvents,
  ConversationMessage,
  HeadlessConversation,
  HeadlessError,
  HeadlessMessenger,
  HeadlessOptions,
  Locale,
  Messenger,
  MessengerEvent,
  MessengerEvents,
  MessengerLook,
  MessengerOptions,
  MessengerState,
  MountTarget,
  Theme,
  UpdateOptions,
  User,
} from "@goya24/messenger";

export interface Goya24Props extends Omit<MessengerOptions, "key"> {
  /** The workspace's public key, from Settings → Install. */
  workspaceKey: string;
  onReady?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  /** Replies that arrived while the panel was shut — for a badge on your own button. */
  onUnread?: (count: number) => void;
  onError?: (reason: string) => void;
}

export interface Goya24Handle {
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

const Goya24Context = createContext<Goya24Handle | null>(null);

/*
 * The block the page asked for, kept at module level because the page has
 * one messenger and so one block. React runs a child's effects before its
 * parent's, so a <Goya24Inline> under the provider asks for the block
 * before the provider has loaded anything; and a new key reloads the
 * messenger, which forgets where it was. The claim survives both: it is
 * applied to whichever messenger is live, now or when one loads.
 */
let claim: { target: MountTarget; look: MessengerLook | undefined } | null = null;
/** The messenger a <Goya24> or <Goya24Provider> has loaded, while it is mounted. */
let live: Messenger | null = null;

function mountBlock(target: MountTarget, look?: MessengerLook): void {
  claim = { target, look };
  live?.mount(target, look);
}

function unmountBlock(): void {
  claim = null;
  live?.unmount();
}

/**
 * Everything that mounts the messenger and mirrors its state into React,
 * shared by the component and the provider.
 */
function useMessenger(props: Goya24Props): Goya24Handle {
  const {
    workspaceKey,
    origin,
    locale,
    theme,
    alignment,
    padding,
    launcher,
    user,
    userToken,
    onReady,
    onOpen,
    onClose,
    onUnread,
    onError,
  } = props;
  const messenger = useRef<Messenger | null>(null);
  const [ready, setReady] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const [unreadCount, setUnread] = useState(0);

  // Callbacks change identity on every render of the caller; reading them
  // through a ref keeps the messenger from being torn down and rebuilt each
  // time somebody passes an inline arrow function.
  const callbacks = useRef({ onReady, onOpen, onClose, onUnread, onError });
  callbacks.current = { onReady, onOpen, onClose, onUnread, onError };

  // Options that are part of the boot URL. Changing them means a different
  // messenger, so they are the effect's dependencies. Where it sits and
  // whether our launcher is drawn are not: a route that wants the bubble
  // gone, or a page that wants it on the other side, gets `update()` below
  // rather than a reload that would drop an open conversation. They are
  // read through a ref when the messenger mounts, and the user is handled
  // separately below for the same reason.
  const paddingX = padding?.x;
  const paddingY = padding?.y;
  const layout = { launcher, alignment, paddingX, paddingY };
  const latestLayout = useRef(layout);
  latestLayout.current = layout;
  // What the messenger on the page was last given, so a render only sends
  // what changed since.
  const appliedLayout = useRef<typeof layout | null>(null);
  const initialUser = useRef(user);
  const latestUserToken = useRef(userToken);
  latestUserToken.current = userToken;

  useEffect(() => {
    const now = latestLayout.current;
    const options: MessengerOptions = { key: workspaceKey };
    if (origin) options.origin = origin;
    if (locale) options.locale = locale;
    if (theme) options.theme = theme;
    if (now.alignment) options.alignment = now.alignment;
    if (now.launcher === false) options.launcher = false;
    if (now.paddingX !== undefined || now.paddingY !== undefined) {
      options.padding = {};
      if (now.paddingX !== undefined) options.padding.x = now.paddingX;
      if (now.paddingY !== undefined) options.padding.y = now.paddingY;
    }
    if (initialUser.current) options.user = initialUser.current;
    if (latestUserToken.current) options.userToken = latestUserToken.current;

    const instance = load(options);
    messenger.current = instance;
    live = instance;
    if (claim) instance.mount(claim.target, claim.look);
    appliedLayout.current = now;
    const known = instance.getState();
    setReady(known.ready);
    setOpen(known.open);
    setUnread(known.unread);

    const offs = [
      instance.on("ready", () => {
        setReady(true);
        callbacks.current.onReady?.();
      }),
      instance.on("open", () => {
        setOpen(true);
        setUnread(0);
        callbacks.current.onOpen?.();
      }),
      instance.on("close", () => {
        setOpen(false);
        callbacks.current.onClose?.();
      }),
      instance.on("unread", ({ count }) => {
        setUnread(count);
        callbacks.current.onUnread?.(count);
      }),
      instance.on("error", ({ reason }) => {
        callbacks.current.onError?.(reason);
      }),
    ];

    return () => {
      for (const off of offs) off();
      instance.destroy();
      if (live === instance) live = null;
      messenger.current = null;
      appliedLayout.current = null;
    };
    // A JWT is part of the boot: a new token (or none, after sign-out) is a
    // different proven identity, so the messenger is loaded again.
  }, [workspaceKey, origin, locale, theme, userToken]);

  // A prop that went away is sent as null: the workspace's own setting, or
  // the default, takes over again — the same as never having passed it.
  useEffect(() => {
    const instance = messenger.current;
    const last = appliedLayout.current;
    if (!instance || !last) return;
    const changes: UpdateOptions = {};
    if (launcher !== last.launcher) changes.launcher = launcher ?? null;
    if (alignment !== last.alignment) changes.alignment = alignment ?? null;
    if (paddingX !== last.paddingX || paddingY !== last.paddingY) {
      changes.padding = { x: paddingX ?? null, y: paddingY ?? null };
    }
    appliedLayout.current = { launcher, alignment, paddingX, paddingY };
    if (Object.keys(changes).length) instance.update(changes);
  }, [launcher, alignment, paddingX, paddingY]);

  // A user who signs in after the messenger mounted is told about as a
  // claim. A proven identity (a JWT, or the legacy id + hash) has to be
  // there at mount, because it travels in the boot URL; changing it later
  // cannot re-sign the boot.
  const userKey = user ? JSON.stringify(user) : "";
  const lastUserKey = useRef(userKey);
  useEffect(() => {
    if (userKey === lastUserKey.current) return;
    lastUserKey.current = userKey;
    if (user) messenger.current?.identify(user);
  }, [userKey, user]);

  const open = useCallback(() => messenger.current?.open(), []);
  const close = useCallback(() => messenger.current?.close(), []);
  const toggle = useCallback(() => messenger.current?.toggle(), []);
  const identify = useCallback((who: User) => messenger.current?.identify(who), []);
  const update = useCallback((options: UpdateOptions) => messenger.current?.update(options), []);
  const logout = useCallback(async () => {
    await messenger.current?.logout();
    setReady(false);
    setOpen(false);
    setUnread(0);
  }, []);

  return useMemo(
    () => ({
      open,
      close,
      toggle,
      identify,
      update,
      logout,
      mount: mountBlock,
      unmount: unmountBlock,
      ready,
      isOpen,
      unreadCount,
    }),
    [open, close, toggle, identify, update, logout, ready, isOpen, unreadCount],
  );
}

/**
 * Mounts the goya24 messenger for as long as it is rendered. Renders nothing
 * itself; the messenger lives in its own frame in the corner of the page.
 *
 * Put it once, in your root layout. To control it from your own buttons,
 * use `Goya24Provider` and `useGoya24()` instead.
 */
export function Goya24(props: Goya24Props): null {
  useMessenger(props);
  return null;
}

/**
 * The same as `<Goya24 />`, plus a context so any component underneath can
 * call `useGoya24()` to open the panel or read the unread count.
 */
export function Goya24Provider({ children, ...props }: Goya24Props & { children?: ReactNode }) {
  const handle = useMessenger(props);
  return <Goya24Context.Provider value={handle}>{children}</Goya24Context.Provider>;
}

export interface Goya24InlineProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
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
export function Goya24Inline({ look, height = 600, style, ...rest }: Goya24InlineProps) {
  const block = useRef<HTMLDivElement>(null);
  const latestLook = useRef(look);
  latestLook.current = look;
  const lookKey = JSON.stringify(look ?? null);

  // Declared before the effect that mounts, so React's development double
  // run (mount, unmount, mount) ends mounted.
  useEffect(() => {
    const element = block.current;
    return () => {
      // Only our own claim: a block rendered after this one has taken over.
      if (element && claim?.target === element) unmountBlock();
    };
  }, []);

  useEffect(() => {
    if (block.current) mountBlock(block.current, latestLook.current);
  }, [lookKey]);

  const sized = height === null || style?.height !== undefined ? style : { height, ...style };
  return <div ref={block} style={sized} {...rest} />;
}

/**
 * Control the messenger from anywhere under a `Goya24Provider`.
 *
 * ```tsx
 * const { open, unreadCount } = useGoya24();
 * <button onClick={open}>پشتیبانی {unreadCount > 0 && `(${unreadCount})`}</button>
 * ```
 */
export function useGoya24(): Goya24Handle {
  const handle = useContext(Goya24Context);
  if (!handle) {
    throw new Error("useGoya24() must be used under a <Goya24Provider>.");
  }
  return handle;
}

// ── headless: your own chat window ─────────────────────────────────────────

export interface UseHeadlessOptions {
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
export function useHeadless(options: UseHeadlessOptions): {
  chat: HeadlessMessenger | null;
  error: (Error & { code?: string }) | null;
} {
  const [chat, setChat] = useState<HeadlessMessenger | null>(null);
  const [error, setError] = useState<(Error & { code?: string }) | null>(null);
  const userRef = useRef(options.user);
  userRef.current = options.user;
  const tokenRef = useRef(options.userToken);
  tokenRef.current = options.userToken;
  const who = options.user?.id ?? null;
  // A JWT is part of the boot: a new token (or none, after sign-out) is a
  // different proven identity, so the client connects again.
  const token = options.userToken ?? options.user?.token ?? null;
  useEffect(() => {
    let gone = false;
    let made: HeadlessMessenger | null = null;
    setChat(null);
    setError(null);
    connect({
      key: options.workspaceKey,
      ...(options.origin ? { origin: options.origin } : {}),
      ...(tokenRef.current ? { userToken: tokenRef.current } : {}),
      ...(userRef.current ? { user: userRef.current } : {}),
    }).then(
      (client) => {
        made = client;
        if (gone) client.disconnect();
        else setChat(client);
      },
      (e: Error & { code?: string }) => {
        if (!gone) setError(e);
      },
    );
    return () => {
      gone = true;
      made?.disconnect();
    };
  }, [options.workspaceKey, options.origin, who, token]);
  return { chat, error };
}

export interface UseConversation {
  /** The open conversation, once it is. */
  conversation: HeadlessConversation | null;
  /** The messages so far, oldest first. */
  messages: ConversationMessage[];
  /** The assistant's answer while it is being written, or null. */
  draft: { turnId: string; text: string } | null;
  /** The assistant is working (a tool's name at most). */
  thinking: { kind: string | null; tool: string | null } | null;
  /** A teammate is writing: their name (or null when unnamed); undefined when nobody is. */
  typing: { name: string | null } | undefined;
  /** `open`, `escalated`, `assigned` or `closed`, and the expected wait for a person in seconds. */
  state: { state: string; replyEta: number | null };
  /** The last error event (`turn_failed`) or refusal. */
  error: { code: string } | null;
  send: (
    text: string,
    options?: { attachments?: Array<{ key: string; name?: string }> },
  ) => Promise<void>;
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
export function useConversation(
  chat: HeadlessMessenger | null,
  conversationId?: string,
): UseConversation {
  const [conversation, setConversation] = useState<HeadlessConversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [draft, setDraft] = useState<UseConversation["draft"]>(null);
  const [thinking, setThinking] = useState<UseConversation["thinking"]>(null);
  const [typing, setTyping] = useState<UseConversation["typing"]>(undefined);
  const [state, setState] = useState<UseConversation["state"]>({ state: "open", replyEta: null });
  const [error, setError] = useState<UseConversation["error"]>(null);

  useEffect(() => {
    if (!chat) return;
    let gone = false;
    let opened: HeadlessConversation | null = null;
    const offs: Array<() => void> = [];
    chat.open(conversationId).then(
      (c) => {
        opened = c;
        if (gone) {
          c.close();
          return;
        }
        setConversation(c);
        setMessages([...c.messages]);
        setState({ state: c.state, replyEta: null });
        offs.push(
          c.on("message", (m) => {
            setMessages([...c.messages]);
            if (m.author === "agent") setDraft(null);
          }),
          c.on("message:updated", () => setMessages([...c.messages])),
          c.on("message:deleted", () => setMessages([...c.messages])),
          c.on("stream", ({ turnId, text }) => setDraft({ turnId, text })),
          c.on("thinking", ({ active, kind, tool }) => setThinking(active ? { kind, tool } : null)),
          c.on("typing", ({ typing: on, name }) => setTyping(on ? { name } : undefined)),
          c.on("state", (s) => setState(s)),
          c.on("error", (e) => {
            setError(e);
            setDraft(null);
          }),
        );
      },
      (e: Error & { code?: string }) => {
        if (!gone) setError({ code: e.code ?? e.message });
      },
    );
    return () => {
      gone = true;
      for (const off of offs) off();
      opened?.close();
      setConversation(null);
      setMessages([]);
      setDraft(null);
      setThinking(null);
      setTyping(undefined);
    };
  }, [chat, conversationId]);

  const send = useCallback<UseConversation["send"]>(
    async (text, options) => {
      if (!conversation) throw new Error("@goya24/react: the conversation is not open yet");
      await conversation.send(text, options);
    },
    [conversation],
  );
  const typingPulse = useCallback(() => conversation?.typing(), [conversation]);

  return { conversation, messages, draft, thinking, typing, state, error, send, typingPulse };
}
