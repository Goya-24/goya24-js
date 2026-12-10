import * as vue from 'vue';
import { Ref, PropType, Plugin, InjectionKey } from 'vue';
import { User, UpdateOptions, BlockLook, MessengerState, MessengerOptions } from '@goya24/messenger';
export { Alignment, BlockLook, Locale, Messenger, MessengerEvent, MessengerEvents, MessengerOptions, MessengerState, Theme, UpdateOptions, User } from '@goya24/messenger';

interface Goya24 {
    open: () => void;
    close: () => void;
    toggle: () => void;
    /** Tell the messenger who is signed in. Prefer `user` in the plugin options for a proven identity. */
    identify: (user: User) => void;
    /**
     * Move the messenger, or take our launcher away and bring it back, without
     * reloading it — from a route's `setup()` that wants the bubble gone while
     * it is on screen, say. The plugin's options are where it starts.
     */
    update: (options: UpdateOptions) => void;
    /**
     * Put the messenger in an element of the page, open and filling it,
     * instead of its corner — `<Goya24Block>` does this for you. `look` gives
     * that block its own colours, words and font.
     */
    mount: (target: Element | string, look?: BlockLook) => void;
    /** Send the messenger back from the block `mount()` put it in. */
    unmount: (target?: Element | string) => void;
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
/**
 * The messenger inside the page instead of over it: a `<div>` the messenger
 * sits in, open and filling it, with no bubble in the corner — a campaign
 * landing's chat section, the FAQ's "still stuck?" block.
 *
 * One messenger per page: of two blocks, the one mounted last has it, and
 * when it goes the messenger goes back to its corner (or to a block marked
 * `data-goya24-inline`). Give it a height and the messenger fills it;
 * without one it is 600px tall.
 *
 * ```vue
 * <Goya24Block
 *   style="height: 560px"
 *   :look="{ accent: '#7b4a2c', title: 'مشاوره آموزشی', greetingStyle: 'bubble', font: 'lalezar' }"
 * />
 * ```
 */
declare const Goya24Block: vue.DefineComponent<vue.ExtractPropTypes<{
    /** The block's own colours, words and font, over the workspace's look. */
    look: {
        type: PropType<BlockLook>;
        default: undefined;
    };
}>, () => vue.VNode<vue.RendererNode, vue.RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, vue.ComponentOptionsMixin, vue.ComponentOptionsMixin, {}, string, vue.PublicProps, Readonly<vue.ExtractPropTypes<{
    /** The block's own colours, words and font, over the workspace's look. */
    look: {
        type: PropType<BlockLook>;
        default: undefined;
    };
}>> & Readonly<{}>, {
    look: BlockLook;
}, {}, {}, {}, string, vue.ComponentProvideOptions, true, {}, any>;
declare module "vue" {
    interface ComponentCustomProperties {
        $goya24: Goya24;
    }
}

export { type Goya24, Goya24Block, createGoya24, goya24Key, useGoya24 };
