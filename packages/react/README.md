<p><img src="https://github.com/Goya-24/goya24-js/raw/main/assets/icon.png" width="64" alt="Goya24"></p>

# @goya24/react

The [goya24](https://goya24.com) support messenger for React and Next.js. A component that mounts it, a provider and a hook that control it. ~1.3 kB on top of `@goya24/messenger`.

```sh
npm i @goya24/react
```

```tsx
import { Goya24 } from "@goya24/react";

// Once, in your root layout. Renders nothing; the messenger lives in its own frame.
<Goya24 workspaceKey={process.env.NEXT_PUBLIC_GOYA24_KEY!} locale="fa" />;
```

Open it from your own button:

```tsx
import { Goya24Provider, useGoya24 } from "@goya24/react";

function SupportButton() {
  const { open, unreadCount } = useGoya24();
  return <button onClick={open}>پشتیبانی {unreadCount > 0 && `(${unreadCount})`}</button>;
}

<Goya24Provider workspaceKey="d24_pk_…">
  <App />
  <SupportButton />
</Goya24Provider>;
```

The package is a client module (`"use client"`), so it drops straight into a Next.js App Router layout. Props mirror the core's options (`origin`, `locale`, `theme`, `alignment`, `padding`, `launcher`, `user`, `userToken`) plus `onReady`, `onOpen`, `onClose`, `onUnread(count)` and `onError(reason)`. Changing `user` after mount announces the new person as a claim; a proven identity has to be present at mount. Changing `userToken` reloads the messenger so the new JWT is there at boot.

**JWT (HS256) is the recommended way to prove who is signed in.** Fetch `userToken` from your backend and pass it to `<Goya24>` or `<Goya24Provider>`. On sign-out, `useGoya24().logout()` ends the verified session. The legacy HMAC (`user.id` + `user.hash`) still works. For your own chat window, pass the same `userToken` to `useHeadless()`; changing it reconnects.

```tsx
<Goya24Provider workspaceKey="d24_pk_…" userToken={tokenFromYourServer}>
  <App />
</Goya24Provider>
```

```js
// Server only — never ship identity_secret to the browser.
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

**JWT signing must happen only on your backend.** Never put `identity_secret` in client or browser code, a `NEXT_PUBLIC_*` variable, or a git repository.

Changing `launcher`, `alignment` or `padding` moves the messenger that is already on the page — no reload, so an open conversation stays. A route that wants our bubble gone passes `launcher={false}` while it is on screen; dropping a prop hands it back to the workspace's setting. From a component under the provider, `useGoya24().update({ launcher: false })` does the same.

## In a block of the page

`<Goya24Inline>` puts the messenger in a block of your page instead of its corner — open, filling the block, with no bubble and no close or expand button. It renders a `div`, hands it to the messenger once it is in the page, restyles it when `look` changes, and gives it back when it unmounts. It needs a `<Goya24>` or `<Goya24Provider>` somewhere in the app; which one renders first does not matter.

```tsx
import { Goya24Inline } from "@goya24/react";

export default function HelpPage() {
  return (
    <main>
      <h1>Help</h1>
      <Goya24Inline
        className="help-chat"
        look={{ radius: 16, accent: "#7a4a2a", font: "lalezar" }}
      />
    </main>
  );
}
```

- `look` is compared by value, so an object written inline is not resent on every render; a real change restyles the messenger where it is, without a reload.
- The block is `height: 600px` unless `style` gives it a height, or `height={null}` leaves it to your `className`; `height` also takes any CSS length. Other `div` props (`id`, `className`, `aria-*`) pass through.
- For an element you render yourself, `useGoya24()` returns `mount(target, look?)` (an element or a selector) and `unmount()`.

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
