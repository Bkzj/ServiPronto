import { describe, expect, it } from 'vitest';
import { isOpportunityEligible } from './opportunity-policy.js';

describe('elegibilidad de oportunidades', () => {
  const base = { approved: true, identityActive: true, phoneVerified: true, categoryEnabled: true, categoryId: 'plomeria', providerCategoryId: 'plomeria', status: 'SUBMITTED', published: true, consentVersion: 'v1', consentActorId: 'cliente', requestOwnerId: 'cliente', modality: 'AT_HOME', requestCity: 'Tandil', providerCity: 'Tandil', categoryAllowsOnline: false } as const;

  it('exige consentimiento, estado y proveedor habilitado', () => {
    expect(isOpportunityEligible(base)).toBe(true);
    for (const change of [{ published: false }, { approved: false }, { identityActive: false }, { phoneVerified: false }, { categoryEnabled: false }, { status: 'WITHDRAWN' }, { providerCategoryId: 'otro' }]) {
      expect(isOpportunityEligible({ ...base, ...change })).toBe(false);
    }
  });

  it('exige ciudades conocidas e iguales para atención presencial', () => {
    expect(isOpportunityEligible({ ...base, requestCity: '  TANDIL  ', providerCity: 'tandil' })).toBe(true);
    expect(isOpportunityEligible({ ...base, requestCity: null })).toBe(false);
    expect(isOpportunityEligible({ ...base, providerCity: 'Azul' })).toBe(false);
  });

  it('solo permite online cuando la categoría lo admite', () => {
    expect(isOpportunityEligible({ ...base, modality: 'ONLINE', categoryAllowsOnline: false })).toBe(false);
    expect(isOpportunityEligible({ ...base, modality: 'ONLINE', requestCity: null, providerCity: null, categoryAllowsOnline: true })).toBe(true);
  });

  it('requiere evidencia de consentimiento del titular y categoría identificada', () => {
    expect(isOpportunityEligible({ ...base, consentVersion: null })).toBe(false);
    expect(isOpportunityEligible({ ...base, consentActorId: 'otro' })).toBe(false);
    expect(isOpportunityEligible({ ...base, categoryId: '', providerCategoryId: '' })).toBe(false);
  });
});
