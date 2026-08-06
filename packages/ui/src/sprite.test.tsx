import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import {
  MEMORY_TYPES,
  MEMORY_TYPE_KEYS,
  NEUTRAL_LIVERY,
  PROVIDER_KEYS,
  PROVIDER_LIVERIES,
  SCAFFOLD_CHASSIS,
  SCAFFOLD_KEYS,
} from '@nauarch/shared';
import {
  CHASSIS_CARD_PROVIDER,
  Gem,
  Sprite,
  facetCount,
  poly,
  shrinkPoly,
} from './sprite/index.js';
import { ANTENNA_FACETS, BODY_FACETS, CORE_ANCHORS } from './sprite/facets.generated.js';

describe('facet data', () => {
  it('covers every provider and scaffold in the catalogs', () => {
    for (const key of PROVIDER_KEYS) {
      expect(ANTENNA_FACETS[PROVIDER_LIVERIES[key].spriteId], key).toBeDefined();
    }
    for (const key of SCAFFOLD_KEYS) {
      const id = SCAFFOLD_CHASSIS[key].spriteId;
      expect(BODY_FACETS[id], key).toBeDefined();
      expect(CORE_ANCHORS[id], key).toBeDefined();
    }
  });
});

describe('geometry', () => {
  it('renders a percentage-space polygon', () => {
    expect(poly([[0, 0], [100, 0], [50, 100]])).toBe('polygon(0% 0%,100% 0%,50% 100%)');
  });

  it('shrinks toward the centroid, leaving the seam visible', () => {
    const square = [[0, 0], [10, 0], [10, 10], [0, 10]] as const;
    const shrunk = shrinkPoly(square, 0.5);
    expect(shrunk).toEqual([[2.5, 2.5], [7.5, 2.5], [7.5, 7.5], [2.5, 7.5]]);
    // factor 1 is identity, so a zero-inset sprite still draws
    expect(shrinkPoly(square, 1)).toEqual(square.map(([x, y]) => [x, y]));
  });
});

describe('<Sprite>', () => {
  it('draws two layers per facet, plus a gem when a substrate is set', () => {
    const { container, rerender } = render(
      <Sprite provider="anthropic" scaffold="claude-code" size={64} />,
    );
    const facets = facetCount('anthropic', 'claude-code');
    // seam + fill per facet
    expect(container.querySelectorAll('div > div').length).toBeGreaterThanOrEqual(facets * 2);

    rerender(
      <Sprite provider="anthropic" scaffold="claude-code" memoryType="vector" size={64} />,
    );
    const withGem = container.querySelectorAll('div').length;
    rerender(<Sprite provider="anthropic" scaffold="claude-code" size={64} />);
    expect(container.querySelectorAll('div').length).toBeLessThan(withGem);
  });

  it('renders every combination without error', () => {
    for (const scaffold of SCAFFOLD_KEYS) {
      for (const provider of PROVIDER_KEYS) {
        for (const memoryType of MEMORY_TYPE_KEYS) {
          const { unmount } = render(
            <Sprite provider={provider} scaffold={scaffold} memoryType={memoryType} size={44} />,
          );
          unmount();
        }
      }
    }
  });

  it('honours a livery override so chassis cards read as neutral', () => {
    // jsdom normalizes inline colors to rgb(), so compare renders rather than
    // grepping for hex.
    const neutral = render(
      <Sprite provider={CHASSIS_CARD_PROVIDER} scaffold="claude-code" size={64} palette={NEUTRAL_LIVERY} />,
    );
    const neutralHtml = neutral.container.innerHTML;
    neutral.unmount();

    const livery = render(
      <Sprite provider={CHASSIS_CARD_PROVIDER} scaffold="claude-code" size={64} />,
    );
    expect(livery.container.innerHTML).not.toBe(neutralHtml);
    livery.unmount();

    const again = render(
      <Sprite provider={CHASSIS_CARD_PROVIDER} scaffold="claude-code" size={64} palette={NEUTRAL_LIVERY} />,
    );
    expect(again.container.innerHTML).toBe(neutralHtml);
  });

  it('varies the antenna by provider even under a neutral palette', () => {
    // The override changes paint, not geometry — antenna facets are keyed by
    // provider. This is why chassis cards must pin CHASSIS_CARD_PROVIDER: a
    // varying antenna would make the harness choice look provider-dependent.
    const a = render(
      <Sprite provider="anthropic" scaffold="claude-code" size={64} palette={NEUTRAL_LIVERY} />,
    );
    const b = render(
      <Sprite provider="google" scaffold="claude-code" size={64} palette={NEUTRAL_LIVERY} />,
    );
    expect(a.container.innerHTML).not.toBe(b.container.innerHTML);
  });

  it('animates only when asked — grids and rosters must stay still', () => {
    const still = render(<Sprite provider="openai" scaffold="claude-code" size={40} />);
    expect(still.container.querySelector('div')?.getAttribute('style')).not.toContain('pxBob');
    still.unmount();

    const moving = render(<Sprite provider="openai" scaffold="claude-code" size={40} animate />);
    expect(moving.container.querySelector('div')?.getAttribute('style')).toContain('pxBob');
  });
});

describe('sprite memoization', () => {
  it('keeps identical layers across a re-render with unchanged inputs', () => {
    // An agent's status or progress changing must not rebuild its sprite
    // (specs/03-unit-identity.md §7).
    const { container, rerender } = render(
      <Sprite provider="google" scaffold="cursor-agent" memoryType="graph" size={48} />,
    );
    const before = container.innerHTML;
    rerender(<Sprite provider="google" scaffold="cursor-agent" memoryType="graph" size={48} />);
    expect(container.innerHTML).toBe(before);

    rerender(<Sprite provider="google" scaffold="cursor-agent" memoryType="session" size={48} />);
    expect(container.innerHTML).not.toBe(before);
  });
});

describe('<Gem>', () => {
  it('renders every substrate gem with its catalog shape and color', () => {
    for (const key of MEMORY_TYPE_KEYS) {
      const info = MEMORY_TYPES[key];
      const { container, unmount } = render(
        <Gem shape={info.gemShape} color={info.gemColor} size={20} />,
      );
      expect(container.querySelector('div')).not.toBeNull();
      unmount();
    }
  });
});
