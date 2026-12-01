export type OpportunityEligibility = {
  approved: boolean;
  identityActive: boolean;
  phoneVerified: boolean;
  categoryEnabled: boolean;
  categoryId: string;
  providerCategoryId: string | null;
  status: string;
  published: boolean;
  consentVersion: string | null;
  consentActorId: string | null;
  requestOwnerId: string;
  modality: string;
  requestCity: string | null;
  providerCity: string | null;
  categoryAllowsOnline: boolean;
};

/** Regla aislada; no concede acceso ni sustituye controles transaccionales. */
export function isOpportunityEligible(value: OpportunityEligibility): boolean {
  if (!value.approved || !value.identityActive || !value.phoneVerified ||
      !value.categoryEnabled || !value.published || value.status !== 'SUBMITTED' ||
      !value.consentVersion?.trim() || !value.requestOwnerId.trim() ||
      value.consentActorId !== value.requestOwnerId || !value.categoryId.trim() ||
      value.categoryId !== value.providerCategoryId) return false;
  if (value.modality === 'ONLINE') return value.categoryAllowsOnline;
  if (value.modality !== 'AT_HOME') return false;
  const normalize = (city: string | null) => city?.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es-AR') ?? '';
  const requestCity = normalize(value.requestCity);
  return requestCity.length > 0 && requestCity === normalize(value.providerCity);
}
