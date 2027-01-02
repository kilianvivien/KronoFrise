# KronoFrise — Design Specification

**Audience: the implementing agent.** This document removes taste decisions. Every color, size, and state is prescribed. If a value is not defined here, derive it from the tokens below — never invent a new hex, shadow, or font. When in doubt, choose the quieter option.

**Direction in one sentence:** a quiet, warm, macOS-native chrome around a colorful document — the frise is the only star; the app around it behaves like a stock Mac utility with a *terre cuite* accent.

---

## 1. Hard rules (read first)

1. **No Tailwind, no component library (no MUI/shadcn/Radix themes).** Plain CSS Modules + the CSS custom properties in §2. Headless behavior libraries are allowed only if listed in PLAN.md.
2. **Every color in the app comes from a token in §2 or the item palette in §6.** `grep`-able rule: no hex literal outside `tokens.css` and `palette.ts`.
3. **All user-facing strings come from `src/ui/strings.ts`** (French, vouvoiement, sentence case). No literal French in components.
4. **1px borders only**, always `var(--hairline)`. No 2px borders except selection outlines (§7).
5. **No gradients, no colored shadows, no glassmorphism in the chrome.** Translucency is reserved: it is allowed only later in the Tauri build via native vibrancy — the web app uses solid token backgrounds.
6. **Respect `prefers-reduced-motion: reduce`**: all animations become instant (0ms), camera moves jump.
7. Interactive elements: visible keyboard focus (§7 focus ring), `cursor` per §8, minimum hit area 24×24px even if the visual is smaller.
8. Chrome offers Terre cuite (the original warm palette, following the OS), Clair, Sombre, and Système (neutral palette following the OS). The user choice is stored locally outside the document. Explicit light/dark choices override the OS. This user-requested polish pass supersedes the original OS-only rule. **The canvas background always comes from the frise's theme, not from the chrome scheme** — a light "paper" document stays light in dark mode, like a white PDF in Preview.

---

## 2. Design tokens (`src/ui/tokens.css`)

The light warm palette, as an extract. `src/ui/tokens.css` is the source and also
holds the dark scheme, the neutral chrome and the document themes.

```css
  --tooltip-bg: #2C2925;
  /* ---- chrome, light ---- */
  --chrome-bg:        #EFEBE4;   /* toolbar, sidebar, inspector, minimap */
  --chrome-bg-inset:  #E3DDD3;   /* wells, active-tab background, canvas gutter */
  --field-bg:         #FCFBF8;   /* inputs, dropdowns */
  --hairline:         #D9D3C8;   /* all 1px borders and separators */
  --text-primary:     #2C2925;
  --text-secondary:   #575249;   /* labels, ruler text, secondary buttons */
  --text-tertiary:    #6E675D;   /* placeholders, dates, shortcuts : 4,5:1 */

  /* ---- accent: terre cuite ---- */
  --accent:           #B24E33;
  --accent-hover:     #9E4229;
  --accent-pressed:   #8A3922;
  --accent-tint:      rgba(178, 78, 51, 0.10);  /* selection fills, active nav item */
  --focus-ring:       rgba(178, 78, 51, 0.40);  /* 3px outer ring */
  --on-accent:        #FFFFFF;

  --danger:           #C13A2E;
  --danger-tint:      rgba(193, 58, 46, 0.10);

  /* ---- canvas (default theme "Manuel scolaire") ---- */
  --paper:            #FBFAF7;
  --paper-line:       #E9E5DC;   /* lane separators, guides at rest */
  /* Encres du papier : elles appartiennent au document, jamais au chrome.
     Aucun mode sombre ne les redéfinit (règle §1.8). */
  --ink:              #2C2925;
  --ink-muted:        #6F6A61;
  --ink-faint:        #A09A8F;

  /* ---- elevation ---- */
  --shadow-panel:     0 1px 2px rgba(44, 41, 37, 0.10);
  --shadow-popover:   0 2px 6px rgba(44, 41, 37, 0.08), 0 12px 32px rgba(44, 41, 37, 0.16);
  --shadow-sheet:     0 1px 2px rgba(44, 41, 37, 0.06), 0 4px 16px rgba(44, 41, 37, 0.06); /* la feuille posée sur le chrome */
  --shadow-modal:     0 4px 12px rgba(44, 41, 37, 0.10), 0 24px 64px rgba(44, 41, 37, 0.24);
  --shadow-drag:      0 6px 20px rgba(44, 41, 37, 0.18); /* item while dragging */
  --modal-backdrop:   rgba(44, 41, 37, 0.32);

  /* ---- geometry ---- */
  --radius-control:   7px;    /* buttons, inputs, chips */
  --radius-card:      10px;    /* event cards, popovers, list rows */
  --radius-panel:     14px;   /* modals, start-screen tiles */
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px;
  --space-4: 16px; --space-5: 24px; --space-6: 32px;

  /* ---- type ---- */
  --font-ui: -apple-system, BlinkMacSystemFont, "SF Pro Text",
             "Segoe UI", system-ui, sans-serif;
  --fs-caption: 12px;   /* ruler labels, badges, shortcuts hints */
  --fs-ui:      13px;   /* default: buttons, inputs, event labels, menus */
  --fs-title:   15px;   /* panel headers, document title */
  --fs-display: 24px;   /* frise title on canvas (default theme) */

  /* ---- contrôles ---- */
  --control-height: 30px;
  --label-width: 86px;      /* colonne des libellés de l'inspecteur */
```

