# 02 · Design system

Source of truth for **every** surface: dashboard, configurator, settings,
memory bank, modals, empty states, error states. Derived from
`design/configurator/extracted/template.html` (markup + tokens) and
`app.dc.js` (palettes, animation).

This supersedes the fleet prototype's visual language
(`prototype/extracted/`, IBM Plex Mono / `#0c0d0f` / `#4cd07d`). The prototype
remains authoritative for **fleet behavior** only — see the source-of-truth
precedence in `CLAUDE.md`.

Unit identity (the pixel-art sprites) has its own spec:
[03-unit-identity.md](03-unit-identity.md).

## 1 · Tokens

Lifted verbatim from the configurator root element. These are the **only**
colors in the product; see §7 for how that is enforced.

| Token | Value | Role |
|-------|-------|------|
| `--bg` | `#000000` | page ground |
| `--panel` | `#0a0a0a` | cards, inputs, sidebar |
| `--panel2` | `#111111` | selected roster row |
| `--panel3` | `#1a1a1a` | grid lines inside the render frame |
| `--line` | `#2a2a2a` | every hairline border and divider |
| `--text` | `#f4f4f2` | primary text |
| `--muted` | `#6f6f6b` | secondary labels, codes, hints |
| `--amber` | `#f5b301` | accent: selection, primary action, section index |

Plus the shape token every panel and button uses:

```css
--chamfer: polygon(0 0, calc(100% - 10px) 0, 100% 10px,
                   100% 100%, 10px 100%, 0 calc(100% - 10px));
```

Buttons use a tighter 8–9px chamfer inline rather than the shared 10px token.

**Amber is never a status color.** It means "selected", "primary action", or
"section index" and nothing else. A status rendered amber would read as
selected. See §3.

### Interaction colors

```css
a            { color: #f5b301 }
a:hover      { color: #ffd45e }
::selection  { background: #f5b301; color: #000 }
input:focus,
textarea:focus { outline: 1px solid #f5b301 }
```

### Animation

Four keyframes, all from the configurator:

| Name | Use |
|------|-----|
| `pxBlink` | 3.4s — sprite eye facets |
| `pxBob` | 3.4s — the large sprite in a render frame only |
| `pxGlow` | 2.2s — memory core gems (`drop-shadow` pulse) |
| `scanline` | CRT sweep overlay |

Motion is decorative in all four cases. All must be disabled under
`@media (prefers-reduced-motion: reduce)`.

## 2 · Typography

Two families, both **self-hosted** — decoded from the bundle by
`tools/extract_bundle.py --fonts`, never fetched from a CDN. This keeps the
app offline-capable and avoids a third-party request per load.

| Family | Weights | Use |
|--------|---------|-----|
| **Chakra Petch** | 400 / 500 / 600 / 700 | display: agent names, card titles, headings. Always `text-transform: uppercase`, letter-spacing `.01–.04em` |
| **JetBrains Mono** | 400 / 500 / 700 | everything else: labels, codes, serials, metrics, log lines, inputs, buttons. Letter-spacing `.06–.22em` |

Stacks: `'Chakra Petch', system-ui, sans-serif` ·
`'JetBrains Mono', monospace`.

Rule: **all `<input>`, `<textarea>` and `<button>` text is JetBrains Mono.**
Chakra Petch is for identity, never for data.

Observed scale (px): 8.5, 9, 9.5, 10, 10.5, 11, 12, 12.5, 13, 17, 26.
Small sizes are deliberate — density is part of the aesthetic.

### Contrast

`--muted` (`#6f6f6b`) on `--bg` is ≈4.0:1 — below AA for body text. It is
permitted **only** for secondary labels, codes and hints at ≥9px in
JetBrains Mono, never for primary content or the sole carrier of meaning.
Primary text (`--text` on `--bg`) is ≈17:1.

## 3 · Status colors

The domain has five statuses (`specs/01-domain-model.md`); the configurator
ships three. Two are drawn from its provider liveries so the extension stays
in-family.

| Status | Color | Source |
|--------|-------|--------|
| `active` | `#2fd8a4` | configurator `ONLINE` |
| `scheduled` | `#4c8df6` | google livery accent |
| `idle` | `#6f6f6b` | `--muted` |
| `unhealthy` | `#ff3b30` | configurator `OFFLINE` |
| `paused` | `#9b7cf6` | meta livery accent |

This replaces `STATUS_COLORS` in `packages/shared/src/catalogs.ts` and the
color row in `specs/01-domain-model.md`.

Status colors and provider liveries share hues on purpose — the configurator
already does this. It is safe because they never occupy the same role:

- **livery** appears only inside multi-facet sprites and provider cards
- **status** appears only in 4–5px solid marks, dots and pill text

A solid 5px `#9b7cf6` square and a purple-liveried robot do not read as the
same token. Verify this once the fleet grid renders both on one card
(WU-05) — it is the one place in this spec extrapolating past the source.

