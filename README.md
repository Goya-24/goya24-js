<p align="center">
  <img src="https://raw.githubusercontent.com/Goya-24/.github/main/profile/goya24-icon.svg" width="72" alt="">
</p>

<h1 align="center">goya24 JavaScript SDK</h1>

<p align="center">
  Put the <a href="https://goya24.com">goya24</a> AI support messenger on any site with one call — then open it from your own button, tell it who is signed in, and badge unread replies.
</p>

<p align="center">
  <a href="https://github.com/Goya-24/goya24-js/actions/workflows/ci.yml"><img src="https://github.com/Goya-24/goya24-js/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@goya24/messenger"><img src="https://img.shields.io/npm/v/@goya24/messenger?label=%40goya24%2Fmessenger" alt="npm"></a>
  <a href="https://www.npmjs.com/package/@goya24/react"><img src="https://img.shields.io/npm/v/@goya24/react?label=%40goya24%2Freact" alt="npm"></a>
  <a href="https://www.npmjs.com/package/@goya24/vue"><img src="https://img.shields.io/npm/v/@goya24/vue?label=%40goya24%2Fvue" alt="npm"></a>
  <a href="https://www.npmjs.com/package/@goya24/nuxt"><img src="https://img.shields.io/npm/v/@goya24/nuxt?label=%40goya24%2Fnuxt" alt="npm"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-0e7c86" alt="MIT"></a>
</p>

## Packages

| Package                                   | For                     | Size (min+br) |
| ----------------------------------------- | ----------------------- | ------------- |
| [`@goya24/messenger`](packages/messenger) | Any site, any framework | ~1.8 kB       |
| [`@goya24/react`](packages/react)         | React **and Next.js**   | ~1.1 kB       |
| [`@goya24/vue`](packages/vue)             | Vue 3                   | ~0.6 kB       |
| [`@goya24/nuxt`](packages/nuxt)           | Nuxt 3                  | module        |

All four share one version line. The wrappers are thin: everything they do, `@goya24/messenger` does, and the messenger itself is served by goya24 — the SDK never carries a copy of the UI, so a fix on the server reaches every site without a redeploy.

Don't use a bundler? The **script tag** from _Settings → Install_ in your goya24 workspace works everywhere, and the SDK is a typed wrapper over exactly that script. You can start with the tag and switch later; the SDK adopts a tag that is already on the page.

## Quick start

You need your workspace's public key from **Settings → Install**. It looks like `d24_pk_…`.

### Plain JavaScript / TypeScript

```sh
npm i @goya24/messenger
```

```ts
import { load } from "@goya24/messenger";

const messenger = load({
  key: "d24_pk_…",
  locale: "fa", // or "en"; defaults to the page's <html lang>
});

document.querySelector("#support")!.addEventListener("click", () => messenger.open());

messenger.on("unread", ({ count }) => {
  badge.textContent = count ? String(count) : "";
});
```

### React and Next.js

```sh
npm i @goya24/react
```

Put it once, in your root layout. It renders nothing itself; the messenger lives in its own frame in the corner of the page.

```tsx
// app/layout.tsx (App Router) — the package is a client module already
import { Goya24 } from "@goya24/react";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        {children}
        <Goya24 workspaceKey={process.env.NEXT_PUBLIC_GOYA24_KEY!} />
      </body>
    </html>
  );
}
```

To open it from your own button, use the provider and the hook:

```tsx
import { Goya24Provider, useGoya24 } from "@goya24/react";

function SupportButton() {
  const { open, unreadCount } = useGoya24();
  return <button onClick={open}>پشتیبانی {unreadCount > 0 && <span>{unreadCount}</span>}</button>;
}

export default function App() {
  return (
    <Goya24Provider workspaceKey={import.meta.env.VITE_GOYA24_KEY}>
      <Routes />
      <SupportButton />
    </Goya24Provider>
  );
}
```

The messenger in a section of the page instead of its corner, under the provider:

```tsx
import { Goya24Block } from "@goya24/react";

<Goya24Block
  style={{ height: 560 }}
  look={{ accent: "#7b4a2c", title: "مشاوره آموزشی", greetingStyle: "bubble", font: "lalezar" }}
/>;
```

### Vue 3

```sh
npm i @goya24/vue
```

```ts
// main.ts
import { createGoya24 } from "@goya24/vue";

app.use(createGoya24({ key: import.meta.env.VITE_GOYA24_KEY, locale: "fa" }));
```

```vue
<script setup lang="ts">
import { useGoya24 } from "@goya24/vue";
const { open, state } = useGoya24();
</script>

<template>
  <button @click="open">
    پشتیبانی <span v-if="state.unread">{{ state.unread }}</span>
  </button>
</template>
```

In a section of the page instead of its corner:

