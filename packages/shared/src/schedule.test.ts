import { describe, expect, it } from 'vitest';
import { cronEstimateSec, estimateNextRunSec, scheduleSummary } from './schedule.js';

describe('scheduleSummary', () => {
  it('formats intervals with pluralization', () => {
    expect(scheduleSummary({ mode: 'interval', every: 15, unit: 'minutes' })).toBe('every 15 minutes');
    expect(scheduleSummary({ mode: 'interval', every: 1, unit: 'hours' })).toBe('every 1 hour');
    expect(scheduleSummary({ mode: 'interval', every: 2, unit: 'days' })).toBe('every 2 days');
  });

  it('formats cron', () => {
    expect(scheduleSummary({ mode: 'cron', expr: '0 9 * * *' })).toBe('cron · 0 9 * * *');
  });
});

describe('cronEstimateSec (prototype parity)', () => {
  it('*/N minutes → N*60 clamped at 60', () => {
    expect(cronEstimateSec('*/15 * * * *')).toBe(900);
    expect(cronEstimateSec('*/1 * * * *')).toBe(60);
  });
  it('fixed minute, any hour → hourly', () => {
    expect(cronEstimateSec('30 * * * *')).toBe(3600);
  });
  it('fixed hour → 6h bucket', () => {
    expect(cronEstimateSec('0 9 * * *')).toBe(6 * 3600);
  });
});

describe('estimateNextRunSec', () => {
  const now = new Date('2026-08-05T12:00:00');

  it('interval → period seconds', () => {
    expect(estimateNextRunSec({ mode: 'interval', every: 15, unit: 'minutes' }, now)).toBe(900);
    expect(estimateNextRunSec({ mode: 'interval', every: 2, unit: 'hours' }, now)).toBe(7200);
  });

  it('future start date wins over period', () => {
    expect(
      estimateNextRunSec(
        { mode: 'interval', every: 15, unit: 'minutes', startDate: '2026-08-05', startTime: '13:00' },
        now,
      ),
    ).toBe(3600);
  });

  it('past start date falls back to period', () => {
    expect(
      estimateNextRunSec(
        { mode: 'interval', every: 15, unit: 'minutes', startDate: '2026-08-04', startTime: '13:00' },
        now,
      ),
    ).toBe(900);
  });

  it('cron delegates to the estimate', () => {
    expect(estimateNextRunSec({ mode: 'cron', expr: '*/5 * * * *' }, now)).toBe(300);
  });
});
