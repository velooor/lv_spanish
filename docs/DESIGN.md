# Design — current state

> Index: [docs/CLAUDE.md](CLAUDE.md) · requirements: [REQUIREMENTS.md](REQUIREMENTS.md) (R5–R10, R12, R15) · code: `apps/web/src/styles.css`

The as-built design system. Change it here in the same commit as the CSS.

## Direction

Dark only (R9). **Night in Spain**, built on lv_banking's main design points, which the user asked for on 2026-12-14 after calling the first design "boring":

- **The background** (user, 2026-12-14), the same on web and Android:
  - the user's photo of a waving Spanish flag with the coat of arms (`public/bg-flag.avif`, 1600 × 933, 48 KB), covering the page and cropped around the coat of arms on phones (`12% center`);
  - EU blue (`#003399`) on the right, fading into the flag towards the left (transparent at 25 % of the width, full blue from 85 %; user, 2026-12-14);
  - part of a big ring of EU stars, over the blue (`public/bg-stars.svg`): its radius is `min(65vh, 90vw)` (big: user, 2026-12-14), and its centre sits 0.4 radius beyond the right edge at 40 % of the height, so at least four stars of the left arc show in the blue near the right edge (user, 2026-12-14: "stars more to the right, at least 4", then "bigger");
  - a dark filter on top (`#070a12` at 86 %).
  - It is a fixed layer (`body::before`), so it stays still while the page scrolls.
- **One glass hero per screen.** On Train it is the exercise card, where the Spanish word is the boldest thing in the app. On Progress it is the "words known" number. Everything else is quiet: hairline-separated lists, not boxed cards.
- **Glow as meaning, not decoration.** Green glows for right and known, rose for wrong, gold for new or due. The hero's corner light takes the state colour (`--state`, set through `:has(.option.ok|.bad)`), and every coloured state also has words or a ✓ / ✕ glyph.
- **One orchestrated motion per screen:** the session runway rises once, staggered. Everything else moves only in answer to the learner.
- **Floating glass nav** at the bottom (thumb reach), with **one highlight that glides** to the chosen screen.

(Replaced on 2026-12-14: an indigo/cobalt "azulejo" look with Fraunces; before that, a warm-black/red draft.)

## Tokens (CSS variables in `:root`)

| Token                                   | Value                                                  | Use                                                  |
| --------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------- |
| `--bg`                                  | `#070a12`                                              | page                                                 |
| `--surface` / `--surface-strong`        | `rgb(255 255 255 / .04)` / `.07`                       | glass hero, controls / hover, chosen pill            |
| `--border` / `--border-strong`          | `rgb(255 255 255 / .08)` / `.16`                       | hairlines / chosen, focus                            |
| `--text` / `--muted` / `--faint`        | `#eef0f6` / `#8a93a8` / `#343b4f`                      | copy / secondary / empty runway marks, bar track     |
| `--rojo` / `--gualda`                   | `#ff4d5e` / `#ffc93c`                                  | the flag brightened for dark; corner lights, accents |
| `--accent`                              | `--rojo` → `--gualda` gradient                         | primary buttons, nav highlight                       |
| `--good` / `--warn` / `--bad`           | `#34d399` / `#fbbf24` / `#fb7185`                      | right, known / learning / wrong                      |
| `--state`                               | `--gualda` by default; `--good` / `--bad` on an answer | the hero's glow and corner light                     |
| `--font-display` / `--font-body`        | Bricolage Grotesque Variable / Onest Variable          | Spanish (`[lang=es]`), numbers / UI and Russian      |
| `--radius` / `--radius-hero` / `--ease` | `14px` / `28px` / `cubic-bezier(.16,1,.3,1)`           | controls / hero, sheet / all motion                  |

