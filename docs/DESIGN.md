# Design — current state

> Index: [docs/CLAUDE.md](CLAUDE.md) · requirements: [REQUIREMENTS.md](REQUIREMENTS.md) (R5–R10, R12) · code: `apps/web/src/styles.css`

The as-built design system. Change it here in the same commit as the CSS.

## Direction

Dark only (R9): a Spanish textbook at night. Deep indigo ink, cobalt azulejo tiles, saffron for actions; flag red only in the logo mark. One clear task per screen, big touch targets (≥ 48 px), bottom nav on phones. The one bold element is the Spanish word, set large in Fraunces (bundled, no CDN) on a card with a thin azulejo band along the top; everything else stays quiet. (Revised 2026-12-14 from a warm-black/red draft, which read as a generic dark theme.)

## Tokens (CSS variables in `:root`)

| Token                       | Value                      | Use                                          |
| --------------------------- | -------------------------- | -------------------------------------------- |
| `--bg`                      | `#141a2e`                  | page, top bar                                |
| `--surface` / `--surface-2` | `#1c2340` / `#252e52`      | cards, panels, inputs / options, tiles       |
| `--line`                    | `#34406b`                  | borders                                      |
| `--text` / `--muted`        | `#f3efe6` / `#9aa3c4`      | text / secondary                             |
| `--cobalt`                  | `#3d6fe0`                  | azulejo band, active pill, option hover      |
| `--saffron`                 | `#f2b632`                  | primary buttons, active tab, focus, progress |
| `--red`                     | `#c60b1e`                  | flag only                                    |
| `--ok` / `--bad`            | `#46c39a` / `#ff6b6b`      | right / wrong feedback                       |
| `--radius` / `--radius-lg`  | `10px` / `22px`            | controls / exercise cards                    |
| `--serif` / `--sans`        | Fraunces Variable / system | Spanish words, headings / UI                 |
| `--ease`                    | `cubic-bezier(.2,.8,.2,1)` | all transitions                              |

Focus: 2 px `--saffron` outline, offset 2 px. Spanish words: Fraunces 600; Russian: sans 500. UI text is Russian.

## Layout and screens

- **Top bar**: flag mark + "Español en marcha". **Bottom nav** (phone, < 720 px) / tabs in the top bar (wider): Учить · Прогресс · Материалы · Настройки. The top bar has no `backdrop-filter` (it would trap the fixed nav).
- **Train**: topic chip (opens the topic picker sheet), mode pills (Mixed, Learn, Test, Match, Grammar, Verbs), progress bar of the session, one exercise card centred, max width 560 px. Empty/caught-up state with a short message.
- **Stats**: a row of totals, then one card per topic with a stacked bar (new / learning / known) and due + struggling counts.
- **Admin**: sections Topics (list with ↑ ↓, rename, delete), Import (topic select, kind tabs, textarea, Validate → preview table → Save), Prompts (kind tabs, editable textarea, Save, Copy prompt, Copy schema, Copy prompt + schema), Add word, Words (topic select incl. "Без темы", rows with Изменить / Удалить; edit opens the same fields as Add word).
- **Settings**: app version; Android only: Upgrade button that downloads the newest APK, with a one-line hint on installing it (R12).

## Components (twins: copy these)

- `.btn` (primary: saffron fill; `.btn.ghost`: outline; `.btn.small`, `.btn.danger`, `.btn.wide`), `.pill` (mode and kind tabs; `aria-pressed=true` cobalt), `.field` (label + input/select/textarea), `.panel`, `.card`, `.option` (answer button: `.ok` / `.bad` states), `.flip` (learn card), `.match-grid` with `.tile` (`.picked`, `.done`, `.bad`), `.toast` (copy confirmation, errors), `.sheet` (topic picker), `.bar` (progress / stats).

## Motion

- Card enter: slide up 12 px + fade, 220 ms. Learn card flip: 3D `rotateY` 450 ms.
- Right answer: option turns `--ok`, small pop (scale 1.04); wrong: `--bad` + 300 ms shake, and the right option is shown.
- Match: tile pop on pick, pair fades out when done, shake on a wrong pair.
- Toast slides in from the bottom.
- `prefers-reduced-motion: reduce` turns all of it off (instant state changes).

## Icon (R10)

`apps/web/public/flag.svg`: the Spanish flag (red–yellow–red, 1:2:1) in a rounded square; the favicon and the source of the Android launcher icons (`npx capacitor-assets generate`).
