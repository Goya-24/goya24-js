---
"@goya24/messenger": minor
"@goya24/react": minor
---

Your own chat window: `connect()` in `@goya24/messenger` loads the headless core (`headless.js`) and hands back a client with the conversation as events (`message`, `stream`, `thinking`, `typing`, `state`, `error`) and `send`, `typing`, `upload`, `markRead`, `react`, `rate`. `@goya24/react` adds `useHeadless()` and `useConversation()`. The messenger itself now also emits `message` and `typing`. Headless authentication recommends a server-signed JWT (`userToken` / `user.token`); the legacy HMAC `user` (`id` + `hash`) still works. Sign on the server only.
