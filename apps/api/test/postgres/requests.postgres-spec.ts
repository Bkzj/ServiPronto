import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { ServiceRequestService } from '../../src/service-requests/service-request.service.js';
import { SavedAddressesService } from '../../src/saved-addresses/saved-addresses.service.js';
import { OpportunityService } from '../../src/opportunities/opportunity.service.js';

// El destino es fijo para impedir ejecutar pruebas contra una base real.
const expectedUrl = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test';
if (process.env.DATABASE_URL !== expectedUrl) {
  throw new Error('DATABASE_URL debe apuntar exclusivamente a la base descartable de pruebas.');
}
const prisma = new PrismaService(new ConfigService({ DATABASE_URL: expectedUrl }));
const service = new ServiceRequestService(prisma);
const identityId = randomUUID();
const clientId = randomUUID();
const categoryId = randomUUID();
const otherIdentityId = randomUUID();
const otherClientId = randomUUID();
const providerIdentityId = randomUUID();
const key = randomUUID();
const input = {
  categoryId, description: 'Pérdida de agua de prueba', timing: 'URGENT' as const,
  modality: 'AT_HOME' as const, address: { street: 'Calle', number: '1', city: 'Tandil' },
};

beforeAll(async () => {
  await prisma.$connect();
  await prisma.appIdentity.create({ data: {
    id: identityId, email: `${identityId}@example.test`, phone: `+549${identityId.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
    passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(),
  } });
  await prisma.clientAccount.create({ data: {
    id: clientId, identityId, firstName: 'Prueba', lastName: 'Aislada', birthDate: new Date('1990-01-01'),
    address: { street: 'Calle', number: '1', city: 'Tandil' }, isComplete: true,
  } });
  await prisma.appIdentity.create({ data: {
    id: otherIdentityId, email: `${otherIdentityId}@example.test`, phone: `+548${otherIdentityId.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
    passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(),
  } });
  await prisma.clientAccount.create({ data: { id: otherClientId, identityId: otherIdentityId, firstName: 'Otra', lastName: 'Persona', birthDate: new Date('1990-01-01'), address: { street: 'Calle', number: '1', city: 'Tandil' }, isComplete: true } });
  await prisma.serviceCategory.create({ data: { id: categoryId, name: 'Prueba', slug: `test-${categoryId}`, enabled: true, opportunitiesEnabled: true } });
  await prisma.appIdentity.create({ data: { id: providerIdentityId, email: `${providerIdentityId}@example.test`, phone: `+547${providerIdentityId.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`, passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { create: { status: 'APPROVED', initialCategoryId: categoryId, coverage: { city: 'Tandil' } } } } });
});
afterAll(async () => { await prisma.$disconnect(); });

describe('PostgreSQL aislado: solicitudes', () => {
  it('impide difusión de una categoría sin autorización específica', async () => {
    const category = await prisma.serviceCategory.create({ data: { name: 'Privada', slug: `private-${randomUUID()}`, enabled: true } });
    expect(category.opportunitiesEnabled).toBe(false);
    const request = await service.create(identityId, randomUUID(), { ...input, categoryId: category.id });
    const opportunities = new OpportunityService(prisma, new ConfigService({ JWT_SECRET: 'test-secret-with-at-least-32-characters' }));
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    await prisma.providerAccount.update({ where: { identityId: providerIdentityId }, data: { initialCategoryId: category.id } });
    try {
      await expect(opportunities.expressInterest(providerIdentityId, request.id)).rejects.toMatchObject({ status: 404 });
      await prisma.serviceCategory.update({ where: { id: category.id }, data: { opportunitiesEnabled: true } });
      await expect(opportunities.expressInterest(providerIdentityId, request.id)).resolves.toHaveProperty('id');
    } finally {
      await prisma.providerAccount.update({ where: { identityId: providerIdentityId }, data: { initialCategoryId: categoryId } });
    }
  });
  it('editar una dirección no cambia la copia en la solicitud anterior', async () => {
    const addresses = new SavedAddressesService(prisma);
    const address = await addresses.create(identityId, { label: 'Casa', street: 'Original', number: '1', city: 'Tandil' });
    const request = await service.create(identityId, randomUUID(), { ...input, address: undefined, savedAddressId: address.id });
    await addresses.update(identityId, address.id, { label: 'Casa', street: 'Nueva', number: '2', city: 'Tandil' });
    const detail = await service.detail(identityId, request.id);
    expect(detail.address).toEqual({ street: 'Original', number: '1', city: 'Tandil' });
  });
  it('lista oportunidades paginadas sin información privada y excluye solicitudes sin consentimiento', async () => {
    const opportunities = new OpportunityService(prisma, new ConfigService({ JWT_SECRET: 'test-secret-with-at-least-32-characters' }));
    const first = await service.create(identityId, randomUUID(), input);
    const second = await service.create(identityId, randomUUID(), input);
    const privateRequest = await service.create(identityId, randomUUID(), input);
    await opportunities.publish(identityId, first.id, { confirmed: true, version: 'v1' });
    await opportunities.publish(identityId, second.id, { confirmed: true, version: 'v1' });
    const page = await opportunities.listOpportunities(providerIdentityId, 1);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).not.toHaveProperty('description');
    expect(page.items[0]).not.toHaveProperty('address');
    expect(page.nextCursor).not.toBeNull();
    const next = await opportunities.listOpportunities(providerIdentityId, 1, page.nextCursor!);
    expect(next.items[0].id).not.toBe(page.items[0].id);
    expect([...page.items, ...next.items].map((item) => item.id)).not.toContain(privateRequest.id);
  });
  it('resuelve envíos simultáneos de la misma clave sin duplicar', async () => {
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => service.create(identityId, key, input)));
    const successful = results.filter((r) => r.status === 'fulfilled');
    expect(successful.length).toBeGreaterThan(0);
    expect(await prisma.serviceRequest.count({ where: { clientId, idempotencyKey: key } })).toBe(1);
    const retried = await service.create(identityId, key, input);
    expect(successful.every((r) => r.status === 'fulfilled' && r.value.id === retried.id)).toBe(true);
  });

  it('retira concurrentemente con un solo evento y rechaza actor ajeno', async () => {
    const request = await service.create(identityId, key, input);
    await Promise.allSettled(Array.from({ length: 4 }, () => service.withdraw(identityId, request.id)));
    const final = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(final.status).toBe('WITHDRAWN');
    expect(await prisma.serviceRequestEvent.count({ where: { requestId: request.id, type: 'WITHDRAWN' } })).toBe(1);
    await expect(prisma.serviceRequestEvent.create({ data: { requestId: request.id, actorId: otherClientId, type: 'OTHER' } })).rejects.toThrow();
  });

  it('copia dirección propia y recupera el mismo envío después de eliminarla', async () => {
    const address = await prisma.savedAddress.create({ data: { clientId, label: 'Casa', street: 'Calle', number: '3', city: 'Tandil', instructions: 'Timbre' } });
    const newKey = randomUUID();
    const fromSaved = { ...input, address: undefined, savedAddressId: address.id };
    await expect(service.create(otherIdentityId, randomUUID(), fromSaved)).rejects.toMatchObject({ status: 404 });
    const created = await service.create(identityId, newKey, fromSaved);
    await prisma.savedAddress.delete({ where: { id: address.id } });
    const repeated = await service.create(identityId, newKey, fromSaved);
    expect(repeated).toMatchObject({ id: created.id, address: { street: 'Calle', number: '3', city: 'Tandil' }, arrivalInstructions: 'Timbre' });
  });
  it('creación y eliminación simultáneas nunca dejan una copia parcial', async () => {
    const address = await prisma.savedAddress.create({ data: { clientId, label: 'Familiar', street: 'Pasaje', number: '7', city: 'Tandil', instructions: 'Portón' } });
    const newKey = randomUUID();
    const fromSaved = { ...input, address: undefined, savedAddressId: address.id };
    const [created] = await Promise.allSettled([service.create(identityId, newKey, fromSaved), prisma.savedAddress.delete({ where: { id: address.id } })]);
    const rows = await prisma.serviceRequest.findMany({ where: { clientId, idempotencyKey: newKey } });
    if (created.status === 'fulfilled') {
      expect(rows).toHaveLength(1);
      expect(rows[0].address).toEqual({ street: 'Pasaje', number: '7', city: 'Tandil' });
      expect(rows[0].arrivalInstructions).toBe('Portón');
    } else {
      expect([404, 409]).toContain((created.reason as { status: number }).status);
      expect(rows).toHaveLength(0);
    }
  });
  it('interés y retiro concurrentes no producen una solicitud retirada con interés', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    await Promise.allSettled([service.withdraw(identityId, request.id), opportunities.expressInterest(providerIdentityId, request.id)]);
    const result = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: request.id }, include: { interests: true } });
    expect(result.status === 'WITHDRAWN' && result.interests.length > 0).toBe(false);
  });
  it('revocación e interés concurrentes no dejan una publicación revocada con interés', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    await Promise.allSettled([opportunities.revoke(identityId, request.id), opportunities.expressInterest(providerIdentityId, request.id)]);
    const result = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: request.id }, include: { interests: true } });
    expect(!result.published && result.interests.length > 0).toBe(false);
  });
  it('el proveedor suspendido no puede expresar interés después de la suspensión', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    await prisma.providerAccount.update({ where: { identityId: providerIdentityId }, data: { status: 'SUSPENDED' } });
    try {
      await expect(opportunities.expressInterest(providerIdentityId, request.id)).rejects.toMatchObject({ status: 403 });
      expect(await prisma.providerInterest.count({ where: { requestId: request.id } })).toBe(0);
    } finally {
      await prisma.providerAccount.update({ where: { identityId: providerIdentityId }, data: { status: 'APPROVED' } });
    }
  });
  it('ordena eventos de publicación por secuencia incluso con la misma fecha', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    const instant = new Date('2026-01-01T00:00:00.000Z');
    await prisma.requestPublicationEvent.updateMany({ where: { requestId: request.id }, data: { createdAt: instant } });
    await prisma.requestPublicationEvent.create({ data: { requestId: request.id, clientId, kind: 'REVOKED', version: 'v1', createdAt: instant } });
    await expect(opportunities.expressInterest(providerIdentityId, request.id)).rejects.toMatchObject({ status: 404 });
  });
  it('la suspensión concurrente impide nuevos intereses una vez confirmada', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const subsequent = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    await opportunities.publish(identityId, subsequent.id, { confirmed: true, version: 'v1' });
    try {
      const results = await Promise.allSettled([
        prisma.providerAccount.update({ where: { identityId: providerIdentityId }, data: { status: 'SUSPENDED' } }),
        opportunities.expressInterest(providerIdentityId, request.id),
      ]);
      expect(results[0].status).toBe('fulfilled');
      await expect(opportunities.expressInterest(providerIdentityId, subsequent.id)).rejects.toMatchObject({ status: 403 });
      expect(await prisma.providerInterest.count({ where: { requestId: subsequent.id } })).toBe(0);
    } finally {
      await prisma.providerAccount.update({ where: { identityId: providerIdentityId }, data: { status: 'APPROVED' } });
    }
  });
  it('la inhabilitación concurrente impide nuevos intereses una vez confirmada', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const subsequent = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    await opportunities.publish(identityId, subsequent.id, { confirmed: true, version: 'v1' });
    try {
      const results = await Promise.allSettled([
        prisma.serviceCategory.update({ where: { id: categoryId }, data: { opportunitiesEnabled: false } }),
        opportunities.expressInterest(providerIdentityId, request.id),
      ]);
      expect(results[0].status).toBe('fulfilled');
      await expect(opportunities.expressInterest(providerIdentityId, subsequent.id)).rejects.toMatchObject({ status: 404 });
      expect(await prisma.providerInterest.count({ where: { requestId: subsequent.id } })).toBe(0);
    } finally {
      await prisma.serviceCategory.update({ where: { id: categoryId }, data: { opportunitiesEnabled: true } });
    }
  });
  it('exige consentimiento y conserva un único interés frente a reintentos', async () => {
    const request = await service.create(identityId, randomUUID(), input);
    const opportunities = new OpportunityService(prisma);
    await expect(opportunities.expressInterest(providerIdentityId, request.id)).rejects.toMatchObject({ status: 404 });
    await opportunities.publish(identityId, request.id, { confirmed: true, version: 'v1' });
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => opportunities.expressInterest(providerIdentityId, request.id)));
    expect(results.some((result) => result.status === 'fulfilled')).toBe(true);
    expect(await prisma.providerInterest.count({ where: { requestId: request.id } })).toBe(1);
    await expect(opportunities.revoke(identityId, request.id)).rejects.toMatchObject({ status: 409 });
    await expect(service.withdraw(identityId, request.id)).rejects.toMatchObject({ status: 409 });
  });
});
