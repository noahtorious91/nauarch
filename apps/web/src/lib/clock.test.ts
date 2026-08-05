import { describe, expect, it } from 'vitest';
import { formatClock } from './clock.js';

describe('formatClock', () => {
  it('zero-pads to HH:MM:SS', () => {
    expect(formatClock(new Date(2026, 0, 1, 9, 5, 3))).toBe('09:05:03');
  });

  it('handles late-day times', () => {
    expect(formatClock(new Date(2026, 0, 1, 23, 59, 59))).toBe('23:59:59');
  });
});
