import { describe, expect, it } from 'vitest';
import { APP_DISPLAY_NAME, APP_NAME, APP_VERSION } from './index.js';

describe('shared placeholder exports', () => {
  it('exposes app identity constants', () => {
    expect(APP_NAME).toBe('nauarch');
    expect(APP_DISPLAY_NAME).toBe('FLEETCTL');
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