Type usage: UI text is `--fs-ui`/regular; panel headers `--fs-title`/600; never bold below 11px; line-height 1.4 in panels, 1.2 on canvas labels. Numbers that align in columns (dates in the sidebar) use `font-variant-numeric: tabular-nums`.

---

## 3. Layout metrics

```
┌───────────────────────────────────────────────────────────────┐
│ Toolbar                                              h: 52px  │
│            ╭────────────────────────────────╮                 │
│ Sidebar    │ The sheet (canvas)             │  Inspector      │
│ w: 264px   │ bg: theme paper                │  w: 280px       │
│ 200–360px  │                                │                 │
│            ╰────────────────────────────────╯                 │
│            [ minimap 34px ]        − 100 % +                  │
├───────────────────────────────────────────────────────────────┤
│ Status · hint                          app controls  h: 38px  │
└───────────────────────────────────────────────────────────────┘
```

- **The chrome is one surface, the frise is a sheet laid on it** (December 2026 redesign). Toolbar, panels and minimap share `--chrome-bg` with no borders between them; only the sheet has an edge (1px `--hairline` ring, radius `--radius-card`, `--shadow-sheet`). The footer keeps the single hairline.
- **Nothing floats over the frise at rest.** Zoom sits next to the minimap; the detail card of Présentation and of a shared frise opens at the top right, because a frise stacks upwards from its axis.
- Sidebar toggles with ⌘1, inspector with ⌘2; the canvas reflows with a 140ms width transition.
- Toolbar contents, left → right: sidebar toggle · document title (editable on click, `--fs-title`/600) · undo/redo · duplicate/delete · tool group (navigate | événement | période) · Wikidata · *flexible space* · mode switch (Édition | Présentation | Fiche élève | Quiz) · library · open · save · share · **export** · inspector toggle. Commands are icons (decided by Kilian 2026-08-31); from 1280px the four modes and the export also show their name, because they answer "where am I" and "how do I get it out". Export is the only filled button of the bar. An open panel is the normal state: its toggle is `--text-primary`, never accent. The toolbar always stays on one row. When the full command row no longer fits, modes and file commands move into an overflow menu; below 600px the editing commands join them.
- Zoom controls (−, percentage / fit button, +) share the minimap's row. The minimap shows its frame only when the view is partial.
- App controls stay in the footer: appearance, palette (⌘K), tutorial, downloadable agent skill, GitHub. The inspector toggle always occupies a separate column at the top right. On iPad, enlarge touch targets, support two-finger zoom and Pencil editing, and use mutually exclusive overlay panels at widths up to 1100px.
- **Every icon button carries an `aria-label` and a tooltip** naming the command and its shortcut ("Annuler · ⌘Z"). Tooltip = the dark chip of §5 (`--tooltip-bg`, `--on-accent`, `--fs-caption`, radius 5px, padding 3px 8px), 8px below the button, 350ms delay, right-aligned for the last button of the bar. Icons: our own set (`src/ui/icons.tsx`, no icon package): 18px, 1.75px stroke, `currentColor`, with one tinted area and at most one part that moves on hover.
- Separators in the toolbar: 1px hairline, 16px tall, `--space-3` horizontal margin.

### Component recipes