## 4 · Primitives

Each becomes a component in the shared UI module (WU-14). Measurements are
from `template.html`.

**Chamfered panel** — `background: var(--panel)`, `clip-path: var(--chamfer)`,
`box-shadow: inset 0 0 0 1px <border>`. Selection is expressed by swapping
that inset shadow color from `--line` to the accent; it never changes layout,
so selecting cannot reflow a grid.

**Numbered section header** — `NN` in amber (JetBrains Mono 700, 10px,
`.2em`), label in `--text` (700, 11px, `.2em`), a `flex:1` 1px `--line` rule,
optional right-side hint in `--muted` (9.5px, `.1em`).

```
01  DESIGNATION BRIEF ─────────────────────────────
02  HARNESS CHASSIS ──────────────────  FRAME + MOUNT
```

**Selection card** — three variants: portrait (harness/provider: sprite over
name over description, centered, corner code badge), row (memory: gem +
name + description), and roster row (sprite thumb + name + serial + status).
A portrait card also carries an optional inline `error`: the border turns
`unhealthy` and the reason prints under the description, so a refusal lands on
the control that caused it instead of in a toast (WU-15).

**Tool chip** — `■ NAME` when granted / `□ NAME` when not; active is
`rgba(245,179,1,0.12)` on an amber 1px border, inactive is transparent on
`--line` with `--muted` text.

**Choice chip** — the same box without the ■/□ marker, for one-of-N fields
(profile, region, sandbox, trigger, model). A toggle shows its box because it
is independently on or off; an exclusive choice must not, or a row of chips
reads as a row of switches. Selected weight is 700, unselected 400. Added in
WU-15; the design source has no `<select>` anywhere, and this is what it uses
instead.

**Spec row** — dotted `--line` underline, amber two-digit index, `--muted`
key, right-aligned `--text` value.

**Status pill** — 1px `--line` box, 5px solid status square, status-colored
JetBrains Mono 700 10px `.14em` code.

**Primary action** — amber fill, `#000` text, JetBrains Mono 700 11px
`.14em`, 8–9px chamfer. `DEPLOY ▸`, `+ PROVISION UNIT`.

**Corner-bracket frame** — four 12px L-brackets in `--muted` insets, over a
26px `--panel3` grid. Wraps any sprite render.

**Instrument strip** — the render panel's readouts: chevron ladder (5 stepped
opacities), checksum text, tick cells (one per tool grant), dial cells (10
overlapping circles, `margin-right:-5px`, active in amber). These are the
product's "gauges" and are reusable wherever density is wanted.

## 5 · Voice

The configurator's register is military-industrial and it is load-bearing —
half the visual identity is the copy.

| Domain concept | Surface label |
|----------------|---------------|
| agent | UNIT |
| spawn | PROVISION / DEPLOY |
| fleet | CONTROL PLANE |
| scaffold | HARNESS CHASSIS |
| memory type | MEMORY SUBSTRATE |
| provider | MODEL PROVIDER |
| task/description | DESIGNATION BRIEF |
| claudeMd | DIRECTIVE / SYSTEM PROMPT |
| tools | TOOL GRANTS |
| config | RUNTIME PARAMETERS |
| agent id | SERIAL |

Rules: display text uppercase; numerals zero-padded (`03/12 LIVE`,
`T050`); breadcrumbs slash-delimited
(`CONTROL PLANE / UNIT CONFIG / 001-H01-ANT-M02`).

Domain **keys** never change — only labels. `ScaffoldKey` stays
`'claude-code'` in code and reads `H-01 CLAUDE CODE` on screen.

## 6 · Layout

- Sidebar 296px, 246px when `compactSidebar` (a real setting — see WU-16).
- Main column `max-width: 1500px`, centered, 26–28px gutters.
- Sticky header inside the scroll container, `--bg` with a `--line` bottom.
- Render/detail rail `min(330px, 34%)`, `min-width: 236px`, sticky at 16px.
- Card grids `repeat(auto-fill, minmax(<180|240|150>px, 1fr))`, 8px gap.
- Section rhythm 26px; within-section 20px.

Responsive behavior is unspecified in the source (it is a fixed 1440×900
design). WU-14 defines breakpoints and records them in its Decisions.

## 7 · Consistency enforcement

Intent does not survive six work units. Three mechanisms, all shipped in
WU-14:

1. **No raw hex outside the token module.** An ESLint `no-restricted-syntax`
   rule rejects `/#[0-9a-fA-F]{3,8}\b/` in string literals under
   `apps/web/src` and `packages/ui/src`, exempting `tokens.ts`. Drift fails
   CI rather than accumulating.
2. **A `/design` gallery route** rendering every primitive, all five
   statuses, all six liveries and every chassis on one page.
3. **A shared acceptance line on every UI work unit**: *"uses only
   design-system tokens and primitives; no raw hex; sprites via the shared
   module."*

## Decisions

_(record deviations here during implementation)_
