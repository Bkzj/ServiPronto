import { BadRequestException } from '@nestjs/common';

export type PublicationConsent = { confirmed: true; version: string };

/** Valida una aceptación explícita contra la versión vigente provista por servidor. */
export function validatePublicationConsent(payload: unknown, currentVersion: string): PublicationConsent {
  if (!currentVersion.trim() || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new BadRequestException('Confirmación inválida');
  }
  const value = payload as Record<string, unknown>;
  if (Object.keys(value).length !== 2 || value.confirmed !== true || value.version !== currentVersion) {
    throw new BadRequestException('Revisá y confirmá la versión vigente');
  }
  return { confirmed: true, version: currentVersion };
}