**Buttons** (height `--control-height` = 30px, padding 0 14px, radius `--radius-control`, `--fs-ui`/500):
| State | Primary (accent) | Secondary |
|---|---|---|
| rest | bg `--accent`, text `--on-accent` | bg `--field-bg`, 1px `--hairline`, text `--text-primary` |
| hover | bg `--accent-hover` | bg `--chrome-bg-inset` |
| pressed | bg `--accent-pressed` | bg `--chrome-bg-inset`, transform none (no scale effects) |
| disabled | opacity 0.4, no pointer events | same |
| focus-visible | 3px `--focus-ring` outside ring | same |

**Icon buttons**: 30×30px, radius `--radius-control`, icon 16px stroke 1.5px `--text-secondary`; hover bg `--chrome-hover`; pressed bg `--chrome-bg-inset`.

**Segmented control** (mode switch): container bg `--chrome-bg-inset`, radius `--radius-control`, inner padding 2px; selected segment bg `--field-bg`, shadow `--shadow-panel`, glyph and text `--accent`; unselected `--text-secondary`. Height 34px in the toolbar.

**Inputs**: height 30px, bg `--field-bg`, 1px `--hairline`, radius `--radius-control`, padding 0 8px; focus: border-color `--accent` + 3px `--focus-ring`. Date fields get a stepper (▲▼, 16px wide) and accept `-52`, `v. 800`, `1515`.

**Inspector rows**: 30px min height, grid `--label-width` (86px) `1fr`, label left-aligned `--text-secondary` `--fs-caption`, row gap `--space-2`.

**Panel conventions** (refinement pass, 31 août 2026 — the inspector now follows the row spec above):
- Section headers are `--fs-ui`/600 sentence case in `--text-primary`; a legend inside a section is `--fs-caption` `--text-secondary`. No uppercase in the chrome: it is reserved for lane names on the paper.
- The outline is one 28px line per item: marker, label, year (`tabular-nums`; the full date is its tooltip). Reorder arrows appear on hover or focus, always on touch.
- One checkbox everywhere, drawn from the tokens (16px, radius 5px), in both schemes.
- One dialog everywhere (`Modal`): radius `--radius-panel`, `--shadow-modal`, neutral `--modal-backdrop`, never a tinted one.
- Exclusive choices with few options are **segmented icon controls** (container `--chrome-bg-inset`, selected segment `--field-bg` + `--shadow-panel` + `--accent` glyph): period shape (bar/bracket/arrow), page size, orientation, PNG resolution.
- The document theme is chosen from **preview cards** (real paper, ruler and bar of that theme), never a dropdown. Export formats are cards with an icon and a name.
- Boolean options sit in the control column of their row; their labels stay short enough to fit one line ("Approximative", "Début flou").
- Empty states are an invitation, not an error. The empty sheet shows a miniature frise, one line, and the three ways to start as real buttons (événement, période, modèle); once a tool is armed, the text says what the next click does.
- Confirmations disappear on their own after 5s with a `check` glyph; errors carry a `--danger` glyph and stay until dismissed.

**Popovers/menus**: bg `--field-bg`, 1px `--hairline`, radius `--radius-card`, shadow `--shadow-popover`, item height 34px, active item on `--accent-tint` with an `--accent` icon.

---

## 4. Canvas anatomy (default theme "Manuel scolaire")

```
 lane «Politique»  ──────────────────────────────────────────── ← lane label: caption, tertiary,
 │  ┌───────────────┐         ● Sacre de Napoléon                 top-left of band
 │  │  Consulat     │         │ 1804                            ← event: dot + connector + label
 │  └───────────────┘         │
═╪════╪════╪════╪════╪════╪═══╪══╪════╪════╪════╪═══════════════ ← the axis (ruler)
 1795      1800           1805    1810
```

**The axis (signature element №1 — this must be gorgeous):**
- Baseline: 1.5px solid `--text-primary` at full canvas width.
- Major ticks: 10px tall, 1px, `--text-primary`; labels `--fs-caption`, `--text-secondary`, tabular-nums, centered under the tick, 6px below.
- Minor ticks: 5px tall, 1px, `--text-tertiary`. Never more than 10 minor ticks between majors.
- Tick density adapts to zoom (millennium → century → decade → year → month). Label formats per zoom level: `‑3000` → "3000 av. J.-C."; century level → "XVIIᵉ siècle" (small caps not required; regular caps fine); year level → "1804"; month level → "janv. 1804". Labels must never overlap: if a label would collide, drop every second label (then every third, etc.) — never rotate text.
- Era boundary: at year 1, no special mark; negative labels always carry "av. J.-C.".

