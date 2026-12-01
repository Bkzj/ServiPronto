import { describe, expect, it, vi } from 'vitest';
import { validateRequest } from './service-request.validation.js';
import { ServiceRequestService } from './service-request.service.js';
import type { PrismaService } from '../database/prisma.service.js';
import { createHash } from 'node:crypto';

describe('validación de solicitudes', () => {
  const base = { categoryId: 'a', description: 'Pierde agua', timing: 'URGENT' as const, modality: 'AT_HOME' as const, address: { street: 'Belgrano', number: '20', city: 'Tandil' } };
  it('acepta solicitud urgente a domicilio', () => expect(validateRequest(base, 'plomeria')).toBeDefined());
  it('rechaza una clase online urgente', () => expect(() => validateRequest({ ...base, modality: 'ONLINE', address: undefined }, 'clases-particulares')).toThrow());
  it('rechaza dirección en modalidad online', () => expect(() => validateRequest({ ...base, timing: 'SCHEDULED', modality: 'ONLINE' }, 'clases-particulares')).toThrow());
  it('rechaza fechas calendario inexistentes que JavaScript normaliza', () => {
    expect(() => validateRequest({ ...base, timing: 'SCHEDULED', scheduledStart: '2099-02-29T10:00:00Z', scheduledEnd: '2099-03-02T10:00:00Z', timeZone: 'America/Argentina/Buenos_Aires' }, 'plomeria')).toThrow();
  });
});

