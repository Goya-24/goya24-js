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
| [`@goya24/messenger`](packages/messenger) | Any site, any framework | ~2.3 kB       |
| [`@goya24/react`](packages/react)         | React **and Next.js**   | ~1.3 kB       |
| [`@goya24/vue`](packages/vue)             | Vue 3                   | ~0.8 kB       |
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

Set the key in the environment as `NUXT_PUBLIC_GOYA24_KEY` (or as `goya24.key` in the config); a site built with `nuxt generate` needs it at build time. `useGoya24()` from `@goya24/vue` works in every component, including during server rendering; the messenger itself only loads in the browser.

## Identifying the signed-in customer

Tell the messenger who is talking so the agent can look up their orders instead of asking who they are.

**JWT (HS256) is the recommended method.** Your server signs a short-lived token with the signing key from _Settings → Install_ (`identity_secret`). Every field in a valid token (`sub`, and optionally `name`, `email`, `phone`, `plan`, `attributes`) is stored as a verified fact. Fetch the token from your own authenticated backend; never sign in the browser.

```ts
// Browser: the token came from your server. The signing key stays there.
const messenger = load({
  key: "d24_pk_…",
  userToken: tokenFromYourServer,
});
```

A short server-side signing example (Node). `GOYA24_IDENTITY_SECRET` is the workspace signing key; keep it in server environment variables only:

```js
import { createHmac } from "node:crypto";

function signUserToken(user, secret = process.env.GOYA24_IDENTITY_SECRET) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      name: user.name,
      email: user.email,
      iat: now,
      exp: now + 3600, // one hour; never more than 24 hours
    }),
  ).toString("base64url");
  const sig = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}
```

**JWT signing must happen only on your backend.** Never put `identity_secret` in client or browser code, a mobile app bundle, a public env var (`NEXT_PUBLIC_*`, `VITE_*`, `NUXT_PUBLIC_*`, `PUBLIC_*`), or a git repository. The browser only ever receives the signed `userToken`.

When the customer signs out, end the verified session and load the messenger again without a token:

```ts
await messenger.logout();
load({ key: "d24_pk_…" });
```

### Legacy HMAC (backward compatible)

Existing integrations that pass `user.id` and `user.hash` still work. `hash` is HMAC-SHA256 of the id, hex, computed on your server with the same signing key. That proves the id alone; `name`, `email` and the rest travel as unverified claims. Prefer a JWT for new work. If both a JWT and a legacy `user` are given, the JWT wins.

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

Without a JWT or a legacy hash the details are still sent, as a **claim** — useful, and the inbox marks it as one.

A proven identity has to be there when the messenger loads, because it travels in the boot request. Someone who signs in later can be announced with `identify(user)`; that is a claim. To switch to a newly signed JWT, call `destroy()` and `load()` again (the React wrapper reloads when `userToken` changes).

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
| `userToken` | `string`                     | —                    |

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

// This page's own starting questions (false: none).
get()?.update({ suggestions: ["Which plan fits a small shop?"] });

// Hand both back to Settings → Messenger.
get()?.update({ alignment: null, padding: null });
```

A key you leave out keeps its value; `null` hands it back. What decides, each over the one before: the defaults (bottom right, 20px, our launcher drawn), the position the workspace chose in _Settings → Messenger_, the options given to `load()` or the script tag's attributes, and `update()`. Phones follow the same rules: unset, a phone keeps bottom right, and the open panel there is the whole screen whatever the padding.

In React the `launcher`, `alignment` and `padding` props do this: change one and the messenger that is already there moves, with no reload. `useGoya24().update()` does it from any component under the provider, and in Vue `useGoya24().update()` from any component.

### In a block of the page

The messenger can sit in a block of your page instead of its corner — your help page, a contact section, under a product: open, filling the block, with no bubble and no close or expand button. It is the same messenger and the same frame, moved.

```ts
const messenger = load({ key: "d24_pk_…" });
messenger.mount(document.getElementById("help")!, {
  radius: 16,
  accent: "#7a4a2a",
  font: "lalezar",
});
// or by selector: messenger.mount("#help")

// Later, when the block goes:
messenger.unmount();
```

React, Vue and Nuxt have a component for it, which renders the block, mounts it, restyles it when its `look` changes and unmounts it when it goes:

```tsx
// React / Next.js — in an app that renders <Goya24 /> or <Goya24Provider>
import { Goya24Inline } from "@goya24/react";

<Goya24Inline className="help-chat" look={{ radius: 16, accent: "#7a4a2a", font: "lalezar" }} />;
```

```vue
<!-- Vue 3 (with the plugin); in Nuxt it is there without the import -->
<script setup lang="ts">
import { Goya24Inline } from "@goya24/vue";
</script>