**Coupure (segment break, signature element №2):**
- Between two axis segments: a 14px horizontal gap in the baseline and in every lane band.
- In the gap: two parallel lines slanted 20° from vertical, 1.5px `--text-secondary`, 5px apart, extending 8px above and below the baseline — the classic break glyph ⫽.
- Above the gap, a grab handle appears on hover: 6px-wide vertical pill, `--text-tertiary`, cursor `col-resize`; dragging it redistributes horizontal space between the two segments. Double-click opens the segment popover (edit boundary date, remove break).
- Tick labels restart cleanly on each side of the gap.

**Events:**
- Anchor dot on the axis: 7px diameter, filled with the item's `base` color, 1.5px `--paper` outer ring so it separates from the baseline.
- Connector: 1px solid the item's `base` color at 50% opacity, vertical, from dot to label chip.
- Label chip: padding 3px 8px, radius 5px, bg `tint(base)`, 1px border `base`, text `ink(base)` `--fs-ui`/500, single line; the date on a second line `--fs-caption` `ink(base)` at 70% opacity (hidden when zoomed out past decade level).
- With an image: chip becomes a card — 40px rounded-square image (radius 5px, object-fit cover) left of the text, card padding 4px, radius `--radius-card`.
- Circa dates: label prefixed "v. " and the connector becomes 2-4 dashed.

**Periods:**
- Bar: 24px tall, radius 4px, bg `tint(base)`, 1px border `base`; label centered, `--fs-ui`/600, `ink(base)`, truncated with ellipsis; if the bar is narrower than the label + 16px, the label moves outside (right of the bar, `ink(base)`).
- Dates ("1804 – 1814") right-aligned inside the bar in `--fs-caption` when width allows (> label + 90px), otherwise omitted.
- Fuzzy edge: the last 24px of the bar fades to transparent (mask), border stops where the fade starts.
- Bracket shape: no fill; 1.5px `base` line along the top with 6px down-turns at both ends; label above, centered. Arrow shape: bar with a 10px triangular right end.
- Nested periods simply stack in rows (see layout engine in PLAN.md); no special nesting visual in v1.

**Rows:** each row is as tall as its tallest item (minimum 28px), so one illustrated card does not stretch the whole lane.

**Lanes:** full-width horizontal bands. Backgrounds alternate `--paper` / `paper-line` at 35% opacity. Lane name: top-left, `--fs-caption`/600, `--text-tertiary`, uppercase, letter-spacing 0.06em. Lane boundary: 1px `--paper-line`.

**Color derivation (deterministic — implement once in `palette.ts`):**
```
mix(a, b, t) = per-channel sRGB lerp: round(a + (b - a) * t)
tint(base) = mix(base, #FFFFFF, 0.85)   // chip/bar fills
ink(base)  = mix(base, #201B17, 0.45)   // text on tinted fills
```
These functions are also used by the exporters — never use CSS `color-mix`, the values must exist as computed hex.

---

## 5. States on canvas

| State | Treatment |
|---|---|
| Hover (item) | border widens to 1.5px, cursor `grab`; edge zones of periods (8px) show `ew-resize` |
| Selected | 2px `--accent` outline at 2px offset, radius follows the item; periods additionally get two edge handles: 8×16px pills, `--field-bg` bg, 1px `--accent` border |
| Multi-selected | same outline on each item, no handles |
| Dragging | item lifts: `--shadow-drag`, opacity 0.95, cursor `grabbing`; a live tooltip follows the pointer: dark chip (`#2C2925` bg, `#FFF` text, `--fs-caption`, radius 5px, padding 3px 8px) showing the current date, e.g. "14 juillet 1789" |
| Snap engaged | a vertical 1px dashed `--accent` guide line runs the full canvas height at the snap position; tooltip date becomes `--fs-caption`/600 |
| Inline editing | chip border becomes `--accent`, text replaced by a borderless input, all keyboard shortcuts suspended except Escape/Enter |
| Masked (fiche élève) | fill `--paper`, 1px dashed `--text-tertiary` border, text replaced by an empty ruled line (1px `--text-tertiary`, width = original text width, min 48px) |
| Marquee selection | 1px `--accent` border, `--accent-tint` fill rectangle |

---

## 6. Item palette (`palette.ts`)

Twelve colors, replacing micetf's fifty. Order is the picker order; a new item takes the color of the previously created item (sticky), first item defaults to `brique`.