describe('aislamiento de solicitudes', () => {
  const identity = { status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { id: 'owner', isComplete: true, firstName: 'Ana', lastName: 'López', birthDate: new Date('1990-01-01'), address: { street: 'A', number: '1', city: 'Tandil' } } };
  it('copia una dirección guardada propia y preserva el reintento tras su eliminación', async () => {
    let saved: Record<string, unknown> | null = null;
    const findAddress = vi.fn().mockResolvedValueOnce({ street: 'Calle', number: '1', city: 'Tandil', instructions: 'Timbre' }).mockResolvedValue(null);
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceCategory: { findUnique: vi.fn().mockResolvedValue({ enabled: true, slug: 'plomeria' }) }, savedAddress: { findFirst: findAddress }, serviceRequest: { findUnique: vi.fn(async () => saved), create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { saved = { id: 'request', ...data }; return saved; }) } };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    const input = { categoryId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', description: 'Agua', timing: 'URGENT' as const, modality: 'AT_HOME' as const, savedAddressId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' };
    const first = await service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', input);
    expect(first).toMatchObject({ address: { street: 'Calle', number: '1', city: 'Tandil' }, arrivalInstructions: 'Timbre' });
    expect(findAddress).toHaveBeenCalledWith(expect.objectContaining({ where: { id: input.savedAddressId, clientId: 'owner' } }));
    await expect(service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', input)).resolves.toMatchObject({ id: 'request' });
    await expect(service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', { ...input, savedAddressId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' })).rejects.toMatchObject({ status: 409 });
    expect(findAddress).toHaveBeenCalledTimes(1);
  });
  it('rechaza una dirección ajena y la mezcla con domicilio manual', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceCategory: { findUnique: vi.fn().mockResolvedValue({ enabled: true, slug: 'plomeria' }) }, savedAddress: { findFirst: vi.fn().mockResolvedValue(null) }, serviceRequest: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() } };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    const input = { categoryId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', description: 'Agua', timing: 'URGENT' as const, modality: 'AT_HOME' as const, savedAddressId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' };
    await expect(service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', input)).rejects.toMatchObject({ status: 404 });
    await expect(service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', { ...input, address: { street: 'A', number: '1', city: 'Tandil' } })).rejects.toMatchObject({ status: 400 });
    expect(tx.serviceRequest.create).not.toHaveBeenCalled();
  });
  it('rechaza dirección guardada en modalidad online', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceCategory: { findUnique: vi.fn().mockResolvedValue({ enabled: true, slug: 'clases-particulares' }) }, savedAddress: { findFirst: vi.fn() }, serviceRequest: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() } };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    await expect(service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', { categoryId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', description: 'Clase', timing: 'SCHEDULED', modality: 'ONLINE', savedAddressId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' })).rejects.toMatchObject({ status: 400 });
    expect(tx.savedAddress.findFirst).not.toHaveBeenCalled();
  });
  it('conserva la huella de una solicitud manual creada antes de esta función', async () => {
    const input = { categoryId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', description: 'Agua', timing: 'URGENT' as const, modality: 'AT_HOME' as const, address: { street: 'Calle', number: '1', city: 'Tandil' } };
    const previousNormalized = { ...input, scheduledStart: null, scheduledEnd: null, timeZone: null, arrivalInstructions: null, recipientName: null, recipientContact: null };
    // El orden es parte del contrato de huella usado por la versión anterior.
    const legacyHash = createHash('sha256').update(JSON.stringify({ categoryId: previousNormalized.categoryId, description: previousNormalized.description, timing: previousNormalized.timing, modality: previousNormalized.modality, scheduledStart: null, scheduledEnd: null, timeZone: null, address: previousNormalized.address, arrivalInstructions: null, recipientName: null, recipientContact: null })).digest('hex');
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceRequest: { findUnique: vi.fn().mockResolvedValue({ id: 'request', requestHash: legacyHash }) } };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    await expect(service.create('identity', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', input)).resolves.toMatchObject({ id: 'request' });
  });
  it('no revela una solicitud de otro titular', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const prisma = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceRequest: { findFirst } };
    const service = new ServiceRequestService(prisma as unknown as PrismaService);
    await expect(service.detail('identity', 'other-request')).rejects.toMatchObject({ status: 404 });
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 'other-request', clientId: 'owner' } });
  });
  it('no expone columnas internas futuras en el detalle', async () => {
    const row = { id: 'request', clientId: 'owner', idempotencyKey: 'key', requestHash: 'hash', internalNote: 'privado', description: 'Agua', status: 'SUBMITTED' };
    const prisma = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceRequest: { findFirst: vi.fn().mockResolvedValue(row) } };
    const result = await new ServiceRequestService(prisma as unknown as PrismaService).detail('identity', 'request');
    expect(result).not.toHaveProperty('internalNote');
    expect(result).not.toHaveProperty('clientId');
    expect(result).toMatchObject({ id: 'request', description: 'Agua' });
  });
  it('rechaza identidad suspendida aun con token existente', async () => {
    const prisma = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ ...identity, status: 'SUSPENDED' }) } };
    const service = new ServiceRequestService(prisma as unknown as PrismaService);
    await expect(service.detail('identity', 'request')).rejects.toMatchObject({ status: 401 });
  });
  it('usa una clave idempotente UUID sin distinguir mayúsculas', async () => {
    const findUnique = vi.fn().mockResolvedValue({ requestHash: 'not-the-same' });
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceRequest: { findUnique } };
    const prisma = { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) };
    const service = new ServiceRequestService(prisma as unknown as PrismaService);
    const key = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
    await expect(service.create('identity', key, { categoryId: 'a', description: 'Agua', timing: 'URGENT', modality: 'AT_HOME', address: { street: 'A', number: '1', city: 'Tandil' } })).rejects.toMatchObject({ status: 409 });
    expect(findUnique).toHaveBeenCalledWith({ where: { clientId_idempotencyKey: { clientId: 'owner', idempotencyKey: key.toLowerCase() } } });
  });
  it('considera igual la categoría UUID en mayúsculas al reintentar', async () => {
    let stored: Record<string, unknown> | null = null;
    const tx = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) },
      serviceCategory: { findUnique: vi.fn().mockResolvedValue({ enabled: true, slug: 'plomeria' }) },
      serviceRequest: {
        findUnique: vi.fn(async () => stored),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { stored = { id: 'request', ...data }; return stored; }),
      },
    };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    const key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const input = { categoryId: 'BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB', description: 'Agua', timing: 'URGENT' as const, modality: 'AT_HOME' as const, address: { street: 'A', number: '1', city: 'Tandil' } };
    await service.create('identity', key, input);
    await expect(service.create('identity', key, { ...input, categoryId: input.categoryId.toLowerCase() })).resolves.toMatchObject({ id: 'request' });
    expect(tx.serviceRequest.create).toHaveBeenCalledTimes(1);
  });
  it('retira una solicitud propia una sola vez y registra el evento', async () => {
    let status = 'SUBMITTED';
    const create = vi.fn().mockResolvedValue({});
    const tx = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) },
      $queryRaw: vi.fn(),
      providerInterest: { count: vi.fn().mockResolvedValue(0) },
      serviceRequest: {
        updateMany: vi.fn(async () => { if (status === 'SUBMITTED') { status = 'WITHDRAWN'; return { count: 1 }; } return { count: 0 }; }),
        findFirst: vi.fn(async () => ({ id: 'request', clientId: 'owner', status, withdrawnAt: new Date() })),
      },
      serviceRequestEvent: { create },
    };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) };
    const service = new ServiceRequestService(prisma as unknown as PrismaService);
    expect(await service.withdraw('identity', 'request')).toMatchObject({ status: 'WITHDRAWN' });
    expect(await service.withdraw('identity', 'request')).toMatchObject({ status: 'WITHDRAWN' });
    expect(create).toHaveBeenCalledTimes(1);
  });
  it('no revela ni registra el retiro de una solicitud ajena', async () => {
    const create = vi.fn();
    const tx = {
      appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) },
      $queryRaw: vi.fn(),
      providerInterest: { count: vi.fn().mockResolvedValue(0) },
      serviceRequest: { updateMany: vi.fn().mockResolvedValue({ count: 0 }), findFirst: vi.fn().mockResolvedValue(null) },
      serviceRequestEvent: { create },
    };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    await expect(service.withdraw('identity', 'other-request')).rejects.toMatchObject({ status: 404 });
    expect(create).not.toHaveBeenCalled();
    expect(tx.serviceRequest.updateMany).not.toHaveBeenCalled();
  });
  it('no retira una solicitud que ya tiene interés', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, $queryRaw: vi.fn(), providerInterest: { count: vi.fn().mockResolvedValue(1) }, serviceRequest: { findFirst: vi.fn().mockResolvedValue({ id: 'request', clientId: 'owner', status: 'SUBMITTED' }), updateMany: vi.fn() } };
    const service = new ServiceRequestService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService);
    await expect(service.withdraw('identity', 'request')).rejects.toMatchObject({ status: 409 });
    expect(tx.serviceRequest.updateMany).not.toHaveBeenCalled();
  });
});
