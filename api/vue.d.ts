import * as vue from 'vue';
import { Ref, PropType, Plugin, InjectionKey } from 'vue';
import { User, UpdateOptions, MountTarget, MessengerLook, MessengerState, MessengerOptions } from '@goya24/messenger';
export { Alignment, Locale, Messenger, MessengerEvent, MessengerEvents, MessengerLook, MessengerOptions, MessengerState, MountTarget, Theme, UpdateOptions, User } from '@goya24/messenger';

interface Goya24 {
    open: () => void;
    close: () => void;
    toggle: () => void;
    /** Tell the messenger who is signed in. Prefer `userToken` in the plugin options for a proven identity. */
    identify: (user: User) => void;
    /**
     * End a verified session. Resolves once the messenger is gone. Load
     * again afterwards, without a token, to bring it back as anonymous.
     */
    logout: () => Promise<void>;
    /**
     * Move the messenger, or take our launcher away and bring it back, without
     * reloading it — from a route's `setup()` that wants the bubble gone while
     * it is on screen, say. The plugin's options are where it starts.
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
    /** The messenger's state, reactive: `ready`, `open`, `unread`, `inline`. */
    state: Readonly<Ref<MessengerState>>;
    /** Remove the messenger from the page. The plugin does this when the app unmounts. */
    destroy: () => void;
}
declare const goya24Key: InjectionKey<Goya24>;
/**
 * Vue plugin. `app.use(createGoya24({ key }))` puts the messenger on the
 * page once the app is in a browser, and `useGoya24()` controls it from any
 * component.
 *
 * ```ts
 * app.use(createGoya24({ key: import.meta.env.VITE_GOYA24_KEY, locale: "fa" }));
 * ```
 *
 * A site with its own support button passes `launcher: false` and opens the
 * panel from it: `const { open } = useGoya24()`.
 */
declare function createGoya24(options: MessengerOptions): Plugin;
/**
 * Control the messenger from any component under an app that installed
 * `createGoya24()`.
 *
 * ```vue
 * <script setup>
 * const { open, state } = useGoya24();
 * </script>
 * <button @click="open">پشتیبانی <span v-if="state.unread">{{ state.unread }}</span></button>
 * ```
 */
declare function useGoya24(): Goya24;
declare module "vue" {
    interface ComponentCustomProperties {
        $goya24: Goya24;
    }
}
/**
 * The messenger in a block of your page, rather than in its corner: open,
 * filling the block, with no bubble and nothing to close it down to.
 * Renders a `<div>` (your `class` and `style` land on it) and hands it to
 * the messenger once it is in the page; gives it back when it goes. Needs
 * the plugin, `app.use(createGoya24({ key }))`.
 *
 * A page has one messenger, so one block: the last one mounted takes it,
 * and when it goes the messenger returns to a `data-goya24-inline` element
 * if the page has one, else to its corner.
 *
 * ```vue
 * <Goya24Inline :look="{ radius: 16, accent: '#7a4a2a', font: 'lalezar' }" />
 * ```
 */
declare const Goya24Inline: vue.DefineComponent<vue.ExtractPropTypes<{
    /**
     * How the messenger looks in this block. Compared by value, so an object
     * written in the template does not resend it on every render; a change
     * restyles the messenger where it is, without reloading it.
     */
    look: {
        type: PropType<MessengerLook>;
        default: undefined;
    };
    /**
     * The block's height until your own CSS says otherwise, so the page does
     * not jump when the messenger arrives. A number is px. A `height` in
     * `style` wins; `null` leaves it to your stylesheet.
     */
    height: {
        type: PropType<number | string | null>;
        default: number;
    };
}>, () => vue.VNode<vue.RendererNode, vue.RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, vue.ComponentOptionsMixin, vue.ComponentOptionsMixin, {}, string, vue.PublicProps, Readonly<vue.ExtractPropTypes<{
    /**
     * How the messenger looks in this block. Compared by value, so an object
     * written in the template does not resend it on every render; a change
     * restyles the messenger where it is, without reloading it.
     */
    look: {
        type: PropType<MessengerLook>;
        default: undefined;
    };
    /**
     * The block's height until your own CSS says otherwise, so the page does
     * not jump when the messenger arrives. A number is px. A `height` in
     * `style` wins; `null` leaves it to your stylesheet.
     */
    height: {
        type: PropType<number | string | null>;
        default: number;
    };
}>> & Readonly<{}>, {
    look: MessengerLook;
    height: string | number | null;
}, {}, {}, {}, string, vue.ComponentProvideOptions, true, {}, any>;

export { type Goya24, Goya24Inline, createGoya24, goya24Key, useGoya24 };