| # | Name (FR) | base |
|---|---|---|
| 1 | Brique | `#B24E33` |
| 2 | Ocre | `#C4872E` |
| 3 | Blé | `#B5A048` |
| 4 | Olive | `#7C8143` |
| 5 | Forêt | `#4E7A55` |
| 6 | Canard | `#2F7E83` |
| 7 | Ardoise | `#4A6D8C` |
| 8 | Encre | `#535A8C` |
| 9 | Prune | `#7A4A6D` |
| 10 | Lie-de-vin | `#96404F` |
| 11 | Terre | `#8A6248` |
| 12 | Pierre | `#7B776E` |

Picker UI: 6×2 grid of 20px circles, 6px gap, selected = 2px `--accent` ring at 2px offset. Tooltip shows the French name.

**Great-periods preset** (fixed, not from the palette — these follow common French textbook conventions): Préhistoire `#8A6248`, Antiquité `#C4872E`, Moyen Âge `#4A6D8C`, Époque moderne `#4E7A55`, Époque contemporaine `#B24E33`.

---

## 7. Focus, selection, accessibility

- Focus ring everywhere: `outline: none; box-shadow: 0 0 0 3px var(--focus-ring)` on `:focus-visible` only.
- Canvas items are real SVG nodes with `tabindex`, `role="button"`, `aria-label` = "Événement : Sacre de Napoléon, 1804". Tab order = chronological order.
- Contrast: all `ink(base)`-on-`tint(base)` pairs pass 4.5:1 with the palette above — do not add palette entries without checking this.
- Text on canvas is real `<text>`/`<foreignObject>` (selectable, screen-readable), never outlined paths.

## 8. Cursors & motion

| Context | Cursor |
|---|---|
| Empty canvas | `crosshair` when a creation tool is armed (E/P), else `default` |
| Item hover / drag | `grab` / `grabbing` |
| Period edge, coupure handle | `ew-resize` / `col-resize` |
| Panning (Space held) | `grab`/`grabbing` |

Motion rules. Motion explains where something came from or went; it is never decoration, never loops, and never delays an action.

- **Tokens only** (`tokens.css`): 140ms for state changes (hover, focus, fades), 240ms `--ease-camera` for anything that travels, 600ms for a presentation step, 700ms for the onboarding scene. No other durations except stagger delays (≤ 150ms in total) and the empty-page drawing.
- **A command travels, a gesture does not.** Zoom buttons, « Tout afficher » and find glide the camera in 240ms around the centre of the view. Wheel, pinch, drag and minimap apply directly, and cancel any glide.
- **Arrivals**: surfaces fade in with an 8px rise and 1.5% of scale; dialogs also fade out (an inert copy, 140ms, the app underneath already responds). A created or restored item fades in on the canvas. Library tiles stagger by 30ms.
- **Exclusive choices**: the thumb of a segmented control slides to the new choice.
- **Press**: a button shrinks to 97% while held. No other scale change, none on hover.
- **Changing theme, look or representation**: the new sheet opens in a circle from the pointer, over an inert copy of the old one (a plain fade where masks cannot be animated). Not a native view transition, which makes the page deaf to the mouse while it runs.
- Layout reflow after a drop: 140ms. Panels collapse in 240ms.
- `--ease-spring` (one small overshoot) is for small things that answer a hand: icons, thumbs, notifications. Never for panels, the camera or the paper. No parallax. Exports never contain motion, except the film (§23).
- `prefers-reduced-motion`: everything lands on its final state at once.

## 9. Voice & microcopy (`strings.ts`)

French, vouvoiement, sentence case, verbs first on buttons. Buttons state exactly what they do: "Exporter en PDF", not "OK". Canonical strings:

- Empty canvas hint (centered, `--text-tertiary`, `--fs-ui`): *« Cliquez sur la frise pour ajouter un événement, ou faites glisser pour tracer une période. »*
- Empty start screen: *« Aucune frise pour l'instant. Créez votre première frise ou importez un fichier. »* + primary button *« Nouvelle frise »*.
- Destructive confirm (deleting ≥ 2 items): *« Supprimer 3 éléments ? »* / *« Supprimer »* (danger) / *« Annuler »*.
- Errors name the fix: *« Ce fichier n'est pas une frise KronoFrise (.krono). Vérifiez le fichier ou importez un export MiCetF. »*
- Never: exclamation marks, "Oups", apologies, emoji in chrome copy.

## 10. Document library

Updated by Kilian on 2026-08-31: **Mes frises is a centered native modal**, up to 960px wide, with the editor visible behind a dimmed backdrop. Keep its header visible while the document grid scrolls. Tiles retain their 3:2 previews, titles, modification dates, and duplicate/delete actions; the first tile creates a new document. Preserve imports, drag-and-drop, nested delete confirmation, Escape dismissal, and focus restoration.