<template>
  <Goya24Inline class="help-chat" :look="{ radius: 16, accent: '#7a4a2a', font: 'lalezar' }" />
</template>
```

- **`mount(target, look?)`** takes an element that is in the page, or a CSS selector that finds one; anything else is refused with a console warning. The frame fills the element, 100% × 100%. An element less than 240px tall (a plain `div` has no height of its own) gets a frame of at least 600px. The components give their block `height: 600px` unless you give it one (`style`, or `height={null}` / `:height="null"` to leave it to your stylesheet), so the page does not jump when the messenger arrives.
- **Calling `mount()` again on the same element with a new look** restyles it where it is, without reloading. The components do this when `look` changes, comparing by value, so a look written inline is not resent on every render.
- **`unmount()`** gives the block back: the messenger goes to the first `[data-goya24-inline]` element on the page if there is one, else to its corner. An element that leaves the page gives the frame back by itself; call `unmount()` anyway when yours goes (the components do), so the next page does not keep the claim.
- **While it is in a block**, `close()` and `toggle()` do nothing and `getState().inline` is `true`.
- **Moving the frame can reload it** — in browsers without `Element.moveBefore` (Chrome 133+ has it). It is the same visitor in the same conversations. The SDK's `ready` has already resolved for the page and does not fire again.
- Like every other call, `mount()` and `unmount()` are queued until the messenger's script has loaded.

**One block per page.** A page has one messenger — one visitor, one connection, one sound for a reply — and so one block. The last `mount()` wins: a second `<Goya24Inline>` takes the messenger from the first, and the first one going later does not take it back. Two blocks at once are not supported. An element given to `mount()` also wins over any element marked `data-goya24-inline`.

The **look** is `mount()`'s second argument, and the `look` prop of the components:

| Field             | Value                             | What it changes                                                                                                                                                                                  | On the element                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| `radius`          | number, 0–28                      | The card's corners, in px (rounded and held to 0–28).                                                                                                                                            | `data-goya24-radius="16"`                    |
| `followUps`       | `false`                           | Hides the suggested next questions under the agent's answers.                                                                                                                                    | `data-goya24-follow-ups="none"`              |
| `accent`          | CSS colour                        | The brand colour: the visitor's bubbles, the send button.                                                                                                                                        | `data-goya24-accent`                         |
| `header`          | CSS colour, or `[colour, colour]` | The header: one colour, or two for a gradient from the start side.                                                                                                                               | `data-goya24-header="#1f2a44, #4a2c1a"`      |
| `background`      | CSS colour                        | Behind the conversation.                                                                                                                                                                         | `data-goya24-background`                     |
| `title`           | string                            | The header's name, in place of the agent's.                                                                                                                                                      | `data-goya24-title`                          |
| `subtitle`        | string                            | The line under the title, while nobody is typing.                                                                                                                                                | `data-goya24-subtitle`                       |
| `avatar`          | `https://…` or `data:image/…` URL | The header's picture.                                                                                                                                                                            | `data-goya24-avatar`                         |
| `greeting`        | string                            | The first words, in place of the workspace's greeting.                                                                                                                                           | `data-goya24-greeting`                       |
| `greetingStyle`   | `"bubble"`                        | The greeting as the agent's first message rather than a heading.                                                                                                                                 | `data-goya24-greeting-style="bubble"`        |
| `suggestionStyle` | `"chips"`                         | The starting questions as short chips.                                                                                                                                                           | `data-goya24-suggestion-style="chips"`       |
| `restart`         | string, or `true`                 | A button in the header that starts a new conversation: its label, or `true` for the default label.                                                                                               | `data-goya24-restart` (empty: default label) |
| `placeholder`     | string                            | The composer's placeholder.                                                                                                                                                                      | `data-goya24-placeholder`                    |
| `send`            | `"label"`                         | A send button that says so, beside the box, instead of an arrow in it.                                                                                                                           | `data-goya24-send="label"`                   |
| `attachments`     | `false`                           | No paperclip.                                                                                                                                                                                    | `data-goya24-attachments="none"`             |
| `voice`           | `false`                           | No microphone.                                                                                                                                                                                   | `data-goya24-voice="none"`                   |
| `font`            | font slug, or `"default"`         | A font from your workspace's library, by the slug shown under the font picker in _Settings → Messenger → Font_ — `font: "lalezar"`, say. `font: "default"` is the messenger's own built-in font. | `data-goya24-font="lalezar"`                 |

