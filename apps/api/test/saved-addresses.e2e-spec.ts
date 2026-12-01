import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppAuthGuard } from '../src/app-auth/app-auth.guard.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { SavedAddressesController } from '../src/saved-addresses/saved-addresses.controller.js';
import { SavedAddressesService } from '../src/saved-addresses/saved-addresses.service.js';

describe('direcciones privadas HTTP', () => {
  let app: INestApplication;
  let first: string;
  let second: string;
  const rows: Array<Record<string, unknown>> = [];
  const prisma = {
    $transaction: async (callback: (tx: unknown) => unknown) =>
      callback(prisma),
    appIdentity: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
        status: 'ACTIVE',
        phoneVerifiedAt: new Date(),
        email: 'user@example.test',
        clientAccount: { id: where.id },
      })),
    },
    savedAddress: {
      count: vi.fn(
        async ({ where }: { where: { clientId: string } }) =>
          rows.filter((row) => row.clientId === where.clientId).length,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row: Record<string, unknown> = { id: randomUUID(), ...data };
        rows.push(row);
        const { clientId: _clientId, ...publicRow } = row;
        return publicRow;
      }),
      findMany: vi.fn(async ({ where }: { where: { clientId: string } }) =>
        rows
          .filter((row) => row.clientId === where.clientId)
          .map(({ clientId: _clientId, ...row }) => row),
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; clientId: string };
          data: Record<string, unknown>;
        }) => {
          const row = rows.find(
            (item) => item.id === where.id && item.clientId === where.clientId,
          );
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
      findFirstOrThrow: vi.fn(
        async ({ where }: { where: { id: string; clientId: string } }) => {
          const row = rows.find(
            (item) => item.id === where.id && item.clientId === where.clientId,
          );
          if (!row) throw new Error('Not found');
          const { clientId: _clientId, ...result } = row;
          return result;
        },
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: { id: string; clientId: string } }) => {
          const index = rows.findIndex(
            (row) => row.id === where.id && row.clientId === where.clientId,
          );
          if (index < 0) return { count: 0 };
          rows.splice(index, 1);
          return { count: 1 };
        },
      ),
    },
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'saved-address-test-secret' })],
      controllers: [SavedAddressesController],
      providers: [
        SavedAddressesService,
        AppAuthGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    const jwt = module.get(JwtService);
    first = await jwt.signAsync(
      { sub: 'first', email: 'a@example.test', role: 'APP' },
      { expiresIn: '10m' },
    );
    second = await jwt.signAsync(
      { sub: 'second', email: 'b@example.test', role: 'APP' },
      { expiresIn: '10m' },
    );
  });
  afterAll(async () => app.close());

  it('exige sesión y rechaza campos ajenos o inválidos', async () => {
    await request(app.getHttpServer()).get('/saved-addresses').expect(401);
    await request(app.getHttpServer())
      .post('/saved-addresses')
      .set('Authorization', `Bearer ${first}`)
      .send({
        label: 'Casa',
        street: 'A',
        number: '1',
        city: 'Tandil',
        clientId: 'second',
      })
      .expect(400);
    await request(app.getHttpServer())
      .post('/saved-addresses')
      .set('Authorization', `Bearer ${first}`)
      .send({ label: ' ', street: 'A', number: '1', city: 'Tandil' })
      .expect(400);
  });

  it('mantiene aisladas las direcciones y devuelve 404 al borrar una ajena', async () => {
    const created = await request(app.getHttpServer())
      .post('/saved-addresses')
      .set('Authorization', `Bearer ${first}`)
      .send({ label: 'Casa', street: 'A', number: '1', city: 'Tandil' })
      .expect(201);
    expect(created.body).not.toHaveProperty('clientId');
    expect(created.headers['cache-control']).toBe('no-store');
    const otherList = await request(app.getHttpServer())
      .get('/saved-addresses')
      .set('Authorization', `Bearer ${second}`)
      .expect(200);
    expect(otherList.body).toEqual([]);
    expect(otherList.headers['cache-control']).toBe('no-store');
    await request(app.getHttpServer())
      .delete(`/saved-addresses/${created.body.id}`)
      .set('Authorization', `Bearer ${second}`)
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/saved-addresses/${created.body.id}`)
      .set('Authorization', `Bearer ${first}`)
      .expect(204);
  });

  it('permite editar una dirección propia y rechaza direcciones ajenas y campos extra', async () => {
    const created = await request(app.getHttpServer())
      .post('/saved-addresses')
      .set('Authorization', `Bearer ${first}`)
      .send({ label: 'Casa', street: 'A', number: '1', city: 'Tandil' })
      .expect(201);
    const input = {
      label: 'Familiar',
      street: 'B',
      number: '2',
      city: 'Tandil',
    };
    await request(app.getHttpServer())
      .put(`/saved-addresses/${created.body.id}`)
      .set('Authorization', `Bearer ${second}`)
      .send(input)
      .expect(404);
    await request(app.getHttpServer())
      .put(`/saved-addresses/${created.body.id}`)
      .set('Authorization', `Bearer ${first}`)
      .send({ ...input, clientId: 'second' })
      .expect(400);
    const updated = await request(app.getHttpServer())
      .put(`/saved-addresses/${created.body.id}`)
      .set('Authorization', `Bearer ${first}`)
      .send(input)
      .expect(200);
    expect(updated.body).toMatchObject(input);
    expect(updated.body).not.toHaveProperty('clientId');
  });
});