Added 2026-10-12: below the grid, a **Modèles** section replaces the former row of example buttons. A row of level chips (Tous, CM1 … 3ᵉ; the pressed chip takes the accent tint) filters a second grid of the same 3:2 tiles, without duplicate/delete actions. A tile's caption gives its levels and its item and lane counts. Opening a template always creates a copy. See docs/spec-gaps.md §14.

## 11. Implementer checklist (before considering any UI task done)

- [ ] No hex literal outside `tokens.css` / `palette.ts`; no string literal outside `strings.ts`.
- [ ] Dark chrome checked (`prefers-color-scheme: dark`) — canvas paper unchanged.
- [ ] Keyboard: Tab reaches it, focus ring visible, Escape exits.
- [ ] Hover, pressed, disabled, and focus states all present per §3/§5 tables.
- [ ] `prefers-reduced-motion` verified.
- [ ] Zoom the canvas fully out and fully in: no overlapping ruler labels, no blurry text.
- [ ] Screenshot compared against this doc's specs before moving on.

## 13. Command palette and find (v2 §5.8)

*(§12 is reserved for the desktop chrome, PLAN-v2.md phase 2.4.)*

- A modal `<dialog>`, 560px wide, top edge at 12% of the viewport, `--field-bg`, `--radius-panel`, `--shadow-popover`, backdrop `--modal-backdrop`.
- One 44px search row (`search` icon, borderless input at `--fs-title`), a hairline, then a list of at most 360px that scrolls. No footer.
- Rows are 32px: icon, label, then the shortcut or the date right-aligned in `--fs-caption` / `--text-tertiary`. The active row uses the menu treatment of §3 (`--accent` / `--on-accent`). Section headers follow the panel header recipe.
- ⌘K lists actions, then items. ⌘F lists items only. An unavailable command is not listed. Choosing an item selects it and frames it with the presentation camera.
- Arrow keys move the active row, Enter runs it, Escape closes. Focus never leaves the input (`aria-activedescendant`).

## 14. Quiz mode (v2 §5.4)

- Full-screen like Présentation: the document's paper, no chrome, the same controls, docked under the tray instead of floating.
- **Slots** are the masked chips and bars of §5 ("Masked"). Nothing else marks them, except the slot under a dragged label, which gets the 2px `--accent` selection outline.
- **Tray**: above the bar, `--chrome-bg`, hairline on top, at most 30% of the height, scrolls. Labels are chips: 32px (44px on touch), `--field-bg`, 1px `--hairline`, `--radius-control`. The armed label takes the active icon-button treatment (`--accent` on `--accent-tint`).
- **Correct drop**: the slot becomes the real item and the label leaves the tray. **Wrong drop**: the label returns to its place in the tray in 240ms (camera curve); its border is `--danger` until the next attempt. No sound, no confetti, no red flash on the frise.
- Dragging is never the only way: click (or Enter on) a label to arm it, then click (or Enter on) a slot.

## 15. Shared frise (v2 §5.5)

- **Share dialog**: the standard 540px dialog. First what is shared (« La frise », « La fiche élève », « Le quiz »), then one checkbox per optional content, shown only when it applies. « Avant d’envoyer » stays visible above the link, never behind a disclosure: the link cannot be withdrawn, who can read it, and that nothing is put online. It is written for a teacher, not a developer: no « serveur », « fragment » or « compression ». Then the link in a read-only field with a primary « Copier le lien » button, then the QR code: black on white whatever the theme (it must be scanned), 4-module quiet zone, at least 240px.
- **Shared view**: a 48px toolbar with the title, « Lecture seule » in `--text-secondary`, then the actions as labelled buttons; one primary, « Modifier une copie », absent when the sender did not offer it. The canvas is the editor's, read-only. A shared fiche élève shows its blanks and offers neither Présenter nor Quiz; a quiz shared alone shows only the quiz, with no way out to the frise. Selecting an item opens the card of the Présentation mode.

## 16. Wikidata lookup (v2 §5.1)

- The standard 540px dialog, search row as in §13. A result is a 48px row: name, description in `--fs-caption` / `--text-secondary` on one line.
- The chosen entity shows its portrait (64px, `--radius-card`), then one row per available time span, each with its dates and an « Insérer » button. The dialog stays open after an insertion: a lesson needs several actors.
- The attribution line is always visible before inserting, never behind a hover.

## 17. Relecture (v2 §5.12)

