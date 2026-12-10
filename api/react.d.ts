import * as react from 'react';
import { CSSProperties, ReactNode } from 'react';
import { MessengerOptions, BlockLook, User, UpdateOptions } from '@goya24/messenger';
export { Alignment, BlockLook, Locale, Messenger, MessengerEvent, MessengerEvents, MessengerOptions, MessengerState, Theme, UpdateOptions, User } from '@goya24/messenger';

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
/**
 * Control the messenger from anywhere under a `Goya24Provider`.
 *
 * ```tsx
 * const { open, unreadCount } = useGoya24();
 * <button onClick={open}>پشتیبانی {unreadCount > 0 && `(${unreadCount})`}</button>
 * ```
 */
declare function useGoya24(): Goya24Handle;
interface Goya24BlockProps {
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
declare function Goya24Block({ look, className, style, id }: Goya24BlockProps): react.JSX.Element;

export { Goya24, Goya24Block, type Goya24BlockProps, type Goya24Handle, type Goya24Props, Goya24Provider, useGoya24 };