Every field is optional; one you leave out keeps the workspace's choice from _Settings → Messenger_. goya24 checks every value again — a colour must parse, a picture must be https or an image `data:` URL — and draws text as text. Strings are cut at 300 characters (`avatar` at 20,000). A value of the wrong shape (a number for `title`, `"16px"` for `radius`) is left out with a warning in the console; the other fields still apply.

**Without code:** mark the element with `data-goya24-inline`, and write the look as the attributes in the last column — `<div data-goya24-inline data-goya24-radius="16" data-goya24-font="lalezar"></div>`. `data-goya24-suggestions="none"` there also hides the starting questions. Where both say something, the object given to `mount()` wins over the element's attributes.

The look does not include the starting questions: those are the page's, set with `update({ suggestions })` — a list of up to 4 questions in place of the workspace's, `false` for none, `null` to hand them back:

```ts
get()?.update({ suggestions: ["برای شروع کدوم ساز مناسب‌تره؟"] });
```

### `Messenger`

| Member                            | What it does                                                             |
| --------------------------------- | ------------------------------------------------------------------------ |
| `open()` / `close()` / `toggle()` | Show or hide the panel. In a block, `close()` and `toggle()` do nothing. |
| `identify(user)`                  | Tell the messenger who is signed in. Safe before it is ready.            |
| `logout()`                        | End a verified session. Then `load()` again, without a token.            |
| `update(options)`                 | Move it, or hide and show our launcher, without a reload. See above.     |
| `mount(target, look?)`            | Put it in a block of the page, with a look of its own. See above.        |
| `unmount()`                       | Give the block back: to a `data-goya24-inline` element, else the corner. |
| `on(event, handler)`              | Listen; returns the unsubscribe function.                                |
| `getState()`                      | `{ ready, open, unread, inline }` right now.                             |
| `ready`                           | A promise that resolves once the messenger has booted. It never rejects. |
| `destroy()`                       | Remove the messenger. `load()` may be called again afterwards.           |

Events: `ready`, `open`, `close`, `unread` (`{ count }`), `error` (`{ reason }`), `message` (each message of the conversation once: `{ id, conversationId, author, authorName, text, attachments, at }`, `author` being `customer`, `agent` or `human`) and `typing` (`{ typing, name }`, a teammate in your inbox). A listener that throws does not stop the others.

Every call made before the messenger is ready is queued and runs in order once it is.

## Your own chat window (headless)

Want the conversation to look entirely like your site? `connect()` gives you the messenger without its face: no frame and no bubble, only the conversation as events. You draw the list, the composer and the typing dots. The core (`headless.js`) is served by goya24 like the messenger itself, so fixes reach your site without a redeploy. The visitor is the messenger's own on your site, so pages with the messenger and pages with your window share one history.

**JWT (HS256) is the recommended way to prove who is signed in**, the same as for the messenger. Fetch `userToken` from your own authenticated backend and pass it to `connect()`; the headless core sends it as `user.token` on boot. **JWT signing must happen only on your backend** — never put `identity_secret` in client or browser code, a mobile app bundle, a public env var, or a git repository. The legacy HMAC (`user.id` + `user.hash`) still works; if both a JWT and a legacy `user` are given, the JWT wins.

```ts
import { connect } from "@goya24/messenger";

const chat = await connect({ key: "d24_pk_…", userToken: tokenFromYourServer });
const conversation = await chat.open(); // the latest open one, or a new one

conversation.on("message", (m) => draw(m)); // each message once
conversation.on("stream", ({ turnId, text, done }) => drawDraft(turnId, text)); // the answer as it is written
conversation.on("thinking", ({ active, tool }) => spinner(active));
conversation.on("typing", ({ typing, name }) => dots(typing, name)); // a teammate
conversation.on("state", ({ state, replyEta }) => banner(state)); // open, escalated, assigned, closed

input.addEventListener("input", () => conversation.typing()); // sent at most every 2.5s
form.addEventListener("submit", () => conversation.send(input.value));
```

Also on the client: `conversations()`, `start()` for a new conversation, `upload(file)` then `send(text, { attachments })`, `identify()`, `logout()` and `disconnect()`. On a conversation: `messages`, `markRead()`, `react(id, "up")`, `rate(5)` and `refresh()`. Attachments come typed by `kind` (product, form, document, contact, link, …). If your workspace lists allowed domains, the page must be one of them. Session replay and co-browsing are not part of headless.

In React:

```tsx
import { useConversation, useHeadless } from "@goya24/react";

function Support({ userToken }: { userToken: string }) {
  const { chat, error } = useHeadless({ workspaceKey: "d24_pk_…", userToken });
  const { messages, draft, thinking, typing, send, typingPulse } = useConversation(chat);
  // …your own components
}
```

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