- Replaces the outline inside the left panel, never the canvas: the list stays in view while the teacher fixes things, and a settled point leaves it at once. A `panelBack` button returns to the outline.
- One section per kind of point: title and count, one line of explanation, then outline rows with the full date. Two items with the same label add their lane under it. Choosing a row selects and frames the item.
- It never edits by itself. A section may carry one explicit button (« Donner un titre », « Étendre l’axe pour les inclure »).
- The closing line always states what is *not* checked: the facts.
- The export dialog shows the count and a « Relire » button when there is something to check. It never blocks an export.

## 18. Réunir des frises (v2 §5.13)

- The standard 540px dialog: a dashed drop area that is also the file button, a field for pasted share links, then one row per group (name field, item count, remove).
- Unreadable files are named one by one and never block the others. The primary button states the count: « Réunir 3 frises ». The review opens once the frises are merged.

## 19. Export dialog additions (v2 §5.14, §5.15)

- Six formats on a 3 × 2 grid. The PDF offers three contents as a segmented choice: « La frise », « À découper », « Cartes à réviser ».
- Cards: A4 portrait, 8 or 10 per page, 6mm padding, label at 17pt and dates at 20pt at most, shrinking to 8pt and then cut with « … ». A 2pt rule in the item’s colour on the front. Dashed cut lines on the front only.

## 20. Onboarding (« Découvrir KronoFrise »)

- Shown on the first visit, and again from the guides (« ? »). An 820px dialog; a click on the backdrop does not close it, Escape and × do.
- **One frise, eight chapters.** The illustration is a single mini-frise that is never unmounted: it builds itself, gets a new event, stretches to Prehistory, is presented, blanked and refilled, then becomes a printed sheet. Continuity between chapters is the point. One exception: « Une frise, plusieurs visages » lays the other representations on the table, in their real themes.
- It is drawn with the app's own paper, palette and wording, so what is learned here is recognised in the editor.
- Each chapter plays once (5s at most) and holds a still that is meaningful alone; « Revoir » replays it. With reduced motion only that still is shown.
- Text: a title and two lines at most, under the illustration. The drawing is `aria-hidden`; the text says the same thing and is announced.
- Navigation: « Suivant » (focused), « Précédent », dots, ← →, swipe on a touch screen. The dialog keeps its height, so buttons do not move under the pointer.
- On a phone the scene shows a narrower window that follows the action, rather than shrinking the text.
- The last chapter offers three ways in: the hands-on tutorial (four gestures), the templates, an empty page.

## 21. Drawn papers (themes, 2026-12-27)

- A theme is data (`themes/index.ts`): paper, inks, font, `paint` (how much of the item colour goes in the fill), `shape` (radii and stroke widths), and an optional `backdrop`.
- Backdrops (`themes/backdrop.ts`) are vector marks: Seyès ruling, stars, meander, fibres, colour blocks, graticule. They print and export exactly as on screen, and stay faint enough for text laid directly on the paper.
- Twelve themes: Manuel scolaire, Frise officielle, Cahier, Craie, Tableau blanc, Affiche, Papier découpé, Parchemin, Vase grec, Atlas, Nuit étoilée, Journal. Item text keeps AA contrast on every one of them; `renderer/themes.test.ts` checks it.
- The picker shows the real paper, three per row.

## 22. Representations (2026-12-27)

One document, nine drawings: Frise à bandes (default), Axe central, Colonne, Serpentin, Cadran, Spirale, Vignettes, Fleuve, Tableau.

- They share the theme, the item colours and the editing gestures: select, multi-select, rename, drag to change a date, create with E and P. Dragging follows the drawn track, whatever its shape. Vignettes have no scale, so they cannot be dragged.
- At 100% a drawing fits the window whole, or fills its width when fitting it whole would make the text too small. ⌘ + wheel or pinch zooms up to 8×, around the pointer.
- Connectors are thin and always pass behind the labels. When labels do not fit around a spiral, numbered discs refer to a legend.
- Vignettes say openly that they are not to scale: each card carries a small axis that locates it.
- **Fleuve**: time flows from one edge of the sheet to the other. Dates follow the upper bank, periods are currents side by side, events alternate between the banks. The water is the ink « Ardoise » of the theme, always light enough for the labels.
- **Tableau**: one row per band, one column per slice of time, with round boundaries; each axis segment has its own slices. Columns are equal in width, and periods cross them to scale. For comparing what happens at the same moment.
- The minimap only makes sense for the bands; elsewhere the name of the representation takes its place.

