// Perf budget for the fleet grid (specs/03-unit-identity.md §7).
//
// jsdom cannot measure paint, but it measures what actually drives the budget:
// how many DOM nodes a 30-agent grid constructs, and how long React takes to
// build them. WU-05 re-measures in a real browser against the raster fallback
// threshold.

import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PROVIDER_KEYS, SCAFFOLD_KEYS } from '@nauarch/shared';
import { Sprite, facetCount } from './sprite/index.js';

const FLEET_SIZE = 30;
/** Grid/roster thumbs are capped at 52px (spec §7). */
const THUMB = 48;

const fleet = Array.from({ length: FLEET_SIZE }, (_, i) => ({
  provider: PROVIDER_KEYS[i % PROVIDER_KEYS.length]!,
  scaffold: SCAFFOLD_KEYS[i % SCAFFOLD_KEYS.length]!,
  memoryType: (['stateless', 'session', 'vector', 'episodic', 'graph'] as const)[i % 5]!,
}));

describe('fleet-grid sprite budget', () => {
  it('constructs a 30-sprite grid within the node budget', () => {
    const started = performance.now();
    const { container } = render(
      <div>
        {fleet.map((unit, i) => (
          <Sprite key={i} {...unit} size={THUMB} />
        ))}
      </div>,
    );
    const elapsed = performance.now() - started;
    const nodes = container.querySelectorAll('div').length;

    const expectedFacets = fleet.reduce((n, u) => n + facetCount(u.provider, u.scaffold), 0);
    // 2 layers per facet + 1 wrapper per sprite + gem nodes (5 per sprite).
    expect(nodes).toBeGreaterThan(expectedFacets * 2);

    // The spec's worry was ~1,100 nodes for 30 agents. Hold a ceiling with
    // headroom; blowing it means the raster fallback is due, not a bigger
    // number here.
    expect(nodes).toBeLessThan(2000);

    // Recorded rather than asserted tightly — CI machines vary. A regression
    // into seconds would still trip this.
    expect(elapsed).toBeLessThan(3000);
    console.log(
      `[perf] ${FLEET_SIZE} sprites @${THUMB}px → ${nodes} nodes, ${expectedFacets} facets, ${elapsed.toFixed(0)}ms (jsdom)`,
    );
  });

  it('a single grid thumb stays well under the per-sprite node cost of a render frame', () => {
    const thumb = render(<Sprite provider="anthropic" scaffold="claude-code" size={THUMB} />);
    const thumbNodes = thumb.container.querySelectorAll('div').length;
    thumb.unmount();

    const frame = render(
      <Sprite provider="anthropic" scaffold="claude-code" memoryType="vector" size={224} animate />,
    );
    // Same geometry either way — size does not multiply nodes, which is why a
    // large animated render frame is affordable and 30 of them would not be.
    expect(frame.container.querySelectorAll('div').length).toBeGreaterThan(thumbNodes);
    expect(thumbNodes).toBe(facetCount('anthropic', 'claude-code') * 2 + 1);
  });
});
