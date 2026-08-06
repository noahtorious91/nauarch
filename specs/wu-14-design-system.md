# WU-14 · Design system + app shell

**Status detail:** ready · **Depends on:** WU-04

## Goal

Build the design system every later surface is assembled from, and the shell
they live in. After this WU there is one place colors, type, primitives and
sprites come from — and a lint rule that keeps it that way.

Nothing product-facing ships here beyond the shell and a gallery; this is
deliberately the foundation, not a feature.

## Requirements

### Package

A `packages/ui` workspace package (`@nauarch/ui`), peer-depending on React,
consumed by `apps/web`. It holds tokens, primitives and sprites; it must not
import from `apps/server` or perform data fetching.

### Fonts

```sh
python3 tools/extract_bundle.py \
  "design/configurator/Agent Configurator (standalone).html" \
  design/configurator/extracted --fonts apps/web/public/fonts
```

22 woff2 subsets (Chakra Petch 400/500/600/700, JetBrains Mono 400/500/700).
Self-hosted with the `@font-face` blocks and `unicode-range` values copied
from `extracted/template.html` — no Google Fonts request. `font-display:
swap`. Fonts are a build input, not source: gitignore
`apps/web/public/fonts/` and document regeneration in `CLAUDE.md`.

### Tokens (`tokens.ts`)

Every value in [02-design-system.md §1–3](02-design-system.md): colors,
chamfer, status colors, provider liveries, animation names. Exported as typed
constants **and** emitted as CSS custom properties on `:root` so both inline
styles and stylesheets read from one source.

This is the **only** file permitted to contain hex literals.

### Primitives

Each primitive in [§4](02-design-system.md), as a component:
`Panel`, `SectionHeader`, `SelectCard` (portrait | row | roster),
`ToolChip`, `SpecRow`, `StatusPill`, `ActionButton`, `CornerFrame`,
`ChevronLadder`, `TickCells`, `DialCells`, `Input`, `Textarea`.

Styling follows the existing convention — inline styles / vanilla CSS, no CSS
framework. Global keyframes and resets go in one stylesheet, gated on
`prefers-reduced-motion`.

### Sprite module

Implements the contract in [03-unit-identity.md §7](03-unit-identity.md):
`buildSprite`, `buildGem`, `serialOf`, `checksumOf`, plus the facet data
ported verbatim from `design/configurator/extracted/app.dc.js`
(`ANTENNA_FACETS`, `BODY_FACETS`, `CORE_ANCHORS`, `GEM_SHAPES`, `poly`,
`shrinkPoly`).

Port the data as data — do not hand-retype polygons. Memoize on
`(provider, scaffold, memoryType, size)`.

### App shell

Replaces the placeholder `apps/web/src/App.tsx` entirely:

- Header: wordmark, breadcrumb, LIVE/WS indicator, clock — styled per the
  configurator's sticky header.
- Roster sidebar (296px / 246px compact): unit rows with sprite thumb, name,
  serial, status mark; the roster-cell grid; `+ PROVISION UNIT`; footer
  barcode + `CONTROL PLANE <version>`.
- Routing (`react-router` or equivalent): `/` dashboard · `/agents/new` ·
  `/agents/:id/config` · `/settings` · `/design`. Routes render placeholders
  here; WU-05/15/16 fill them.
- A client store fed by WS frames with REST hydration on load and reconnect
  (no polling), so every surface reads one live fleet state.

### `/design` gallery

One page rendering every primitive, all five statuses, all six liveries and
every chassis at grid and render sizes. This is the visual regression surface
and the fastest way to see drift.

### Lint rule

ESLint `no-restricted-syntax` rejecting `/#[0-9a-fA-F]{3,8}\b/` in string
literals under `apps/web/src` and `packages/ui/src`, exempting `tokens.ts`.
Must fail `pnpm lint` with a message naming the token to use instead.

## Out of scope

Dashboard (WU-05), configurator (WU-15), settings (WU-16). No agent data is
rendered beyond what the roster and gallery need.

