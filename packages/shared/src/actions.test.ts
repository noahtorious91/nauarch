import { describe, expect, it } from 'vitest';
import { actionTransition } from './actions.js';
import { AGENT_STATUS_KEYS } from './catalogs.js';

describe('actionTransition', () => {
  it('wake is valid only from idle, scheduled, paused', () => {
    expect(actionTransition('idle', 'wake')).toBe('active');
    expect(actionTransition('scheduled', 'wake')).toBe('active');
    expect(actionTransition('paused', 'wake')).toBe('active');
    expect(actionTransition('active', 'wake')).toBeNull();
    expect(actionTransition('unhealthy', 'wake')).toBeNull();
  });

  it('pause works from anything except paused', () => {
    for (const s of AGENT_STATUS_KEYS) {
      expect(actionTransition(s, 'pause')).toBe(s === 'paused' ? null : 'paused');
    }
  });

  it('restart and kill are valid from any status', () => {
    for (const s of AGENT_STATUS_KEYS) {
      expect(actionTransition(s, 'restart')).toBe('active');
      expect(actionTransition(s, 'kill')).toBe('unhealthy');
    }
  });

  it('stop only stops active runs', () => {
    expect(actionTransition('active', 'stop')).toBe('idle');
    for (const s of AGENT_STATUS_KEYS.filter((s) => s !== 'active')) {
      expect(actionTransition(s, 'stop')).toBeNull();
    }
  });
});
