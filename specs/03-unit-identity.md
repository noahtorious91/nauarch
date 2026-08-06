# 03 · Unit identity (sprites, serials, checksums)

How an agent is *recognized*. Every agent renders as a procedurally generated
pixel-art robot whose appearance encodes its configuration, plus a derived
serial and checksum. Source: `design/configurator/extracted/app.dc.js`.

Sprites are first-class identity, not configurator decoration: they appear in
the roster, the fleet grid, the detail panel and the feed.

## 1 · How a sprite encodes configuration

Three axes, each read off the agent:

| Axis | Drives | Source field |
|------|--------|--------------|
| **Livery** (palette) | every facet's fill | `provider` |
| **Chassis** (body facets) | silhouette | `harness.scaffold` |
| **Core gem** | shape + color of the chest/core inlay | `memoryType` |
| **Antenna** | head mast facets | `provider` |

So a fleet grid is scannable: silhouette tells you the scaffold, color tells
you the provider, the glowing core tells you the memory substrate. A
configuration change is visible without reading text.

## 2 · Facet model

A sprite is a list of facets, each a percentage-space polygon plus a palette
role. Rendering draws each facet twice — a seam layer at full polygon size in
`#000`, then the fill at `shrinkPoly(p, 1 - inset)` — which produces the black
seams between plates without any stroke.

```
inset = max(0.04, (seamPx * 1.7) / size)      // seamPx = 2
```

Palette roles, from `livery(accent, light, dark, shade)`:

| Role | Meaning | Value |
|------|---------|-------|
| `L` | light / top-lit plate | `light` |
| `H` | primary hull | `accent` |
| `D` | dark side plate | `dark` |
| `V` | visor / recess | `#101010` (constant) |
| `E` | emissive (eyes) | `light`, `blink: true` |
| `F` | shade / underside | `shade` |

`V` is constant across every livery — recesses read as holes, not paint.

## 3 · Provider liveries

Six liveries for six `ProviderKey`s. The configurator's `meta` / `mistral` /
`local` map onto our `openrouter` / `minimax` / `selfhosted`.

| ProviderKey | Configurator id | accent (`H`) | light (`L`,`E`) | dark (`D`) | shade (`F`) |
|-------------|-----------------|--------------|-----------------|------------|-------------|
| `anthropic` | `anthropic` | `#f5b301` | `#ffe08a` | `#6b4d05` | `#b8850a` |
| `openai` | `openai` | `#2fd8a4` | `#9dffe0` | `#12604a` | `#1d9d76` |
| `google` | `google` | `#4c8df6` | `#bcd6ff` | `#20407c` | `#3567b8` |
| `openrouter` | `meta` | `#9b7cf6` | `#dccfff` | `#3d2c75` | `#6a51b5` |
| `minimax` | `mistral` | `#ff6a1a` | `#ffc39b` | `#7d3609` | `#c25010` |
| `selfhosted` | `local` | `#c9c9c4` | `#f4f4f2` | `#4f4f4a` | `#8c8c86` |

Plus `NEUTRAL_PALETTE` = `livery('#9a9a95', '#ebebe7', '#3f3f3c', '#68685f')`,
used to render chassis cards so the harness choice is not confused with the
provider choice.

**This replaces the provider colors in `specs/01-domain-model.md`**
(`anthropic #d97757`, `openai #74aa9c`, …), which came from the fleet
prototype. Each provider keeps one identity across sprite, provider card and
any provider dot.

Antenna facet sets are keyed by the same six ids.

## 4 · Chassis

Three body facet sets exist for four `ScaffoldKey`s.

| ScaffoldKey | Chassis | Configurator id | Character |
|-------------|---------|-----------------|-----------|
| `claude-code` | **HAULER** | `claude_code` | boxy work bot on treads, binocular lens head |
| `custom-loop` | **COURIER** | `hermes` | slim winged messenger — "plan-act-reflect" ↔ "autonomous multi-step planner & delegator" |
| `cursor-agent` | **SCOUT** | `open_code` | big-domed helper, twin lens eyes — "IDE-embedded" ↔ "open-source plugin tool graph" |
| `assistants-api` | **SCOUT** *(placeholder)* | — | **no art exists** |

`assistants-api` reuses SCOUT so it is not a blocker. Drawing a fourth
chassis (working name **STATION**, for a provider-managed thread runtime) is a
backlog item — see `specs/backlog.md`. Until then the scaffold badge (`H-04`)
is what distinguishes it, and WU-05's parity check must confirm two scaffolds
sharing a silhouette is tolerable in a dense grid.

