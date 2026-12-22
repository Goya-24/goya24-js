<p><img src="https://github.com/Goya-24/goya24-js/raw/main/assets/icon.png" width="64" alt="Goya24"></p>

# @goya24/nuxt

Nuxt 3 module for the [goya24](https://goya24.com) support messenger.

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

Drew your own support button? `goya24: { launcher: false }` leaves ours out — nothing in the corner and nothing under the open panel — and `const { open } = useGoya24()` opens it. Only on some pages? `useGoya24().update({ launcher: false })` in that page's `setup()`, and `{ launcher: true }` where it should come back: the messenger is not reloaded.

Put the key in the environment:

```sh
NUXT_PUBLIC_GOYA24_KEY=d24_pk_…
```

`key`, `origin`, `locale`, `theme`, `alignment` and `launcher` can each come from the environment as `NUXT_PUBLIC_GOYA24_<FIELD>`, and a variable wins over `nuxt.config`. They are read when the server starts. A site generated to static files with `nuxt generate` has no server, so there they must be set when it is built.

In components:

```vue
<script setup lang="ts">
import { useGoya24 } from "@goya24/vue";
const { open, state } = useGoya24();
</script>
```

`useGoya24()` works in any component, including while the page is rendered on the server. The messenger itself only ever loads in the browser; on the server the handle does nothing and `state` says not ready yet. Without a key the messenger never loads, the browser console says so once, and the page still renders.

**JWT (HS256) is the recommended way to prove who is signed in.** Put the token your server signed in `goya24.userToken` (or `runtimeConfig.public.goya24.userToken`) for that request. On sign-out, `useGoya24().logout()` ends the verified session. The legacy HMAC (`user.id` + `user.hash`) still works.

```js
// Server only — a Nuxt server route, never a public env var.
import { createHmac } from "node:crypto";

function signUserToken(user, secret = process.env.GOYA24_IDENTITY_SECRET) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: user.id, name: user.name, email: user.email, iat: now, exp: now + 3600 }),
  ).toString("base64url");
  const sig = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}
```

**JWT signing must happen only on your backend.** Never put `identity_secret` in client code, `NUXT_PUBLIC_*`, or a git repository. The browser only receives the signed `userToken`.

## In a block of the page

`<Goya24Inline>` is registered by the module: use it in any page, no import. It puts the messenger in a block of your page instead of its corner — open, filling the block, with no bubble and no close or expand button — restyles it when `look` changes, and gives it back when the page goes.

```vue
<!-- pages/help.vue -->
<template>
  <h1>Help</h1>
  <Goya24Inline class="help-chat" :look="{ radius: 16, accent: '#7a4a2a', font: 'lalezar' }" />
</template>
```

On the server it renders the empty block at its height, so the page does not jump; nothing touches `window` there, and the messenger is handed the block only in the browser, after the page has mounted. No `<ClientOnly>` is needed.

- `look` is compared by value, so an object written in the template is not resent on every render.
- The block is `height: 600px` unless your `style` gives it a height, or `:height="null"` leaves it to your `class`.
- For an element you render yourself, `useGoya24()` returns `mount(target, look?)` and `unmount()`. Without a key they do nothing, like the rest of the handle.

While it is in a block, `close()` and `toggle()` do nothing and `getState().inline` is `true`. Moving the frame can reload it where the browser has no `Element.moveBefore` (Chrome 133+ has it): the same visitor in the same conversations; the SDK's `ready` does not fire again.

**One block per page.** A page has one messenger — one visitor, one connection — so one block. The last `<Goya24Inline>` mounted takes it from the one before, and that one unmounting later does not take it back. Two blocks at once are not supported. An element given to `mount()` wins over any element marked `data-goya24-inline`; when it is given back, the messenger goes to the first such element, else to its corner.

The look — every field optional, and the same as the `data-goya24-*` attributes on a marked element, which the object wins over:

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

Full documentation in the [repository README](https://github.com/Goya-24/goya24-js#readme).

MIT © Goya24
