import { mount } from "@vue/test-utils";
import { createSSRApp, defineComponent, h, nextTick, ref } from "vue";
import { renderToString } from "vue/server-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Messenger,
  MessengerEvent,
  MessengerOptions,
  MessengerState,
} from "@goya24/messenger";
import { createGoya24, Goya24Inline, useGoya24 } from "./index";

function fakeMessenger() {
  const handlers = new Map<MessengerEvent, Set<(detail: unknown) => void>>();
  const state: MessengerState = { ready: false, open: false, unread: 0, inline: false };
  const messenger: Messenger & { emit: (event: MessengerEvent, detail?: unknown) => void } = {
    open: vi.fn(),
    close: vi.fn(),
    toggle: vi.fn(),
    identify: vi.fn(),
    update: vi.fn(),
    mount: vi.fn(() => {
      state.inline = true;
    }),
    unmount: vi.fn(() => {
      state.inline = false;
    }),
    logout: vi.fn(() => Promise.resolve()),
    destroy: vi.fn(),
    getState: () => ({ ...state }),
    ready: Promise.resolve(),
    on: vi.fn((event: MessengerEvent, handler: (detail: never) => void) => {
      let set = handlers.get(event);
      if (!set) handlers.set(event, (set = new Set()));
      set.add(handler as (detail: unknown) => void);
      return () => set.delete(handler as (detail: unknown) => void);
    }),
    emit(event, detail = {}) {
      if (event === "ready") state.ready = true;
      if (event === "open") {
        state.open = true;
        state.unread = 0;
      }
      if (event === "close") state.open = false;
      if (event === "unread") state.unread = (detail as { count: number }).count;
      for (const handler of handlers.get(event) ?? []) handler(detail);
    },
  };
  return messenger;
}

const load = vi.fn<(options: MessengerOptions) => Messenger>();
let messenger: ReturnType<typeof fakeMessenger>;

vi.mock("@goya24/messenger", () => ({
  load: (options: MessengerOptions) => load(options),
}));

const Button = defineComponent({
  setup() {
    const { open, state } = useGoya24();
    return () =>
      h("div", [
        h("button", { onClick: open }, "open"),
        h(
          "output",
          `${state.value.ready ? "ready" : "booting"} ${state.value.open ? "open" : "shut"} ${state.value.unread}`,
        ),
      ]);
  },
});

beforeEach(() => {
  messenger = fakeMessenger();
  load.mockReset();
  load.mockImplementation(() => messenger);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createGoya24()", () => {
  it("loads the messenger once the app is mounted, with the options given", () => {
    const wrapper = mount(Button, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc", locale: "fa" })] },
    });
    expect(load).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledWith({ key: "d24_pk_abc", locale: "fa" });
    wrapper.unmount();
    expect(messenger.destroy).toHaveBeenCalledOnce();
  });

  it("carries launcher: false through to the messenger", () => {
    const wrapper = mount(Button, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc", launcher: false })] },
    });
    expect(load).toHaveBeenCalledWith({ key: "d24_pk_abc", launcher: false });
    wrapper.unmount();
  });

  it("carries userToken through to the messenger", () => {
    const wrapper = mount(Button, {
      global: {
        plugins: [createGoya24({ key: "d24_pk_abc", userToken: "jwt.for.sara" })],
      },
    });
    expect(load).toHaveBeenCalledWith({ key: "d24_pk_abc", userToken: "jwt.for.sara" });
    wrapper.unmount();
  });

  it("mirrors the state reactively and controls the messenger", async () => {
    const wrapper = mount(Button, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc" })] },
    });
    expect(wrapper.find("output").text()).toBe("booting shut 0");

    messenger.emit("ready");
    messenger.emit("unread", { count: 4 });
    await nextTick();
    expect(wrapper.find("output").text()).toBe("ready shut 4");

    await wrapper.find("button").trigger("click");
    expect(messenger.open).toHaveBeenCalledOnce();
    messenger.emit("open");
    await nextTick();
    expect(wrapper.find("output").text()).toBe("ready open 0");
  });

  it("exposes the handle as $goya24 too", () => {
    const Legacy = defineComponent({
      render() {
        return h("button", { onClick: () => this.$goya24.toggle() }, "toggle");
      },
    });
    const wrapper = mount(Legacy, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc" })] },
    });
    wrapper.find("button").trigger("click");
    expect(messenger.toggle).toHaveBeenCalledOnce();
  });
});

