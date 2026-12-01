import { describe, expect, it, vi } from 'vitest';
import { ProviderOnboardingService } from './provider-onboarding.service.js';
import type { PrismaService } from '../database/prisma.service.js';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProviderDraftDto } from './provider-onboarding.dto.js';
import { Prisma } from '@prisma/client';

describe('ProviderOnboardingService', () => {
  it('no expone campos internos agregados al modelo del proveedor', async () => {
    const prisma = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), email: 'a@example.test', phone: '+5492494000000' }) },
      providerAccount: { findUnique: vi.fn().mockResolvedValue({ id: 'p', identityId: 'identity', status: 'INCOMPLETE', internalNote: 'secreto', reviewDecisions: [] }) },
    };
    const profile = await new ProviderOnboardingService(prisma as unknown as PrismaService).get('identity');
    expect(profile).not.toHaveProperty('internalNote');
    expect(profile).not.toHaveProperty('identityId');
    expect(profile).toMatchObject({ id: 'p', status: 'INCOMPLETE' });
  });
  it('informa conflicto recuperable cuando un envío concurrente no puede completarse', async () => {
    const transaction = vi.fn().mockRejectedValue(new Prisma.PrismaClientKnownRequestError('conflicto', { code: 'P2034', clientVersion: 'test' }));
    const service = new ProviderOnboardingService({ $transaction: transaction } as unknown as PrismaService);
    await expect(service.submit('identity')).rejects.toMatchObject({ status: 409 });
  });
  it('rechaza valores nulos explícitos sin intentar persistirlos', async () => {
    for (const field of ['tasks', 'firstName', 'coverage', 'categoryId', 'indicativePrice']) {
      const dto = plainToInstance(ProviderDraftDto, { [field]: null });
      expect(await validate(dto)).not.toHaveLength(0);
    }
  });
  it('impide enviar una categoría deshabilitada sin crear una presentación', async () => {
    const create = vi.fn();
    const tx = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date() }) },
      providerAccount: { findUnique: vi.fn().mockResolvedValue({ status: 'INCOMPLETE', initialCategory: { enabled: false } }) },
      providerPresentation: { create },
    };
    const prisma = { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) };
    const service = new ProviderOnboardingService(prisma as unknown as PrismaService);
    await expect(service.submit('identity')).rejects.toMatchObject({ status: 400 });
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    { tasks: ['  '], coverage: { city: 'Tandil' } },
    { tasks: ['Reparación'], coverage: { city: '  ' } },
    { tasks: ['Reparación'], coverage: { city: 'Tandil' }, indicativePrice: -1 },
    { tasks: ['Reparación'], coverage: { city: 'Tandil' }, indicativePrice: Number.NaN },
  ])('rechaza datos mínimos inválidos ya guardados antes de enviar', async (invalid) => {
    const create = vi.fn();
    const tx = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date() }) },
      providerAccount: { findUnique: vi.fn().mockResolvedValue({ status: 'INCOMPLETE', initialCategory: { enabled: true }, firstName: 'Ana', lastName: 'Pérez', modality: 'domicilio', availability: 'Lunes', experience: 'Experiencia', indicativePrice: 0, hourlyRate: null, ...invalid }) },
      providerPresentation: { create },
    };
    const service = new ProviderOnboardingService({ $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    await expect(service.submit('identity')).rejects.toMatchObject({ status: 400 });
    expect(create).not.toHaveBeenCalled();
  });

  it('rechaza identidades sin verificación telefónica', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: null }) } };
    const prisma = { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) };
    const service = new ProviderOnboardingService(prisma as unknown as PrismaService);
    await expect(service.save('identity', { firstName: 'Ana' })).rejects.toMatchObject({ status: 401 });
  });

  it('impide reenviar un proveedor suspendido', async () => {
    const create = vi.fn();
    const tx = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date() }) },
      providerAccount: { findUnique: vi.fn().mockResolvedValue({ status: 'SUSPENDED' }) },
      providerPresentation: { create },
    };
    const service = new ProviderOnboardingService({ $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    await expect(service.submit('identity')).rejects.toMatchObject({ status: 409 });
    expect(create).not.toHaveBeenCalled();
  });
});
