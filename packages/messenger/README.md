<p><img src="https://github.com/Goya-24/goya24-js/raw/main/assets/icon.png" width="64" alt="Goya24"></p>

# @goya24/messenger

Load and control the [goya24](https://goya24.com) support messenger from any page. Framework-free, ~2.3 kB, TypeScript.

```sh
npm i @goya24/messenger
```

```ts
import { load } from "@goya24/messenger";

const messenger = load({ key: "d24_pk_…", locale: "fa" });

button.addEventListener("click", () => messenger.open());
messenger.on("unread", ({ count }) => (badge.textContent = count ? String(count) : ""));
```

- `load(options)` puts the messenger on the page, or adopts a script tag that is already there. Idempotent.
- `launcher: false` hides our bubble for a site that has its own support button — nothing in the corner, nothing under the open panel; you call `open()`.
- `open()`, `close()`, `toggle()`, `identify(user)`, `logout()`, `destroy()`.
- `mount(target, look?)` puts it in a block of your page with a look of its own; `unmount()` gives the block back. See below.
- `update({ launcher, alignment, padding, suggestions })` moves it, hides and shows our bubble, or sets the page's starting questions, after load and without a reload — a route that wants the bubble gone, a page that wants it on the other side. `get()` returns the page's messenger from anywhere; `null` hands a key back to the workspace's setting.
- `on(event, handler)` for `ready`, `open`, `close`, `unread`, `error`; returns the unsubscribe.
- `getState()` → `{ ready, open, unread, inline }`; `ready` is a promise.
- Calls made before the messenger has booted are queued and run in order.

## In a block of the page

The messenger can sit in a block of your page instead of its corner — open, filling the block (100% × 100%), with no bubble and no close or expand button.

```ts
const messenger = load({ key: "d24_pk_…" });
messenger.mount("#help", { radius: 16, accent: "#7a4a2a", font: "lalezar" });

// The same element with a new look: restyled where it is, no reload.
messenger.mount("#help", { radius: 16, font: "default" });

// When the block goes:
messenger.unmount();
```

`mount(target, look?)` takes an element that is in the page or a CSS selector; anything else is refused with a warning. A block under 240px tall (a plain `div`) gets a frame of at least 600px, so give yours a height. `unmount()` takes no arguments. Both are queued until the loader script has run, like every other call. An element that leaves the page gives the frame back by itself; call `unmount()` anyway when yours goes. While it is in a block, `close()` and `toggle()` do nothing and `getState().inline` is `true`. Moving the frame can reload it where the browser has no `Element.moveBefore` (Chrome 133+ has it): the same visitor in the same conversations; the SDK's `ready` does not fire again.

**One block per page.** A page has one messenger — one visitor, one connection — so one block. The last `mount()` wins; two blocks at once are not supported. An element given to `mount()` wins over any element marked `data-goya24-inline`; when it is given back, the messenger goes to the first such element, else to its corner.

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

## Identifying the signed-in customer

**JWT (HS256) is the recommended method.** Pass the token your server signed as `userToken`; it is written on the loader tag as `data-user-token`. `user.token` is also accepted. The same `userToken` works on `connect()` for your own chat window. The legacy HMAC (`user.id` + `user.hash`) still works; if both are given, the JWT wins.

```ts
import { connect, load } from "@goya24/messenger";

const messenger = load({ key: "d24_pk_…", userToken: tokenFromYourServer });
const chat = await connect({ key: "d24_pk_…", userToken: tokenFromYourServer });

// On sign-out:
await messenger.logout();
load({ key: "d24_pk_…" });
```

Sign on your server (Node example):

```js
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

**JWT signing must happen only on your backend.** Never put `identity_secret` in client or browser code, a public env var, or a git repository.

Full documentation and the options table are in the [repository README](https://github.com/Goya-24/goya24-js#readme).

MIT © Goya24
