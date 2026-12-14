# Design — current state

> Index: [docs/CLAUDE.md](CLAUDE.md) · requirements: [REQUIREMENTS.md](REQUIREMENTS.md) (R5–R10, R12) · code: `apps/web/src/styles.css`

The as-built design system. Change it here in the same commit as the CSS.

## Direction

Dark only (R9), warm and calm: a night-time study desk lit by the Spanish flag. One clear task per screen, big touch targets (≥ 48 px), thumb-reachable actions at the bottom on phones. Red and yellow are accents, never large fields.

## Tokens (CSS variables in `:root`)

| Token                       | Value                      | Use                                  |
| --------------------------- | -------------------------- | ------------------------------------ |
| `--bg`                      | `#14110f`                  | page                                 |
| `--surface` / `--surface-2` | `#1f1a17` / `#2a231f`      | cards, inputs / raised, hover        |
| `--line`                    | `#3a312b`                  | borders                              |
| `--text` / `--muted`        | `#f4ece4` / `#a89a8c`      | text / secondary                     |
| `--red` / `--yellow`        | `#e63946` / `#f1bf00`      | Spanish accents: brand, focus, today |
| `--ok` / `--bad`            | `#3ecf8e` / `#ff5a5f`      | right / wrong feedback               |
| `--radius` / `--radius-lg`  | `12px` / `20px`            | controls / cards                     |
| `--font`                    | system UI stack            | everything; headings 800, tight      |
| `--ease`                    | `cubic-bezier(.2,.8,.2,1)` | all transitions                      |

Focus: 2 px `--yellow` outline, offset 2 px. Spanish words are set in `--text` bold; Russian in regular weight.

## Layout and screens

- **Top bar**: flag mark + "lv español", topic chip (opens the topic picker sheet). **Bottom nav** (phone) / top tabs (≥ 720 px): Train · Stats · Admin · Settings.
- **Train**: mode pills (Mixed, Learn, Test, Match, Grammar, Verbs), progress bar of the session, one exercise card centred, max width 560 px. Empty/caught-up state with a short message.
- **Stats**: a row of totals, then one card per topic with a stacked bar (new / learning / known) and due + struggling counts.
- **Admin**: sections Topics (list with ↑ ↓, rename, delete), Import (topic select, kind tabs, textarea, Validate → preview table → Save), Prompts (kind tabs, editable textarea, Save, Copy prompt, Copy schema, Copy prompt + schema), Add word.
- **Settings**: app version; Android only: Upgrade button (R12).

## Components (twins: copy these)

- `.btn` (primary: red fill; `.btn.ghost`: outline; `.btn.small`), `.pill` (mode and kind tabs; `.pill.active` yellow underline), `.card`, `.option` (answer button: `.ok` / `.bad` states), `.flip` (learn card), `.match-grid` with `.tile` (`.picked`, `.done`, `.bad`), `.toast` (copy confirmation, errors), `.sheet` (topic picker), `.bar` (progress / stats).

## Motion

- Card enter: slide up 12 px + fade, 220 ms. Learn card flip: 3D `rotateY` 450 ms.
- Right answer: option turns `--ok`, small pop (scale 1.04); wrong: `--bad` + 300 ms shake, and the right option is shown.
- Match: tile pop on pick, pair fades out when done, shake on a wrong pair.
- Toast slides in from the bottom.
- `prefers-reduced-motion: reduce` turns all of it off (instant state changes).

## Icon (R10)

`apps/web/public/flag.svg`: the Spanish flag (red–yellow–red, 1:2:1) in a rounded square; the favicon and the source of the Android launcher icons (`npx capacitor-assets generate`).