describe("useGoya24()", () => {
  it("throws without the plugin, with a sentence that says what to do", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => mount(Button)).toThrow(/app\.use\(createGoya24/);
  });
});

describe("the handle", () => {
  it("passes close() and identify() through, and is inert after destroy()", () => {
    const Controls = defineComponent({
      setup() {
        const goya24 = useGoya24();
        goya24.identify({ email: "s@example.com" });
        goya24.close();
        return () => h("span");
      },
    });
    const wrapper = mount(Controls, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc" })] },
    });
    expect(messenger.identify).toHaveBeenCalledWith({ email: "s@example.com" });
    expect(messenger.close).toHaveBeenCalledOnce();

    wrapper.vm.$goya24.destroy();
    wrapper.vm.$goya24.open();
    wrapper.vm.$goya24.update({ launcher: true });
    expect(messenger.open).not.toHaveBeenCalled();
    expect(messenger.update).not.toHaveBeenCalled();
    expect(wrapper.vm.$goya24.state.value).toEqual({
      ready: false,
      open: false,
      unread: 0,
      inline: false,
    });
  });

  it("ends a verified session with logout(), including from a setup() before mount", async () => {
    const SignOut = defineComponent({
      setup() {
        const goya24 = useGoya24();
        void goya24.logout();
        return () => h("span");
      },
    });
    const wrapper = mount(SignOut, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc", userToken: "jwt.for.sara" })] },
    });
    await Promise.resolve();
    expect(messenger.logout).toHaveBeenCalledOnce();
    expect(wrapper.vm.$goya24.state.value).toEqual({
      ready: false,
      open: false,
      unread: 0,
      inline: false,
    });
    wrapper.unmount();
  });

  it("resolves logout() after destroy(), rather than leaving the caller waiting", async () => {
    const wrapper = mount(Button, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc" })] },
    });
    wrapper.vm.$goya24.destroy();
    await expect(wrapper.vm.$goya24.logout()).resolves.toBeUndefined();
    expect(messenger.logout).not.toHaveBeenCalled();
  });

  it("update() moves the messenger already there, including from a setup() before mount", () => {
    // A route that wants our bubble gone asks while it is being set up —
    // before the app has mounted and the messenger exists. Kept, then sent.
    const AppPage = defineComponent({
      setup() {
        const goya24 = useGoya24();
        goya24.update({ launcher: false, alignment: "left" });
        return () => h("button", { onClick: () => goya24.update({ launcher: null }) }, "home");
      },
    });
    const wrapper = mount(AppPage, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc" })] },
    });
    expect(load).toHaveBeenCalledOnce();
    expect(messenger.update).toHaveBeenCalledWith({ launcher: false, alignment: "left" });

    wrapper.find("button").trigger("click");
    expect(messenger.update).toHaveBeenLastCalledWith({ launcher: null });
    expect(load).toHaveBeenCalledOnce();
    wrapper.unmount();
  });
});