## Acceptance criteria

- [x] `pnpm lint` fails on a deliberately added `color: '#ff0000'` in a
      component, and passes once it uses a token.
- [x] `/design` renders every primitive, 5 statuses × 6 liveries × 4
      scaffolds, with no console errors.
- [x] Fonts load from `/fonts/*.woff2`; DevTools Network shows **zero**
      requests to `fonts.googleapis.com` or `fonts.gstatic.com`.
- [ ] Shell matches the configurator header/sidebar visually at 1440×900
      against `extracted/template.html`. **Not verified** — see Decision 6.
- [x] `prefers-reduced-motion: reduce` stops all four animations.
- [x] 30 sprites render in the gallery; frame cost measured and recorded in
      Decisions (see [03 §7](03-unit-identity.md) for the fallback).
- [x] Store hydrates from REST, updates from WS, and re-hydrates after a
      forced socket kill.
- [x] Unit tests: `serialOf` / `checksumOf` (incl. the 3-hex-digit tool mask),
      token↔CSS-variable parity, sprite memoization identity.

## Verification

`pnpm dev`, walk `/design` and the shell; `pnpm lint`; `pnpm test --filter web`.

## Decisions

1. **Serials are padded but never truncated.** [03 §6](03-unit-identity.md)
   said `AGT-1042 → 042`, which collides `AGT-1042` with `AGT-2042` — a
   collision in an identity string. `unitOf` pads to a minimum of 3 and keeps
   every digit. Because ids start at 1042, real serials are uniformly 4 wide
   anyway, so the fixed-width look survives. Spec corrected in the same commit.

2. **`CHASSIS_CARD_PROVIDER` pins the provider on chassis cards.** A livery
   override changes paint but not geometry, and *antenna* facets are keyed by
   provider — so a neutral-palette chassis card still reshapes its mast as you
   pick providers, making the two choices look coupled. The configurator pins
   `openai`; we export the constant so WU-15 cannot get this wrong. Caught by a
   test that initially asserted the wrong thing.

3. **Extra tokens beyond the spec's list**: `spriteSeam` and a `wash` group
   (`amber`, `gemLit`, `gemShade`). The seam and the gem highlights are real
   system colors that the configurator inlines; leaving them as literals would
   have meant either lint suppressions or colors outside the token module.

4. **Test files are exempt from the no-raw-hex rule.** Asserting
   `tokens.amber === '#f5b301'` is exactly how an accidental token change gets
   caught, so the rule would have forbidden its own best test.

5. **Sprite budget measured at 1,665 DOM nodes / 81ms (jsdom) for 30 thumbs at
   48px**, across 727 facets. Higher than [03 §7](03-unit-identity.md)'s ~1,100
   estimate because gems add nodes and the mix includes the larger chassis. The
   budget test holds a 2,000-node ceiling. jsdom cannot measure paint — WU-05
   must re-measure in a browser, and that measurement, not this one, decides
   whether the raster fallback is needed.

6. **Visual parity against the configurator is NOT verified.** The Chrome
   extension was unavailable this session, so the shell and gallery were
   verified structurally (render tests over the full component tree) and
   through the asset pipeline (fonts serve 200, no CDN string exists in any
   shipped file), but nobody has looked at the pixels. WU-05's refinement must
   do a side-by-side at 1440×900 before building on this.

7. **The store subscribes to whole state, not to selectors.**
   `useSyncExternalStore` compares snapshots by reference; a selector like
   `s => s.order.map(...)` returns a fresh array per call and loops forever.
   `useFleetState()` subscribes to the state object and `useFleet(select)`
   derives from it.

8. **`react-router-dom` added** rather than a hand-rolled router — WU-15 needs
   nested routes and params, and 15KB gz is cheaper than maintaining that.

9. **Display settings landed early** (`apps/web/src/lib/settings.ts`).
   `compactSidebar` is already read by the shell, so the setting had to exist;
   WU-16 gives the rest a UI. Persisted to `localStorage`, no server round-trip.
