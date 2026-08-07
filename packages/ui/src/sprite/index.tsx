// Unit sprites (specs/03-unit-identity.md).
//
// A sprite encodes configuration: livery = provider, chassis = scaffold,
// core gem = memory substrate. Every facet is drawn twice — a seam layer at
// full size in black, then the fill inset — which produces the black plate
// seams without any stroke.

import { useMemo, type ReactElement } from 'react';
import {
  MEMORY_TYPES,
  PROVIDER_LIVERIES,
  SCAFFOLD_CHASSIS,
  type GemShape,
  type Livery,
  type MemoryTypeKey,
  type ProviderKey,
  type ScaffoldKey,
} from '@nauarch/shared';
import { anim, tokens, wash } from '../tokens.js';
import {
  ANTENNA_FACETS,
  BODY_FACETS,
  CORE_ANCHORS,
  GEM_POLYGONS,
  type Facet,
  type Polygon,
} from './facets.generated.js';

/**
 * Provider pinned when rendering a chassis card. The livery override changes
 * paint but not geometry, and antenna facets are keyed by provider — so
 * without pinning, picking a provider would silently reshape every harness
 * card and make the two choices look coupled. The configurator pins the same
 * one.
 */
export const CHASSIS_CARD_PROVIDER: ProviderKey = 'openai';

/**
 * The mirror of the above: chassis pinned when rendering a provider card, so
 * six liveries differ only in paint and the comparison is about color alone.
 * The configurator pins the same one.
 */
export const PROVIDER_CARD_SCAFFOLD: ScaffoldKey = 'claude-code';

/** Seam width in px at the reference size, per the configurator. */
const SEAM_PX = 2;
/** Floor so seams stay visible on small thumbs. */
const MIN_INSET = 0.04;

export function poly(points: Polygon): string {
  return `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
}

/** Shrink a polygon toward its centroid, revealing the seam layer beneath. */
export function shrinkPoly(points: Polygon, factor: number): Polygon {
  const cx = points.reduce((a, p) => a + p[0], 0) / points.length;
  const cy = points.reduce((a, p) => a + p[1], 0) / points.length;
  return points.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor] as const);
}

// ---------------------------------------------------------------------------
// Gem

export interface GemProps {
  shape: GemShape;
  color: string;
  size: number;
  animate?: boolean;
}

/** The memory core: a clipped polygon with a lit corner and a shaded one. */
export function Gem({ shape, color, size, animate = true }: GemProps): ReactElement {
  const clip = poly(GEM_POLYGONS[shape] ?? GEM_POLYGONS.circle!);
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        color,
        animation: animate ? anim.glow : undefined,
      }}
    >
      <div style={{ position: 'absolute', inset: 0, clipPath: clip, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: color }} />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: 'polygon(0 0,100% 0,0 100%)',
            background: wash.gemLit,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: 'polygon(100% 18%,100% 100%,18% 100%)',
            background: wash.gemShade,
          }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sprite

export interface SpriteProps {
  provider: ProviderKey;
  scaffold: ScaffoldKey;
  /** null renders no core gem — used for chassis cards. */
  memoryType?: MemoryTypeKey | null;
  /** Square edge in px. */
  size: number;
  /** pxBob wrapper. Render frames only — never a grid or roster. */
  animate?: boolean;
  /** Livery override, e.g. NEUTRAL_LIVERY for chassis cards. */
  palette?: Livery;
  title?: string;
}

function facetLayers(facets: readonly Facet[], palette: Livery, size: number): ReactElement[] {
  const inset = Math.max(MIN_INSET, (SEAM_PX * 1.7) / size);
  const layers: ReactElement[] = [];
  facets.forEach((f, i) => {
    layers.push(
      <div
        key={`s${i}`}
        style={{ position: 'absolute', inset: 0, clipPath: poly(f.p), background: tokens.spriteSeam }}
      />,
    );
    layers.push(
      <div
        key={`f${i}`}
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: poly(shrinkPoly(f.p, 1 - inset)),
          background: palette[f.c],
          opacity: f.o,
          animation: f.blink ? anim.blink : undefined,
        }}
      />,
    );
  });
  return layers;
}

/**
 * Memoized on (provider, scaffold, memoryType, size, animate, palette) — an
 * agent's status or progress changing must not re-render its sprite
 * (specs/03-unit-identity.md §7).
 */
export function Sprite({
  provider,
  scaffold,
  memoryType = null,
  size,
  animate = false,
  palette,
  title,
}: SpriteProps): ReactElement {
  const livery = palette ?? PROVIDER_LIVERIES[provider].palette;
  const antennaId = PROVIDER_LIVERIES[provider].spriteId;
  const chassisId = SCAFFOLD_CHASSIS[scaffold].spriteId;

  const children = useMemo(() => {
    const facets = [...(ANTENNA_FACETS[antennaId] ?? []), ...(BODY_FACETS[chassisId] ?? [])];
    const layers = facetLayers(facets, livery, size);
    if (memoryType) {
      const anchor = CORE_ANCHORS[chassisId];
      const info = MEMORY_TYPES[memoryType];
      if (anchor && info) {
        const gemPx = (size * anchor.size) / 100;
        layers.push(
          <div
            key="core"
            style={{
              position: 'absolute',
              left: (anchor.x * size) / 100 - gemPx / 2,
              top: (anchor.y * size) / 100 - gemPx / 2,
            }}
          >
            <Gem shape={info.gemShape} color={info.gemColor} size={gemPx} animate={animate} />
          </div>,
        );
      }
    }
    return layers;
    // `livery` is derived from provider/palette; both are in the deps below.
  }, [antennaId, chassisId, livery, size, memoryType, animate]);

  return (
    <div
      title={title}
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        animation: animate ? anim.bob : undefined,
      }}
    >
      {children}
    </div>
  );
}

/** Facet count for a configuration — used by the perf budget test. */
export function facetCount(provider: ProviderKey, scaffold: ScaffoldKey): number {
  return (
    (ANTENNA_FACETS[PROVIDER_LIVERIES[provider].spriteId]?.length ?? 0) +
    (BODY_FACETS[SCAFFOLD_CHASSIS[scaffold].spriteId]?.length ?? 0)
  );
}

export { ANTENNA_FACETS, BODY_FACETS, CORE_ANCHORS, GEM_POLYGONS };
export type { Facet, Polygon };
