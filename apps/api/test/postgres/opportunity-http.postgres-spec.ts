import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { AppAuthGuard } from '../../src/app-auth/app-auth.guard.js';
import { PrismaService } from '../../src/database/prisma.service.js';
import { OpportunityAccessGuard } from '../../src/opportunities/opportunity-access.guard.js';
import { OpportunityController, SelectionController } from '../../src/opportunities/opportunity.controller.js';
import { JobController } from '../../src/opportunities/job.controller.js';
import { JobService } from '../../src/opportunities/job.service.js';
import { OpportunityService } from '../../src/opportunities/opportunity.service.js';
import { ServiceRequestController } from '../../src/service-requests/service-request.controller.js';
import { ServiceRequestService } from '../../src/service-requests/service-request.service.js';

const databaseUrl = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test';
if (process.env.DATABASE_URL !== databaseUrl) throw new Error('Solo se permite la base descartable de pruebas.');
const secret = 'isolated-opportunity-http-test-secret-12345';
const prisma = new PrismaService(new ConfigService({ DATABASE_URL: databaseUrl }));
const clientIdentity = randomUUID(), providerIdentity = randomUUID(), categoryId = randomUUID();
let app: INestApplication;
let clientToken: string;
let providerToken: string;

beforeAll(async () => {
  await prisma.$connect();
  await prisma.serviceCategory.create({ data: { id: categoryId, name: 'Prueba', slug: `http-${categoryId}`, enabled: true, opportunitiesEnabled: true } });
  await prisma.appIdentity.create({ data: { id: clientIdentity, email: `${clientIdentity}@example.test`, phone: `+546${clientIdentity.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`, passwordHash: 'test', status: 'ACTIVE', phoneVerifiedAt: new Date(), clientAccount: { create: { firstName: 'Ana', lastName: 'Prueba', birthDate: new Date('1990-01-01'), address: { street: 'Calle', number: '1', city: 'Tandil' }, isComplete: true } } } });
  await prisma.appIdentity.create({ data: { id: providerIdentity, email: `${providerIdentity}@example.test`, phone: `+545${providerIdentity.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`, passwordHash: 'test', status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { create: { status: 'APPROVED', initialCategoryId: categoryId, coverage: { city: 'Tandil' } } } } });
  const module = await Test.createTestingModule({ imports: [JwtModule.register({ secret })], controllers: [OpportunityController, ServiceRequestController, SelectionController, JobController], providers: [AppAuthGuard, OpportunityAccessGuard, OpportunityService, ServiceRequestService, JobService, { provide: PrismaService, useValue: prisma }, { provide: ConfigService, useValue: new ConfigService({ NODE_ENV: 'test', OPPORTUNITIES_TEST_ENABLED: 'true', JWT_SECRET: secret }) }] }).compile();
  app = module.createNestApplication();
  await app.init();
  const jwt = module.get(JwtService);
  clientToken = await jwt.signAsync({ sub: clientIdentity, email: 'client@example.test', role: 'APP' }, { expiresIn: '10m' });
  providerToken = await jwt.signAsync({ sub: providerIdentity, email: 'provider@example.test', role: 'APP' }, { expiresIn: '10m' });
});