```vue
<script setup lang="ts">
import { Goya24Block } from "@goya24/vue";
</script>

<template>
  <Goya24Block style="height: 560px" :look="{ accent: '#7b4a2c', font: 'lalezar' }" />
</template>
```

### Nuxt 3

```sh
npm i @goya24/nuxt
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["@goya24/nuxt"],
  goya24: { locale: "fa" },
});
```

Set the key in the environment as `NUXT_PUBLIC_GOYA24_KEY` (or as `goya24.key` in the config); a site built with `nuxt generate` needs it at build time. `useGoya24()` from `@goya24/vue` works in every component, including during server rendering; the messenger itself only loads in the browser. `<Goya24Block>` is registered for every template, no import needed.

## Identifying the signed-in customer

Tell the messenger who is talking so the agent can look up their orders instead of asking who they are.

```ts
load({
  key: "d24_pk_…",
  user: {
    id: "u_1024",
    hash: "<HMAC-SHA256 of the id, computed on your server>",
    email: "sara@example.com",
    name: "Sara",
    phone: "09123456789",
    plan: "growth",
    traits: { orders: 12 },
  },
});
```

With `id` and `hash` the identity is **proven**: your server signs the id with the key from _Settings → Install_, and the messenger checks the signature before trusting anything. Without them the details are still sent, as a **claim** — useful, and the inbox marks it as one.

A proven identity has to be there when the messenger loads, because it travels in the boot request. Someone who signs in later can be announced with `identify(user)`; that is a claim.

## API

### `load(options): Messenger`

Puts the messenger on the page, or adopts one the site's script tag already installed. Idempotent: the second call returns the same instance. Browser-only; from a server-rendered framework, call it in an effect (the wrappers do).

| Option      | Type                         | Default              |
| ----------- | ---------------------------- | -------------------- |
| `key`       | `string`                     | — (required)         |
| `origin`    | `string`                     | `https://goya24.com` |
| `locale`    | `"fa" \| "en"`               | the page's `lang`    |
| `theme`     | `"light" \| "dark"`          | the page's scheme    |
| `alignment` | `"left" \| "right"`          | the workspace's      |
| `padding`   | `{ x?: number; y?: number }` | `20`                 |
| `launcher`  | `boolean`                    | `true`               |
| `user`      | `User`                       | —                    |

`launcher: false` is for a site that has drawn its own support button: our bubble is not drawn at all, the shut messenger takes no space and no clicks anywhere on the page, and the open panel has no bubble under it either — its header's close button is the way out. Open it yourself with `open()`, and follow `on("unread", …)` for a badge. Everything else about the messenger is unchanged.

```ts
const messenger = load({ key: "d24_pk_…", launcher: false });
myButton.addEventListener("click", () => messenger.open());
```

**A close button of your own, in the same corner.** The open panel sits where your button is, and a button under our frame cannot be clicked. Lift the frame past it with `padding.y` — your button's height plus the gap it keeps — and swap your two buttons on the events:

```ts
const messenger = load({ key: "d24_pk_…", launcher: false, padding: { y: 104 } });
messenger.on("open", () => swap(true));
messenger.on("close", () => swap(false));
```

A runnable page of exactly this — a site with its own open and close buttons in the corner — is [`examples/own-launcher`](examples/own-launcher).

On a phone the panel is the whole screen, as in every messenger, so your button is not reachable while it is open; the panel's own close button is the way out there.

### Changing it after load

The messenger loads once and, in a single-page app, stays with the visitor from page to page. `update()` moves it, or takes our launcher away and brings it back, without reloading it, so a conversation in progress stays where it is. `get()` returns the page's messenger from anywhere, including a page that did not load it.

```ts
import { get } from "@goya24/messenger";

// The app page: no bubble. Back on the home page: the bubble again.
get()?.update({ launcher: false });
get()?.update({ launcher: true });

// One page wants it on the left, above its cart bar.
get()?.update({ alignment: "left", padding: { y: 96 } });

// By device, with your own media query.
const phone = window.matchMedia("(max-width: 640px)");
const place = () => get()?.update({ padding: { y: phone.matches ? 88 : 20 } });
phone.addEventListener("change", place);
place();

// Hand both back to Settings → Messenger.
get()?.update({ alignment: null, padding: null });
```

A key you leave out keeps its value; `null` hands it back. What decides, each over the one before: the defaults (bottom right, 20px, our launcher drawn), the position the workspace chose in _Settings → Messenger_, the options given to `load()` or the script tag's attributes, and `update()`. Phones follow the same rules: unset, a phone keeps bottom right, and the open panel there is the whole screen whatever the padding.

In React the `launcher`, `alignment` and `padding` props do this: change one and the messenger that is already there moves, with no reload. `useGoya24().update()` does it from any component under the provider, and in Vue `useGoya24().update()` from any component.

### In a block of the page

