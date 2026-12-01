import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { SavedAddressesService } from '../../src/saved-addresses/saved-addresses.service.js';

const expectedUrl = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test';
if (process.env.DATABASE_URL !== expectedUrl) throw new Error('DATABASE_URL debe apuntar exclusivamente a la base descartable de pruebas.');
const prisma = new PrismaService(new ConfigService({ DATABASE_URL: expectedUrl }));
const service = new SavedAddressesService(prisma);
const identityA = randomUUID();
const identityB = randomUUID();

beforeAll(async () => {
  await prisma.$connect();
  for (const [index, id] of [identityA, identityB].entries()) {
    await prisma.appIdentity.create({ data: { id, email: `${id}@example.test`, phone: `+54${index}${id.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`, passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { create: {} } } });
  }
});
afterAll(async () => prisma.$disconnect());

describe('PostgreSQL aislado: direcciones', () => {
  it('guarda y elimina solo las direcciones del titular', async () => {
    const saved = await service.create(identityA, { label: 'Casa', street: 'Calle', number: '1', city: 'Tandil' });
    expect(await service.list(identityB)).toEqual([]);
    await expect(service.remove(identityB, saved.id)).rejects.toMatchObject({ status: 404 });
    expect((await service.list(identityA)).map((row) => row.id)).toContain(saved.id);
    await service.remove(identityA, saved.id);
    expect(await service.list(identityA)).toEqual([]);
  });
  it('no supera el límite ante creaciones simultáneas', async () => {
    const client = await prisma.clientAccount.findUniqueOrThrow({ where: { identityId: identityB } });
    await prisma.savedAddress.createMany({ data: Array.from({ length: 49 }, (_, index) => ({ clientId: client.id, label: `Prueba ${index}`, street: 'Calle', number: '1', city: 'Tandil' })) });
    const input = { label: 'Otra', street: 'Calle', number: '2', city: 'Tandil' };
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => service.create(identityB, input)));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.savedAddress.count({ where: { clientId: client.id } })).toBe(50);
  });
  it('rechaza consulta y eliminación después de suspender la identidad', async () => {
    const saved = await service.create(identityA, { label: 'Temporal', street: 'Calle', number: '3', city: 'Tandil' });
    await prisma.appIdentity.update({ where: { id: identityA }, data: { status: 'SUSPENDED' } });
    await expect(service.list(identityA)).rejects.toMatchObject({ status: 401 });
    await expect(service.remove(identityA, saved.id)).rejects.toMatchObject({ status: 401 });
  });
});
