---
"@goya24/messenger": minor
"@goya24/react": minor
"@goya24/vue": minor
"@goya24/nuxt": minor
---

The messenger in a block of the page, with that block's own look. `mount(target, look?)` and `unmount(target?)` put it in an element — open, filling it, no bubble — and give the block its own colours, words and font (`accent`, `header`, `background`, `title`, `subtitle`, `avatar`, `greeting`, `greetingStyle`, `suggestionStyle`, `restart`, `placeholder`, `send`, `attachments`, `voice`, `followUps`, `radius`, `font`). `update({ suggestions })` sets the page's starting questions, and `getState()` says whether the messenger is `inline`. React and Vue get a `<Goya24Block look={…} />` component, and the Nuxt module registers it for every template.
