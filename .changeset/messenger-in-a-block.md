---
"@goya24/messenger": minor
"@goya24/react": minor
"@goya24/vue": minor
"@goya24/nuxt": minor
---

The messenger in a block of the page. `mount(target, look?)` moves the messenger out of its corner into an element of the page (or a selector), open and filling it, with no bubble and no close or expand button; `unmount()` gives it back — to the first `data-goya24-inline` element on the page, else to the corner. Both are queued until `widget.js` has loaded, like every other call. `look` gives the block its own appearance (`MessengerLook`: `radius`, `followUps`, `accent`, `header`, `background`, `title`, `subtitle`, `avatar`, `greeting`, `greetingStyle`, `suggestionStyle`, `restart`, `placeholder`, `send`, `attachments`, `voice` and `font` — a font slug from the workspace's library, or `"default"`); a field of the wrong shape is left out with a console warning, and calling `mount()` again on the same element with a new look restyles it without a reload. `getState()` now also has `inline`. React has `<Goya24Inline look className style />` and Vue `<Goya24Inline :look>`, which render the block (600px tall unless told otherwise), compare `look` by value, and unmount on teardown; `useGoya24()` has `mount` and `unmount` in both. The Nuxt module registers `<Goya24Inline>` for every page: on the server it renders the empty block and touches nothing. A page has one messenger, so one block: the last one mounted takes it. It needs the `widget.js` goya24.com serves from this release on; an older one leaves the messenger in its corner and says so once on the console.
