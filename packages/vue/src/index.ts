import {
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  readonly,
  ref,
  shallowRef,
  watch,
  type App,
  type InjectionKey,
  type Plugin,
  type PropType,
  type Ref,
} from "vue";
import {
  load,
  type BlockLook,
  type Messenger,
  type MessengerOptions,
  type MessengerState,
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

export interface Goya24 {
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

export const goya24Key: InjectionKey<Goya24> = Symbol("goya24");

const SHUT: MessengerState = { ready: false, open: false, unread: 0, inline: false };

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
export function createGoya24(options: MessengerOptions): Plugin {
  return {
    install(app: App) {
      const state = shallowRef<MessengerState>({ ...SHUT });
      let messenger: Messenger | null = null;
      let destroyed = false;
      const offs: Array<() => void> = [];
      // A component's setup() runs before the app has mounted, and so before
      // the messenger exists. Calls made then are kept, not dropped.
      const pending: Array<(messenger: Messenger) => void> = [];
      const call = (fn: (messenger: Messenger) => void) => {
        if (destroyed) return;
        if (messenger) fn(messenger);
        else pending.push(fn);
      };

      const mount = () => {
        if (messenger || destroyed || typeof window === "undefined") return;
        messenger = load(options);
        state.value = messenger.getState();
        const sync = () => {
          if (messenger) state.value = messenger.getState();
        };
        offs.push(
          messenger.on("ready", sync),
          messenger.on("open", sync),
          messenger.on("close", sync),
          messenger.on("unread", sync),
        );
        for (const fn of pending.splice(0)) fn(messenger);
      };

      const destroy = () => {
        destroyed = true;
        pending.length = 0;
        for (const off of offs.splice(0)) off();
        messenger?.destroy();
        messenger = null;
        state.value = { ...SHUT };
      };

      const handle: Goya24 = {
        open: () => call((m) => m.open()),
        close: () => call((m) => m.close()),
        toggle: () => call((m) => m.toggle()),
        identify: (user) => call((m) => m.identify(user)),
        update: (options) => call((m) => m.update(options)),
        // Where the frame sits is no event of the loader's: read it back.
        mount: (target, look) =>
          call((m) => {
            m.mount(target, look);
            state.value = m.getState();
          }),
        unmount: (target) =>
          call((m) => {
            m.unmount(target);
            state.value = m.getState();
          }),
        state: readonly(state),
        destroy,
      };

      app.provide(goya24Key, handle);
      app.config.globalProperties.$goya24 = handle;

      // Server-side rendering has no page to put a frame on; the browser
      // mounts it. `mount` runs after `app.mount()` on the client.
      const originalMount = app.mount;
      app.mount = (...args: Parameters<App["mount"]>) => {
        const result = originalMount.call(app, ...args);
        mount();
        return result;
      };
      const originalUnmount = app.unmount;
      app.unmount = () => {
        destroy();
        originalUnmount.call(app);
      };
    },
  };
}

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
export function useGoya24(): Goya24 {
  const handle = inject(goya24Key, null);
  if (!handle) {
    throw new Error("useGoya24() needs the plugin: app.use(createGoya24({ key })).");
  }
  return handle;
}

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
export const Goya24Block = defineComponent({
  name: "Goya24Block",
  props: {
    /** The block's own colours, words and font, over the workspace's look. */
    look: { type: Object as PropType<BlockLook>, default: undefined },
  },
  setup(props) {
    const handle = inject(goya24Key, null);
    const element = ref<HTMLElement | null>(null);
    onMounted(() => {
      if (!handle) {
        console.warn(
          "@goya24/vue: <Goya24Block> needs the plugin: app.use(createGoya24({ key })).",
        );
        return;
      }
      if (element.value) handle.mount(element.value, props.look);
    });
    // A new look for the same block is mount() again: the messenger is
    // told, and stays where it is.
    watch(
      () => (props.look ? JSON.stringify(props.look) : ""),
      () => {
        if (handle && element.value) handle.mount(element.value, props.look);
      },
    );
    onBeforeUnmount(() => {
      if (handle && element.value) handle.unmount(element.value);
    });
    return () => h("div", { ref: element });
  },
});

declare module "vue" {
  interface ComponentCustomProperties {
    $goya24: Goya24;
  }
}
