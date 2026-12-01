import { describe, expect, it } from 'vitest';
import { validatePublicationConsent } from './publication-consent.js';

describe('confirmación de publicación', () => {
  it('exige confirmación explícita y la versión informada por el servidor', () => {
    expect(validatePublicationConsent({ confirmed: true, version: 'v1' }, 'v1')).toEqual({ confirmed: true, version: 'v1' });
    expect(() => validatePublicationConsent({ confirmed: false, version: 'v1' }, 'v1')).toThrow();
    expect(() => validatePublicationConsent({ confirmed: true, version: 'v0' }, 'v1')).toThrow();
  });

  it('rechaza campos inesperados, versiones vacías y datos ausentes', () => {
    for (const payload of [null, {}, { confirmed: true, version: '' }, { confirmed: true, version: 'v1', actorId: 'other' }]) {
      expect(() => validatePublicationConsent(payload, 'v1')).toThrow();
    }
    expect(() => validatePublicationConsent({ confirmed: true, version: '' }, '')).toThrow();
  });
});
