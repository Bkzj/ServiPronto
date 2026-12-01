import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../database/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { OpportunityService } from './opportunity.service.js';

describe('publicación de solicitudes', () => {
  it('el proveedor solo consulta su propio interés, sin datos de solicitud', async () => {
    const findFirst = vi.fn().mockResolvedValue({ id: 'interest', createdAt: new Date('2026-10-29T12:00:00Z') });
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { id: 'provider', status: 'APPROVED' } }) }, providerInterest: { findFirst } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.getOwnInterest('identity', 'request')).resolves.toEqual({ id: 'interest', createdAt: new Date('2026-10-29T12:00:00Z') });
    expect(findFirst).toHaveBeenCalledWith({ where: { requestId: 'request', providerId: 'provider' }, select: { id: true, createdAt: true } });
  });
  it('no revela intereses ajenos y deniega proveedores suspendidos', async () => {
    const identity = { status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { id: 'provider', status: 'APPROVED' } };
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, providerInterest: { findFirst: vi.fn().mockResolvedValue(null) } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.getOwnInterest('identity', 'request')).rejects.toMatchObject({ status: 404 });
    tx.appIdentity.findUnique.mockResolvedValue({ ...identity, providerAccount: { ...identity.providerAccount, status: 'SUSPENDED' } });
    await expect(service.getOwnInterest('identity', 'request')).rejects.toMatchObject({ status: 403 });
    expect(tx.providerInterest.findFirst).toHaveBeenCalledTimes(1);
  });
  it('rechaza interés si la categoría no está autorizada para difundir', async () => {
    const request = { publicationEvents: [{ clientId: 'owner', kind: 'PUBLISHED', version: 'v1' }], id: 'request', clientId: 'owner', categoryId: 'cat', category: { enabled: true, opportunitiesEnabled: false, slug: 'plomeria' }, address: { city: 'Tandil' }, modality: 'AT_HOME', status: 'SUBMITTED', published: true, consentVersion: 'v1' };
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { id: 'provider', status: 'APPROVED', initialCategoryId: 'cat', coverage: { city: 'Tandil' } } }) }, $queryRaw: vi.fn(), serviceRequest: { findUnique: vi.fn().mockResolvedValue(request) }, requestPublicationEvent: { findFirst: vi.fn().mockResolvedValue({ clientId: 'owner', kind: 'PUBLISHED', version: 'v1' }) }, providerInterest: { upsert: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.expressInterest('identity', 'request')).rejects.toMatchObject({ status: 404 });
    expect(tx.providerInterest.upsert).not.toHaveBeenCalled();
  });
  it('rechaza interés si falta evidencia de publicación del titular', async () => {
    const request = { id: 'request', clientId: 'owner', categoryId: 'cat', publicationEvents: [], category: { enabled: true, opportunitiesEnabled: true, slug: 'plomeria' }, address: { city: 'Tandil' }, modality: 'AT_HOME', status: 'SUBMITTED', published: true, consentVersion: 'v1' };
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { id: 'provider', status: 'APPROVED', initialCategoryId: 'cat', coverage: { city: 'Tandil' } } }) }, $queryRaw: vi.fn(), serviceRequest: { findUnique: vi.fn().mockResolvedValue(request) }, requestPublicationEvent: { findFirst: vi.fn().mockResolvedValue(null) }, providerInterest: { upsert: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.expressInterest('identity', 'request')).rejects.toMatchObject({ status: 404 });
    expect(tx.providerInterest.upsert).not.toHaveBeenCalled();
  });
  it('rechaza solicitudes ajenas sin crear eventos', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { id: 'owner' } }) }, $queryRaw: vi.fn().mockResolvedValue([]), serviceRequest: { findFirst: vi.fn().mockResolvedValue(null) }, requestPublicationEvent: { create: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.publish('identity', 'request', { confirmed: true, version: 'v1' })).rejects.toMatchObject({ status: 404 });
    expect(tx.requestPublicationEvent.create).not.toHaveBeenCalled();
  });
  it('requiere consentimiento y registra el evento al publicar', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { id: 'owner' } }) }, $queryRaw: vi.fn().mockResolvedValue([]), serviceRequest: { findFirst: vi.fn().mockResolvedValue({ id: 'request', status: 'SUBMITTED', published: false, _count: { interests: 0 } }), update: vi.fn() }, requestPublicationEvent: { create: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.publish('identity', 'request', { confirmed: false, version: 'v1' })).rejects.toMatchObject({ status: 400 });
    await expect(service.publish('identity', 'request', { confirmed: true, version: 'v1' })).resolves.toEqual({ published: true });
    expect(tx.requestPublicationEvent.create).toHaveBeenCalledWith({ data: { requestId: 'request', clientId: 'owner', kind: 'PUBLISHED', version: 'v1' } });
  });
  it('rechaza revocación cuando ya existen intereses', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { id: 'owner' } }) }, $queryRaw: vi.fn().mockResolvedValue([]), serviceRequest: { findFirst: vi.fn().mockResolvedValue({ id: 'request', status: 'SUBMITTED', published: true, consentVersion: 'v1', _count: { interests: 1 } }), update: vi.fn() }, requestPublicationEvent: { create: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.revoke('identity', 'request')).rejects.toMatchObject({ status: 409 });
    expect(tx.requestPublicationEvent.create).not.toHaveBeenCalled();
  });
  it('rechaza interés de proveedores no aprobados', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { status: 'SUSPENDED' } }) }, $queryRaw: vi.fn(), providerInterest: { create: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.expressInterest('identity', 'request')).rejects.toMatchObject({ status: 403 });
    expect(tx.providerInterest.create).not.toHaveBeenCalled();
  });
  it('no permite consultar intereses de una solicitud ajena', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { id: 'owner' } }) }, serviceRequest: { findFirst: vi.fn().mockResolvedValue(null) }, providerInterest: { findMany: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.listInterests('identity', 'request')).rejects.toMatchObject({ status: 404 });
    expect(tx.providerInterest.findMany).not.toHaveBeenCalled();
  });
  it('no permite ver oportunidades a un proveedor suspendido', async () => {
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { status: 'SUSPENDED' } }) }, serviceRequest: { findMany: vi.fn() } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService);
    await expect(service.listOpportunities('identity', 20)).rejects.toMatchObject({ status: 403 });
    expect(tx.serviceRequest.findMany).not.toHaveBeenCalled();
  });
  it('omite datos privados y solicitudes sin consentimiento al listar', async () => {
    const identity = { status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { status: 'APPROVED', initialCategoryId: 'cat', coverage: { city: 'Tandil' } } };
    const request = { id: 'request', clientId: 'owner', categoryId: 'cat', category: { enabled: true, slug: 'plomeria', name: 'Plomería' }, address: { city: 'Tandil', street: 'Privada' }, description: 'Privado', modality: 'AT_HOME', timing: 'URGENT', status: 'SUBMITTED', published: true, consentVersion: 'v1', createdAt: new Date(), interests: [], publicationEvents: [{ clientId: 'owner', version: 'v1', kind: 'PUBLISHED' }] };
    const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceRequest: { findMany: vi.fn().mockResolvedValue([request]) } };
    const service = new OpportunityService({ $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) } as unknown as PrismaService, new ConfigService({ JWT_SECRET: 'test-secret-with-at-least-32-characters' }));
    const result = await service.listOpportunities('identity', 20);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).not.toHaveProperty('address');
    expect(result.items[0]).not.toHaveProperty('description');
    expect(result.items[0]).not.toHaveProperty('clientId');
  });
});
