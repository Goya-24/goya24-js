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

The package is a client module (`"use client"`), so it drops straight into a Next.js App Router layout. Props mirror the core's options (`origin`, `locale`, `theme`, `alignment`, `padding`, `launcher`, `user`) plus `onReady`, `onOpen`, `onClose`, `onUnread(count)` and `onError(reason)`. Changing `user` after mount announces the new person as a claim; a proven identity (`id` + `hash`) has to be present at mount.

Changing `launcher`, `alignment` or `padding` moves the messenger that is already on the page — no reload, so an open conversation stays. A route that wants our bubble gone passes `launcher={false}` while it is on screen; dropping a prop hands it back to the workspace's setting. From a component under the provider, `useGoya24().update({ launcher: false })` does the same.

In a section of the page instead of its corner — a campaign landing's chat block — render `<Goya24Block>` under the provider. It is a `<div>` (give it a `className` or a `style` with a height) that the messenger sits in, open, for as long as it is rendered; `look` gives it its own colours, words and font:

```tsx
<Goya24Block
  style={{ height: 560 }}
  look={{
    accent: "#7b4a2c",
    header: ["#23304e", "#3e2719"],
    title: "مشاوره آموزشی",
    font: "lalezar",
  }}
/>
```

A new `look` changes the block in place, without a reload. `useGoya24().mount()` and `unmount()` do the same by hand.

Full documentation in the [repository README](https://github.com/Goya-24/goya24-js#readme).

MIT © Goya24
