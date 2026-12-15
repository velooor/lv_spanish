# API (`apps/api`, Hono on a Cloudflare Worker)

> Index: [docs/CLAUDE.md](CLAUDE.md) · data model: [ARCHITECTURE.md](ARCHITECTURE.md#database-d1-appsapimigrationssql)

JSON in and out, same origin as the web app (CORS open for the Android WebView origin `https://localhost` and `capacitor://localhost`). **Accounts (R17):** every route except the sign-in ones needs `Authorization: Bearer <token>` (the app's own session token); without a valid one it answers `401 { error }`. Materials are shared; sessions, answers and stats are the signed-in user's. **Language (R18):** the Worker teaches the language in its `LANGUAGE` var (`es`, `pl`); the prompts, the schemas, the import shapes (a Polish word is `{ pl, ru, note? }`; verbs use that language's persons and tenses) and the verb task labels follow it. Every body and query is validated with the domain schemas; an invalid one gets `400 { "error": string, "issues"?: [{ "path": string, "message": string }] }`.

| Method & path            | Body / query                                                              | Returns                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/google`  | `{ idToken }` (a Google ID token; open route)                             | `{ token, user: { id, email, name } }`; `401` bad token, `503` client id not configured                               |
| `POST /api/auth/dev`     | `{ email }` (open route; only with `DEV_LOGIN=1`, local and e2e)          | as above; `404` everywhere else (production)                                                                          |
| `POST /api/auth/logout`  | —                                                                         | `{ ok: true }`; ends this session only                                                                                |
| `GET /api/me`            | —                                                                         | `{ id, email, name }`                                                                                                 |
| `GET /api/topics`        | —                                                                         | `[{ id, title, position, words, grammar, verbs }]` in order                                                           |
| `POST /api/topics`       | `{ title }`                                                               | the topic (added last)                                                                                                |
| `PATCH /api/topics/:id`  | `{ title?, position? }`                                                   | the topic; `position` moves it and renumbers the others                                                               |
| `DELETE /api/topics/:id` | —                                                                         | `{ ok: true }`; its words stay in the bank without a topic                                                            |
| `GET /api/words`         | `?topic=id` (optional; `none` = without topic)                            | `[{ id, es, ru, note, topicId }]`                                                                                     |
| `POST /api/words`        | `{ es, ru, note?, topicId? }` (R4)                                        | the word, or `409` if `(es, ru)` exists, ignoring case and extra spaces                                               |
| `PUT /api/words/:id`     | `{ es, ru, note?, topicId }` (null = bank only); a missing note clears it | the word; `409` if `(es, ru)` is another word's (ignoring case and spaces); `404` unknown word or topic               |
| `DELETE /api/words/:id`  | —                                                                         | `{ ok: true }`                                                                                                        |
| `POST /api/import/:kind` | `{ topicId, items, dryRun? }`; kind `words`/`grammar`/`verbs` (R2)        | `{ added: n, duplicates: [label], items: [label] }` (duplicates ignore case and extra spaces); `dryRun` saves nothing |
| `GET /api/prompts`       | —                                                                         | `[{ kind, text, updatedAt }]`                                                                                         |
| `PUT /api/prompts/:kind` | `{ text }`                                                                | the prompt                                                                                                            |
| `GET /api/schemas`       | —                                                                         | `[{ kind, json }]` (JSON Schema text)                                                                                 |
| `GET /api/session`       | `?topics=1,2&mode=mixed&today=YYYY-MM-DD&size=20`                         | `{ practice: boolean, exercises: Exercise[] }` (domain type)                                                          |
| `POST /api/answers`      | `{ today, answers: [{ kind, itemId, direction, correct }] }`              | `{ ok: true }`; applies `review()` and logs each answer                                                               |
| `GET /api/stats`         | `?today=YYYY-MM-DD`                                                       | per topic `{ new, learning, known, due, struggling }` + totals                                                        |

`today` comes from the device, so "due today" follows the learner's local date.