The messenger can sit inside the page instead of over it: a campaign landing's chat section, the FAQ's "still stuck?" block. In a block it is open, fills the block, and has no bubble in the corner. `mount()` puts it there and gives that block its own look — colours, words and font — over the workspace's; `unmount()` sends it back.

```ts
import { get } from "@goya24/messenger";

get()?.mount("#chat", {
  radius: 20,
  accent: "#7b4a2c",
  header: ["#23304e", "#3e2719"],
  background: "#f6efe5",
  avatar: "https://example.com/logo.png",
  title: "مشاوره آموزشی",
  subtitle: "پاسخگویی سریع · ویژه کمپین یلدا",
  greeting: "سلام! خوش اومدی…",
  greetingStyle: "bubble",
  suggestionStyle: "chips",
  restart: "شروع مجدد",
  placeholder: "سوالت رو اینجا بنویس...",
  send: "label",
  attachments: false,
  voice: false,
  followUps: false,
  font: "lalezar",
});

// This page's own starting questions (false: none)
get()?.update({ suggestions: ["برای شروع کدوم ساز مناسب‌تره؟"] });
```

| `look` key        | What it changes                                                                    |
| ----------------- | ---------------------------------------------------------------------------------- |
| `radius`          | The card's corners, 0 to 28 px.                                                    |
| `accent`          | The brand colour: the visitor's bubbles, the send button.                          |
| `header`          | The header: one colour, or two (`["#23304e", "#3e2719"]`) for a gradient.          |
| `background`      | Behind the conversation.                                                           |
| `title`           | The header's name, in place of the agent's.                                        |
| `subtitle`        | The line under it, while nobody is typing.                                         |
| `avatar`          | The header's picture: an https URL or an image `data:` URL.                        |
| `greeting`        | The first words, in place of the workspace's greeting.                             |
| `greetingStyle`   | `"bubble"`: the greeting as the agent's first message, not a heading.              |
| `suggestionStyle` | `"chips"`: starting questions as short chips.                                      |
| `restart`         | A "start over" button in the header, with these words (`true`: the default label). |
| `placeholder`     | The composer's placeholder.                                                        |
| `send`            | `"label"`: a send button that says so, beside the box.                             |
| `attachments`     | `false`: no paperclip.                                                             |
| `voice`           | `false`: no microphone.                                                            |
| `followUps`       | `false`: no suggested next questions under a reply.                                |
| `font`            | A font from the workspace's library by its slug; `"default"` for the messenger's.  |

Fonts come from _Settings → Messenger → Font_, which lists the active ones with the code for each. A slug the library does not have, or a colour that does not parse, is as if it were not given: the messenger checks every value and draws text as text.

One messenger per page, so a page with a block has no bubble. The element `mount()` was given wins over a block marked `data-goya24-inline`; `mount()` again with the same element and a new look changes the look without reloading. A block with no height of its own gets 600px. `unmount(element)` only acts if that element is still the one the messenger is in, so a component leaving the page never takes the messenger out of the one that replaced it. `getState().inline` says where it is.

React and Vue have a component for it, `<Goya24Block look={…} />`, and Nuxt registers that component for every template. It renders a `<div>` (style it, give it a height) and mounts the messenger in it for as long as it is on the page. It needs a self-hosted goya24 recent enough to have `mount()`; an older `widget.js` leaves the messenger in its corner and the console says so once.

### `Messenger`

| Member                            | What it does                                                             |
| --------------------------------- | ------------------------------------------------------------------------ |
| `open()` / `close()` / `toggle()` | Show or hide the panel.                                                  |
| `identify(user)`                  | Tell the messenger who is signed in. Safe before it is ready.            |
| `update(options)`                 | Move it, or hide and show our launcher, without a reload. See above.     |
| `mount(target, look?)`            | Put it in a block of the page, with that block's own look. See above.    |
| `unmount(target?)`                | Send it back from the block to its corner.                               |
| `on(event, handler)`              | Listen; returns the unsubscribe function.                                |
| `getState()`                      | `{ ready, open, unread, inline }` right now.                             |
| `ready`                           | A promise that resolves once the messenger has booted. It never rejects. |
| `destroy()`                       | Remove the messenger. `load()` may be called again afterwards.           |

Events: `ready`, `open`, `close`, `unread` (`{ count }`), `error` (`{ reason }`). A listener that throws does not stop the others.

Every call made before the messenger is ready is queued and runs in order once it is.

## Browser support

Every browser the messenger itself supports: the last two versions of Chrome, Firefox, Safari and Edge, and iOS Safari 15+. The packages ship ES2020; if you support older browsers, your bundler's usual transpilation applies.

## Development

```sh
pnpm install
pnpm test        # vitest, every package
pnpm lint        # eslint + prettier
pnpm typecheck
pnpm build       # tsup → dist/ for every package
pnpm size        # bundle size against the limits in package.json
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how changes ship, and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License

[MIT](LICENSE) © Goya24