it('confirma una sola elección concurrente y limita el trabajo a sus participantes', async () => {
  const api = request(app.getHttpServer());
  const owner = `Bearer ${clientToken}`, first = `Bearer ${providerToken}`;
  const otherIdentity = randomUUID();
  const other = await prisma.appIdentity.create({ data: {
    id: otherIdentity, email: `${otherIdentity}@example.test`, phone: `+549${otherIdentity.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
    passwordHash: 'test', status: 'ACTIVE', phoneVerifiedAt: new Date(), providerAccount: { create: {
      status: 'APPROVED', initialCategoryId: categoryId, coverage: { city: 'Tandil' },
    } },
  }, include: { providerAccount: true } });
  const second = `Bearer ${await app.get(JwtService).signAsync({ sub: otherIdentity, email: other.email, role: 'APP' }, { expiresIn: '10m' })}`;
  const provider = await prisma.providerAccount.findUniqueOrThrow({ where: { identityId: providerIdentity } });
  const created = await api.post('/service-requests').set('Authorization', owner).set('idempotency-key', randomUUID()).send({
    categoryId, description: 'No difundir', timing: 'URGENT', modality: 'AT_HOME', address: { street: 'Privada', number: '99', city: 'Tandil' },
  }).expect(201);
  const id = created.body.id as string, path = `/opportunities/${id}`;
  await api.post(`${path}/publish`).set('Authorization', owner).send({ confirmed: true, version: 'v1' }).expect(200);
  const confirm = (providerId: string, auth = owner) => api.post(`${path}/select`).set('Authorization', auth).send({ providerId });
  await confirm(provider.id).expect(404);
  for (const token of [first, second]) await api.post(`${path}/interest`).set('Authorization', token).expect(200);
  await confirm(provider.id, first).expect(404);
  const otherId = other.providerAccount!.id;
  const results = await Promise.all([confirm(provider.id), confirm(otherId)]);
  expect(results.map(result => result.status).sort((left, right) => left - right)).toEqual([200, 409]);
  const selected = results.find(result => result.status === 200)!.body;
  const [winner, loser] = selected.providerId === provider.id ? [first, second] : [second, first];
  expect((await confirm(selected.providerId).expect(200)).body).toEqual(selected);
  for (const token of [owner, winner]) {
    expect((await api.get(`${path}/selection`).set('Authorization', token).expect(200)).body).toEqual(selected);
    const detail = await api.get(`/jobs/${id}`).set('Authorization', token).expect(200);
    expect(detail.body).toMatchObject({ requestId: id, status: 'AWAITING_COORDINATION' });
    expect(detail.body).not.toHaveProperty('address');
    expect(detail.body).not.toHaveProperty('description');
    expect((await api.get('/jobs').set('Authorization', token).expect(200)).body.items).toContainEqual(detail.body);
  }
  await api.get(`/jobs/${id}`).set('Authorization', loser).expect(404);
  await api.get(`/jobs?cursor=${id}`).set('Authorization', loser).expect(404);
  await api.get(`${path}/selection`).set('Authorization', loser).expect(404);
  await api.post(`${path}/publish`).set('Authorization', owner).send({ confirmed: true, version: 'v1' }).expect(409);
  expect((await api.get('/opportunities').set('Authorization', loser).expect(200)).body.items.map((row: {id: string}) => row.id)).not.toContain(id);
});

afterAll(async () => { await app?.close(); await prisma.$disconnect(); });

it('permite publicar e interesarse solo con consentimiento, sin exponer datos privados ni retirar tras interés', async () => {
  const api = request(app.getHttpServer());
  const created = await api.post('/service-requests').set('Authorization', `Bearer ${clientToken}`).set('idempotency-key', randomUUID()).send({ categoryId, description: 'Detalle privado', timing: 'URGENT', modality: 'AT_HOME', address: { street: 'Calle privada', number: '1', city: 'Tandil' } }).expect(201);
  const id = created.body.id as string;
  await api.post(`/opportunities/${id}/interest`).set('Authorization', `Bearer ${providerToken}`).send({}).expect(404);
  const consent = await api.get('/opportunities/publication-consent').set('Authorization', `Bearer ${clientToken}`).expect(200);
  await api.post(`/opportunities/${id}/publish`).set('Authorization', `Bearer ${clientToken}`).send({ confirmed: true, version: consent.body.version }).expect(200);
  const list = await api.get('/opportunities').set('Authorization', `Bearer ${providerToken}`).expect(200);
  const item = list.body.items.find((value: { id: string }) => value.id === id);
  expect(item).toBeDefined();
  expect(item).not.toHaveProperty('description');
  expect(item).not.toHaveProperty('address');
  await api.post(`/opportunities/${id}/interest`).set('Authorization', `Bearer ${providerToken}`).send({}).expect(200);
  const interests = await api.get(`/opportunities/${id}/interests`).set('Authorization', `Bearer ${clientToken}`).expect(200);
  expect(interests.body).toHaveLength(1);
  await api.post(`/service-requests/${id}/withdraw`).set('Authorization', `Bearer ${clientToken}`).send({}).expect(409);
});