## 23. Film (2026-12-27)

- Nine stagings. Six have a character of their own, with their camera, entrances and finish: **Documentaire**, **Grand recul**, **À rebours**, **Projecteur**, **Actualités d’époque**, **Bande dessinée**. Labels are in `FILM.styles`; they all work with personal styles and pictures.
- The first three: **Visite guidée** (the camera goes from item to item), **Dévoilement** (fixed shot, items appear in order), **Traversée** (the camera follows the axis, the date runs, and slows down where events crowd together).
- The film is animated like cels: every item is drawn once by the shared renderer, then composited. The paper does not move; the camera flies over a table.
- Periods are drawn from start to end; events fade in with a slight rise. Camera moves use one ease, without overshoot. Every film ends on the complete frise for 3 seconds.
- Caption band: coloured rule or picture, label, dates, two lines of description at most, progress line on top. In « Traversée » the current year is on the right.
- The dialog preview is the real film, painted by the same code. Preview does not start by itself with reduced motion; the exported film moves regardless, since that is what was asked for.
- Rendering happens on the device, faster or slower than real time, never dropping a frame. It can be interrupted.

## 24. Guides and advice (2026-12-27)

- « ? », F1 or the footer button opens **Guides**: a 1020px dialog, contents and search on the left, one illustrated article on the right. Three steps at most, one tip, one button that does the thing or shows the real setting (accent ring, two pulses, then nothing).
- The shortcut sheet is generated from the command registry; never write a shortcut by hand there.
- **Advice**: one card at a time, top right of the canvas, never over a dialog, never taking focus. It waits for 25s after opening, 8s without an edit, and 3 minutes after the previous one. An advice is shown once. It states an observation, then one action. « Ne plus me conseiller » turns all of it off, the guides turn it back on.
- On a phone the contents and the article take turns.

## 25. Personal styles (2027-01-01)

- A **look** (« Styles prêts à l’emploi ») sets theme and style together, in one undo step. « Personnaliser » then changes paper, ink, pattern, fonts, colours, corners, outline, shadow and markers one by one. « Mes styles » keeps a style on the device.
- The app never lets a choice become unreadable in silence: it says when an ink does not read on a paper, and offers one that does.
- « Surprends-moi » only draws combinations that pass that check.

## 26. Pictures

- Drop, paste or choose a picture: on an item it becomes its picture, in the void it makes an event. Options live in the « Image » tab: size, place, shape, frame, tint, framing, credit.
- A picture can sit behind the whole frise, faded towards the paper so that labels always win.

## 27. Agents (desktop only, experimental)

- An agent such as Claude Code connects to the open window through a local MCP server. Off until someone turns it on; local machine only; a personal key, which can be renewed.
- Every action of an agent is one undo step, shown in the footer by name, and what it touched flashes once. An agent cannot open, save, export or delete files.

## 28. Context menus

- Right-click, `⇧F10` or the Menu key. One menu per target: item (or the whole selection), band, axis, empty sheet. The menu names its target at the top.
- Right-clicking outside the selection selects that item; inside it, the selection is kept.
- Order: colours, the item itself, its look, its place, selecting, and deletion last, alone. Long choices go into a submenu. An unavailable action stays in place, dimmed.
- Nothing exists only in a context menu: a touch screen has none. Text fields keep the system menu.
- Keyboard: arrows, → and ← for submenus, first letter, Échap. Focus goes back where it was.

## 29. Inspector tabs

- The frise: **Frise** (title, heading, representation), **Style** (looks, themes, background), **Axe**. An item: **Contenu**, **Style**, **Image**. The tab is kept from one item to the next. Several items at once have no tabs: only what they share.
- A new setting goes into an existing tab. If a tab no longer fits in an 800px window, fold or split it before adding.

## 30. Shortcuts as written

- ⌘, ⇧ and ⌥ on Apple keyboards; Ctrl, Maj and Alt elsewhere (`src/ui/keys.ts`).

## 31. Updates (desktop only)

- A found version shows the same quiet card as the PWA prompts, bottom right. Never a modal, never over Présentation, a quiz or another dialog; « Plus tard » silences it until the next launch.
- Two steps, each asked for: « Télécharger », during which work goes on, then « Redémarrer », which saves the frise first. Nothing restarts by itself.
- « Rechercher les mises à jour… » opens a dialog that always answers, and carries the automatic check setting with what it contacts. A failed automatic check stays silent.
- Without a signing key the feature does not exist: no menu item, no check.