Both fonts are self-hosted through `@fontsource-variable`, so the APK works offline. Bricolage (lv_banking's display face) has no Cyrillic, so all Russian text uses Onest. Spanish words are Bricolage 700 at `font-stretch: 85%`, `clamp(2.6rem, 13vw, 4.2rem)`, with a soft glow in `--state`. Focus: a 2 px `--gualda` outline, offset 2 px.

## Layout and screens

- **Top bar**: the instance's icon + title ("Español en marcha" or "Krok po kroku", R18; Bricolage 800, condensed), centred; not sticky. It is big, `clamp(1.6rem, 6.5vw, 2.2rem)`, with the icon at 1.4 em (user, 2026-12-14: "title bigger").
- **Nav** (`Nav.tsx`, every width): a floating glass pill at the bottom with Учить · Прогресс · Материалы · Настройки (Материалы only for admins, R19: a learner sees three tabs). In the Android app a sideways swipe anywhere moves to the next or previous tab (`swipe.ts`: at least 60 px, twice as wide as tall, within 0.7 s; REQUIREMENTS § Deviations). The highlight (`.nav-glide`, the accent gradient with a warm glow) glides to the chosen link: 0.32 s, `--ease`; `Nav.tsx` measures the link into `--glide-x` / `--glide-w`, again whenever a tab changes size or the tabs change in number (`ResizeObserver`: the admin tab arrives with `/me` and the web font loads late). The nav sits outside the top bar, so its `backdrop-filter` traps nothing. It is a grid of equal columns, `min(23rem, 100vw − 1rem)` wide, so it never leaves the screen; labels (`.tab-label`) are `min(0.75rem, 3.3vw)` and end in "…" only as a last resort.
- **Train**: topic chip (opens the topic picker sheet), mode pills (the chosen one has a gualda underline), the **session runway**, then one exercise card, max width 560 px. Above the first exercise a muted line says what the lesson is: «Новый материал» or «Повторение…» (every 6th lesson, 2026-12-23). Empty state: a short message.
- **Session runway** (`screens/Runway.tsx`): one thin tick per exercise, spread across the width with a `n/total` count on the right. Right is green, wrong rose, a learn card seen gold, and each glows. The current exercise is a tall glowing white line, upcoming ones are dim. The ticks rise once when the session loads (22 ms stagger).
- **Summary**: "¡Muy bien!" ("Świetnie!" in the Polish app), the right-answer count huge in green with a glow, and "/total" small and muted.
- **Progress**: the hero is the number of words known, huge (`clamp(5rem, 28vw, 7.5rem)`), green with a glow, counting up once (`useCountUp`). Under it: "выучено из N", and "N к повторению сегодня" in gualda. Then, when words are in progress, a line that says how many and how a word becomes known: right answers on four different days, today and then after 1, 2 and 4 more days, so about a week, in both directions; repeats on the same day don't speed it up. Added after the user saw "0 выучено" after a lot of practice (2026-12-14). Then two facts (answers today, accuracy) as big numbers with labels. Then the topics as a hairline list, each with a thin bar (known green with a glow, learning amber) and a legend that colours known and learning to match.
- **Admin**: sections separated by hairlines, in this order (user, 2026-12-16: the word list is long, so it comes last): Topics (list with ↑ ↓, rename, delete), Администраторы, Import (topic select, one textarea for words + grammar + verbs, Validate → preview with the count per section → Save), Промпт для ИИ (one editable textarea, Save, Copy prompt, Copy schema, Copy prompt + schema), Words: one «Тема» select (incl. "Без темы") shows that topic's words and is where the add form (`.add-word`: Слово, Перевод, Заметка, Часть речи, «Добавить слово») puts a new word, which the list shows at once; rows show the type as a muted tag and have Изменить / Удалить; edit opens the same fields plus Тема.
- **Sign-in** (`screens/SignIn.tsx`, R17): the only screen when the device has no session (no nav). A centred glass hero (`.sign-in`, the done card's twin with a gualda corner light): "¡Bienvenido!" ("Witaj!"), one line on what is personal and what is shared, then Google's own button (web, dark pill, Russian; its container has `color-scheme: light` so the iframe has no white box, 2026-12-15) or "Войти через Google" (Android, Enter starts it). Local builds show an email form instead.
- **Settings**: the account first (`.account`: "Вы вошли как …" and a ghost "Выйти"), then app version; on the web: "Веб-версия всегда последняя. Есть приложение для Android:" and the accent button "Скачать приложение для Android (APK)", a link to this app's newest APK (user, 2026-12-15); Android only: a status line (`.update`: gualda glow "Есть новая версия: 1.N.", green "У вас последняя версия.", muted while checking or when the check fails), then an Upgrade button that downloads the newest APK, with a one-line hint on installing it (R12). Upgrade is the accent button when a newer version exists, a ghost button otherwise.

- **Big text and display size** (user, 2026-12-15: a parent's Android phone with the text scale turned up). The WebView follows the phone's font size (all sizes here are `rem`, so everything grows) and display size (a narrower screen in CSS px). Checked at 320 px with text at 200 % and at 360 px with 130–200 %. Rules: the nav stays within the screen (above). Large display text (`.word`, `.brand`, `.sign-in h1`, `.hero-number`, `.word.ru`) wraps its `clamp()` in `min(…, Nvw)`, so the phone's scale cannot push a word past the screen. A growing button in a row (`.row > .btn.grow`) never shrinks below its text: it takes a line of its own, and its key badge wraps inside it. `.facts` wraps. The mode pills already scroll sideways. On Android the key badges and hints are hidden (`[data-native]`).

- **Администраторы panel** (`admin/AdminsPanel.tsx`, after Topics on Materials, R19): a twin of the Topics panel. The owner's row says «владелец» and has no button; each other admin has a ghost danger «Убрать»; an email field and «Добавить» below.

- **Offline (R20, Android only, `offline/OfflineViews.tsx`):** under the title a quiet `.offline-badge`: a bordered «Офлайн» pill while the server is out of reach, and «N ответов ждут отправки» while answers wait. Settings ends with «Данные на устройстве»: when the copy was updated, the unsent answers (or «Все ответы отправлены») and a ghost «Обновить сейчас». Materials offline: «Нужно подключение к интернету: материалы меняются на сервере.» Nothing of this on the web.

## Components (twins: copy these)

- `.btn`: the accent gradient with a warm glow and dark text. Variants: `.btn.ghost` (glass, hairline), `.btn.small`, `.btn.danger`, `.btn.wide`. Disabled is plain and dim (no gradient).
- `.pill`: mode and kind tabs; `aria-pressed=true` is glass with a gualda underline.
- `.field`: label + glass input, select or textarea.
- `.panel`: a quiet section with a hairline above, not a box.
- `.card` / `.hero`: the glass hero with a corner light in `--state`; one per screen.
- `.option`: answer button. `.ok` is green with a glow and ✓, `.bad` rose with a glow and ✕.
- `.flip` (learn card; its faces are solid, see Motion), `.match-grid` with `.tile` (`.picked` gualda with a glow, `.done`, `.bad`).
- `.verb-table` (`exercises/VerbTable.tsx`, user 2026-12-16): rows of person (muted) and `.verb-slot` (a `.tile`-shaped button, dashed while `.empty`; tap to empty it again), then the `.tiles` grid of `.tile.es` with key badges. After «Проверить» a row is `.ok` (the `.option.ok` green glow) or `.bad` (rose, struck through, the right form beside it in green), each with its own 🔊 (no key) and one 🔊 with S for the whole table; all right moves on after 0.8 s, else «Дальше».
- `.runway` / `.mark` (`.ok`, `.bad`, `.seen`, `.now`).
- `.toast`: a glass pill; `.bad` has a rose border and glow.
- `.sheet`: the topic picker, glass.
- `.bar`, `.legend`, `.facts`, `.topic-stats`.
- `kbd.key`: key badges (R15).
- `.speak` (`exercises/Speak.tsx`): the 🔊 pronunciation button (R16), a round glass pill with its S badge; gualda glow on hover. Beside the word in `.word-row`, or above the feedback after an answer.

## Keyboard (R15)

Learning runs on the keyboard alone, without choosing anything by mouse (user, 2026-12-14: "keys only, no choices"; typed answers are not part of it).

- **Answers:** 1–4 pick an answer. Enter goes on at once after any answer; a right one also moves on by itself after 0.8 s.
- **Learn cards:** Space flips, Enter means "Запомнил".
- **Pronunciation:** S says the Spanish when the 🔊 button is on screen (R16).
- **Verb table:** 1–8 put a tile into the next empty row, Backspace takes the last one back, Enter checks (when every row is filled) and then goes on.
- **Match:** 1–5 pick on the left, then 1–5 pick its pair on the right. The badges sit on the column that takes the next key, Esc drops a pick, and Enter goes on when the round is done.
- **Summary:** Enter starts another session.
- **Modes and topics:** [ and ] switch the mode. T opens the topic picker, where digits toggle topics (only when there are at most 9 topics; a longer list shows no numbers, user 2026-12-15), A selects all or none, Enter confirms and Esc closes. The sheet takes focus when it opens, and nothing behind it reacts to keys.
- **Screens:** ← and → move between screens, in the nav's order.
- **Hints:** `kbd.key` badges sit on the answers, tiles, buttons, the topic chip (T) and the picker. A legend under the exercise (`.keys-legend`) lists every key.
  - Hints show **everywhere on the web** and are hidden only in the Android app (`html[data-native]`, set in `main.tsx`).
- **Code:** `keys.ts` (`useKeys`, `digitOf`, `isGo`).
  - Keys go by physical position (`code`), so they work in the Russian layout too.
  - Nothing fires while typing in a field or with Ctrl, Alt or Cmd.
  - Enter and Space act only when no control has focus, so a focused button keeps its own Enter.
- **Tab:** every control is reachable with Tab and shows the gualda focus ring.

## Motion

- **Screens and cards:** a screen or card enters by rising 12 px and fading in, 0.28 s.
- **Session runway:** the ticks rise once per session, staggered.
- **Learn card:** flips with a 3D `rotateY`, 0.5 s. Its faces are solid (`#0e1220`, no `backdrop-filter`), because a backdrop filter breaks `backface-visibility` in Chromium.
- **Answers:** a right answer glows green with a small pop (scale 1.03); a wrong one glows rose with a 0.3 s shake, and the right option is shown. The hero's corner light and border change to the state colour.
- **Match:** a picked tile glows gold and grows a little, a matched pair fades out, and a wrong pair shakes.
- **Nav:** the highlight glides to the chosen screen.
- **Progress:** the known count counts up once (0.7 s, ease-out).
- **Toast:** slides in from the bottom.
- **Reduced motion:** `prefers-reduced-motion: reduce` turns all of it off, including the count-up.

## Icon (R10)

`apps/web/public/icon.svg` (user, 2026-12-14):

- **What it shows:** the Spanish flag as a disc (red–gold–red, 1:2:1) inside the ring of 12 gold EU stars, with a red **Ñ** in the centre (the one letter only Spanish has). The Ñ is drawn as shapes, not text, so it looks the same everywhere.
- **Big stars:** each star's outer radius is 34 of 512 on a ring of radius 184, so the stars read at launcher size (user, 2026-12-14: "stars should be bigger").
- **No background, filling the whole square:** no blue tile, no rounded corners, no margin; the stars reach the edges (user, 2026-12-14, "no blue background, only stars", "fill all size").
- **Uses:** the favicon and the top bar mark. `<meta name="theme-color">` is `#070a12`.

Android sources in `apps/web/assets/`:

- `icon-only.png`: the icon full-size on `#070a12`.
- `icon-foreground.png`: the icon at 66 % with no background, inside the adaptive safe zone.
- `icon-background.png`: `#070a12`. An Android launcher needs a solid background layer, so it is the app's near-black, not blue.
- `splash.png` / `splash-dark.png`: the icon on `#070a12`.

They were rendered from the same drawing with Playwright, and the launcher files come from `npx capacitor-assets generate --android --iconBackgroundColor '#070a12' --splashBackgroundColor '#070a12'` (plus the dark variants). At 16 px the Ñ blurs, but the flag disc in its ring of stars still reads on light and dark tabs.

### The Polish app (R18, ADR 0003; user, 2026-12-15: "Krok po kroku, polish flag + eu as in spanish version")

- **Same design.** `:root[data-instance='polish']` changes only `--rojo` (a cooler red, `#ff4766`) and `--flag`, the background's flag layer: `public/pl/bg-flag.avif`, the waving Polish flag with the white eagle on its red shield (user, 2026-12-15: "the style still the same, just the Polish flag"), under the same dark filter, EU blue and star ring. The user's reference was a watermarked 123RF stock photo, which is not used (no licence; a licensed clean copy could replace this file). The coat of arms is the official one, public domain: Wikimedia Commons "Herb Polski.svg" (design by Zygmunt Kamiński), with a thin white rim as on the reference. Claude computed the satin folds per pixel (a few long diagonal waves for displacement and light) and saved it as AVIF like the Spanish flag. The coat of arms sits left of centre, as the Spanish one does, so phones keep it in view.
- **Icon** `public/pl/icon.svg`: the Spanish icon's twin (the same 12 big stars, scale 1.165, no background) with the Polish flag as the disc and **Ł** in EU blue `#003399` with a white outline, so it reads on both halves (a two-colour Ł split at the middle read like a cross, 2026-12-15).
- **Android icons** in `android/app/src/polish/res` (they override `src/main` in the `polish` flavor): sources rendered from the icon at the Spanish proportions (full 1024 on `#070a12`; foreground 731/1024, transparent; splash 512/2732 on `#070a12`), then `npx capacitor-assets generate --android` into a scratch copy of the project; only the files that differ are kept.
- Learned-language text carries `lang="pl"` and uses the display font, as Spanish does.