describe("<Goya24Inline />", () => {
  const withPlugin = { global: { plugins: [createGoya24({ key: "d24_pk_abc" })] } };

  it("asks for the block before the messenger is loaded, and it gets it once it is", () => {
    // The component's onMounted runs inside app.mount(), before the plugin
    // has loaded anything: the call is kept, then sent.
    const wrapper = mount(Goya24Inline, { ...withPlugin, props: { look: { radius: 16 } } });
    expect(load).toHaveBeenCalledOnce();
    expect(messenger.mount).toHaveBeenCalledOnce();
    expect(messenger.mount).toHaveBeenCalledWith(wrapper.element, { radius: 16 });
    expect(load.mock.invocationCallOrder[0]).toBeLessThan(
      messenger.mount.mock.invocationCallOrder[0]!,
    );
    expect(wrapper.vm.$goya24.state.value.inline).toBe(true);
    wrapper.unmount();
  });

  it("renders a div of 600px unless told otherwise, with the page's class and style", () => {
    const sized = mount(Goya24Inline, { ...withPlugin, attrs: { class: "faq-chat" } });
    expect(sized.element.tagName).toBe("DIV");
    expect(sized.classes()).toContain("faq-chat");
    expect((sized.element as HTMLElement).style.height).toBe("600px");
    sized.unmount();

    const own = mount(Goya24Inline, { ...withPlugin, attrs: { style: "height: 70vh" } });
    expect((own.element as HTMLElement).style.height).toBe("70vh");
    own.unmount();

    const css = mount(Goya24Inline, { ...withPlugin, props: { height: null } });
    expect((css.element as HTMLElement).style.height).toBe("");
    css.unmount();

    const rem = mount(Goya24Inline, { ...withPlugin, props: { height: "40rem" } });
    expect((rem.element as HTMLElement).style.height).toBe("40rem");
    rem.unmount();
  });

  it("re-mounts the same element when the look changes, and not for an equal new object", async () => {
    const wrapper = mount(Goya24Inline, {
      ...withPlugin,
      props: { look: { font: "lalezar", header: ["#123", "#456"] } },
    });
    await wrapper.setProps({ look: { font: "lalezar", header: ["#123", "#456"] } });
    expect(messenger.mount).toHaveBeenCalledOnce();

    await wrapper.setProps({ look: { font: "default" } });
    expect(messenger.mount).toHaveBeenCalledTimes(2);
    expect(messenger.mount).toHaveBeenLastCalledWith(wrapper.element, { font: "default" });
    expect(messenger.unmount).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledOnce();
    wrapper.unmount();
  });

  it("calls unmount() when it goes, and the messenger stays loaded", async () => {
    const show = ref(true);
    const Page = defineComponent({
      setup: () => () => h("main", show.value ? [h(Goya24Inline)] : []),
    });
    const wrapper = mount(Page, withPlugin);
    show.value = false;
    await nextTick();
    expect(messenger.unmount).toHaveBeenCalledOnce();
    expect(messenger.unmount).toHaveBeenCalledWith();
    expect(messenger.destroy).not.toHaveBeenCalled();
    expect(wrapper.vm.$goya24.state.value.inline).toBe(false);
    wrapper.unmount();
  });

  it("a second block takes over, and the first going does not take it back", async () => {
    const first = ref(true);
    const Page = defineComponent({
      setup: () => () =>
        h("main", [
          first.value ? h(Goya24Inline, { id: "first" }) : null,
          h(Goya24Inline, { id: "second" }),
        ]),
    });
    const wrapper = mount(Page, withPlugin);
    expect(messenger.mount).toHaveBeenLastCalledWith(wrapper.find("#second").element, undefined);
    first.value = false;
    await nextTick();
    expect(messenger.unmount).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("renders on the server as a sized div, and loads and mounts nothing there", async () => {
    const app = createSSRApp(Goya24Inline, { class: "chat" });
    app.use(createGoya24({ key: "d24_pk_abc" }));
    await expect(renderToString(app)).resolves.toBe(
      '<div style="height:600px;" class="chat"></div>',
    );
    expect(load).not.toHaveBeenCalled();
    expect(messenger.mount).not.toHaveBeenCalled();
  });
});

describe("the handle's mount() and unmount()", () => {
  it("put the messenger in an element of the page's own, and give it back", () => {
    const Faq = defineComponent({
      setup() {
        const goya24 = useGoya24();
        return () =>
          h("div", [
            h("button", {
              id: "here",
              onClick: () => goya24.mount("#faq-chat", { voice: false }),
            }),
            h("button", { id: "done", onClick: goya24.unmount }),
          ]);
      },
    });
    const wrapper = mount(Faq, {
      global: { plugins: [createGoya24({ key: "d24_pk_abc" })] },
    });
    wrapper.find("#here").trigger("click");
    expect(messenger.mount).toHaveBeenCalledWith("#faq-chat", { voice: false });
    wrapper.find("#done").trigger("click");
    expect(messenger.unmount).toHaveBeenCalledWith();
    wrapper.unmount();
  });
});
