import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  load,
  type BlockLook,
  type Messenger,
  type MessengerOptions,
  type UpdateOptions,
  type User,
} from "@goya24/messenger";

export type {
  Alignment,
  BlockLook,
  Locale,
  Messenger,
  MessengerEvent,
  MessengerEvents,
  MessengerOptions,
  MessengerState,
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
  /** Tell the messenger who is signed in. Prefer the `user` prop for a proven identity. */
  identify: (user: User) => void;
  /**
   * Move the messenger, or take our launcher away and bring it back, without
   * reloading it — from a page deep under the provider that wants the bubble
   * gone while it is on screen. The `launcher`, `alignment` and `padding`
   * props do the same from where the messenger is mounted.
   */
  update: (options: UpdateOptions) => void;
  /**
   * Put the messenger in an element of the page, open and filling it,
   * instead of its corner — `<Goya24Block />` does this for you. `look`
   * gives that block its own colours, words and font.
   */
  mount: (target: Element | string, look?: BlockLook) => void;
  /** Send the messenger back from the block `mount()` put it in. */
  unmount: (target?: Element | string) => void;
  /** Whether the messenger has booted. */
  ready: boolean;
  isOpen: boolean;
  /** Replies that arrived while the panel was shut. Resets on open. */
  unreadCount: number;
}

const Goya24Context = createContext<Goya24Handle | null>(null);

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
  // A child's effects run before its provider's, so a <Goya24Block> under
  // the provider asks for the messenger before the provider has loaded it.
  // Those calls wait here and run, in order, once it has.
  const waiting = useRef<Array<(instance: Messenger) => void>>([]);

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

    const instance = load(options);
    messenger.current = instance;
    appliedLayout.current = now;
    for (const call of waiting.current.splice(0)) call(instance);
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
      messenger.current = null;
      appliedLayout.current = null;
    };
  }, [workspaceKey, origin, locale, theme]);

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
  // claim. A proven identity (id + hash) has to be there at mount, because
  // it travels in the boot URL; changing it later cannot re-sign the boot.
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
  const mount = useCallback((target: Element | string, look?: BlockLook) => {
    const call = (instance: Messenger) => instance.mount(target, look);
    if (messenger.current) call(messenger.current);
    else waiting.current.push(call);
  }, []);
  const unmount = useCallback((target?: Element | string) => {
    const call = (instance: Messenger) => instance.unmount(target);
    if (messenger.current) call(messenger.current);
    else waiting.current.push(call);
  }, []);

  return useMemo(
    () => ({ open, close, toggle, identify, update, mount, unmount, ready, isOpen, unreadCount }),
    [open, close, toggle, identify, update, mount, unmount, ready, isOpen, unreadCount],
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

export interface Goya24BlockProps {
  /** The block's own colours, words and font, over the workspace's look. */
  look?: BlockLook;
  className?: string;
  /** Give the block a height and the messenger fills it; without one it is 600px tall. */
  style?: CSSProperties;
  id?: string;
}

/**
 * The messenger inside the page instead of over it: a `<div>` the messenger
 * sits in, open and filling it, with no bubble in the corner — a campaign
 * landing's chat section, the FAQ's "still stuck?" block.
 *
 * Render it under a `Goya24Provider`. One messenger per page: of two blocks,
 * the one rendered last has it, and when it goes the messenger goes back to
 * its corner (or to a block marked `data-goya24-inline`).
 *
 * ```tsx
 * <Goya24Block
 *   style={{ height: 560 }}
 *   look={{ accent: "#7b4a2c", title: "مشاوره آموزشی", greetingStyle: "bubble", font: "lalezar" }}
 * />
 * ```
 */
export function Goya24Block({ look, className, style, id }: Goya24BlockProps) {
  const handle = useContext(Goya24Context);
  const element = useRef<HTMLDivElement>(null);
  const latestLook = useRef(look);
  latestLook.current = look;
  const mount = handle?.mount;
  const unmount = handle?.unmount;

  // In while rendered, out when it goes.
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    if (!mount || !unmount) {
      console.warn("@goya24/react: <Goya24Block> needs a <Goya24Provider> above it.");
      return;
    }
    mount(el, latestLook.current);
    return () => unmount(el);
  }, [mount, unmount]);

  // A new look for the same block is mount() again: the messenger is told,
  // and stays where it is rather than leaving the block and coming back. A
  // look written inline in JSX is a new object every render; what it says
  // is what counts.
  const said = look ? JSON.stringify(look) : "";
  const lastSaid = useRef(said);
  useEffect(() => {
    if (said === lastSaid.current) return;
    lastSaid.current = said;
    if (element.current && mount) mount(element.current, latestLook.current);
  }, [said, mount]);

  return <div ref={element} className={className} style={style} id={id} />;
}