Core anchors — where the gem sits, in sprite percentage space:

| Chassis | x | y | size |
|---------|---|---|------|
| HAULER | 50 | 68 | 18 |
| SCOUT | 50 | 67 | 12 |
| COURIER | 50 | 47 | 13 |

## 5 · Memory substrate (core gem)

A new domain concept — see WU-17. Five types, each a gem shape + color:

| `memoryType` | Code | Label | Shape | Color | Description |
|--------------|------|-------|-------|-------|-------------|
| `stateless` | `M-00` | No memory | ring | `#8a8a86` | Stateless — no persistence between runs |
| `session` | `M-01` | Session buffer | circle | `#4cc9f0` | Short-term recall within a session |
| `vector` | `M-02` | Vector store | hexagon | `#2fd8a4` | Long-term semantic recall via embeddings |
| `episodic` | `M-03` | Episodic | square | `#ff5c8a` | Discrete past events stored as records |
| `graph` | `M-04` | Knowledge graph | triangle | `#f5b301` | Structured relationships between entities |

A gem is a clipped polygon with a `rgba(255,255,255,0.5)` top-left lit
triangle and a `rgba(0,0,0,0.35)` bottom-right shade, pulsing on `pxGlow`.

`memoryType` describes the *substrate*; the existing `Memory` object
(`content`, `version`, `sizeKb`) remains the *contents*. They are orthogonal:
a `vector` agent still has versioned memory content.

## 6 · Serial and checksum

Derived identity, never stored:

```
serial   = <unit> - <chassisCode> - <providerAbbr> - <memoryCode>
         = 1042-H01-ANT-M02

checksum = <serial>.T<temp*100:3>.<toolMask:3hex>
         = 1042-H01-ANT-M02.T050.00A
```

- `unit` — the numeric part of `AgentId`, left-padded to a **minimum** of 3
  digits and never truncated. `AGT-1042` → `1042`.
- `chassisCode` / `memoryCode` — catalog codes with the hyphen stripped
- `providerAbbr` — `ANT`, `OAI`, `GGL`, `OPR`, `MMX`, `SLF` (the configurator's
  `MTA`/`MST`/`LOC` are renamed to match our provider keys)
- `toolMask` — bitmask over `TOOL_KEYS` in catalog order, uppercase hex

Two format changes from the configurator, both from our larger catalogs:

- The domain has 12 tools, so the mask is 3 hex digits rather than 2.
- The configurator numbered units 1–6 and padded to 3. Our ids start at
  `AGT-1042`, so padding-to-3 would have to *truncate* to stay 3 wide — which
  makes `AGT-1042` and `AGT-2042` share a serial. Identity strings must not
  collide, so the unit is padded but never truncated. Because every id is
  ≥1042, real serials are uniformly 4 digits anyway; the fixed-width look
  survives until `AGT-10000`.

## 7 · Module contract

One shared module (WU-14), consumed by every surface:

```ts
buildSprite(opts: {
  provider: ProviderKey;
  scaffold: ScaffoldKey;
  memoryType: MemoryTypeKey | null;   // null → no core gem
  size: number;                        // px, square
  animate?: boolean;                   // pxBob wrapper; default false
  palette?: Livery;                    // override, for neutral chassis cards
}): ReactElement

buildGem(shape: GemShape, color: string, size: number): ReactElement
serialOf(agent: Agent): string
checksumOf(agent: Agent): string
```

### Performance

The configurator renders ≤7 sprites at once. The fleet grid renders 30+, and
a HAULER is 19 facets × 2 layers = 38 divs — over 1,100 nodes for 30 agents.

Requirements:

- Sprites are pure functions of `(provider, scaffold, memoryType, size)`.
  Memoize on that key; an agent's status/progress changing must not re-render
  its sprite.
- `animate` only in a render frame (configurator preview, detail panel) —
  never in a grid or roster.
- Grid/roster thumbs ≤52px.
- WU-05 measures fleet-grid render cost with 30 sprites and records it. If
  DOM sprites do not hold up, the fallback is rasterizing each
  `(provider, scaffold, memoryType, size)` to a canvas/data-URI cache — the
  facet data is unchanged either way.

## Decisions

_(record deviations here during implementation)_
