import { HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RoleOnboardingFixture, secret } from './support/role-onboarding.fixture.js';

describe('Contrato HTTP de solicitudes', () => {
  const fixture = new RoleOnboardingFixture();
  const api = () => request(fixture.app.getHttpServer());
  const path = '/api/v1/service-requests';
  const token = () => new JwtService({ secret }).sign(
    { sub: 'identity-fixture', email: 'perfil@servipronto.test', role: 'APP' },
    { expiresIn: '1h' },
  );
  const valid = {
    categoryId: '7b811fec-d0fa-4fa3-b146-e3fdca911f3d',
    description: 'Pierde agua debajo de la pileta.',
    timing: 'URGENT', modality: 'AT_HOME',
    address: { street: 'Belgrano', number: '456', city: 'Tandil' },
  };
  const key = '59dfd05b-4253-4119-a884-8962e1bbcb8a';

  beforeAll(() => fixture.start());
  beforeEach(() => fixture.reset());
  afterAll(() => fixture.stop());

  it('protege creación, lista y detalle con sesión de aplicación', async () => {
    expect((await api().post(path).set('Idempotency-Key', key).send(valid)).status).toBe(HttpStatus.UNAUTHORIZED);
    expect((await api().get(path)).status).toBe(HttpStatus.UNAUTHORIZED);
    expect((await api().get(`${path}/${key}`)).status).toBe(HttpStatus.UNAUTHORIZED);
    const login = await api().post('/api/v1/auth/login').send({ email: 'admin@servipronto.test', password: 'Admin-contract-2026!' });
    expect(login.status).toBe(HttpStatus.OK);
    expect((await api().get(path).set('Authorization', `Bearer ${login.body.accessToken}`)).status).toBe(HttpStatus.UNAUTHORIZED);
  });

  it('rechaza campos reservados y clave idempotente inválida', async () => {
    const auth = `Bearer ${token()}`;
    for (const reserved of [{ status: 'SUBMITTED' }, { clientId: key }, { providerId: key }, { price: 100 }]) {
      const response = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send({ ...valid, ...reserved });
      expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    }
    const response = await api().post(path).set('Authorization', auth).set('Idempotency-Key', 'invalid').send(valid);
    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it('crea una solicitud idempotente, protege el detalle y excluye datos privados del listado', async () => {
    const auth = `Bearer ${token()}`;
    const profile = await api().put('/api/v1/onboarding/client').set('Authorization', auth).send({
      firstName: 'Ana', lastName: 'Pérez', birthDate: '1988-05-14',
      address: { street: 'Belgrano', number: '456', city: 'Tandil' },
    });
    expect(profile.status).toBe(HttpStatus.OK);
    const body = { ...valid, recipientName: 'Rosa', recipientContact: '2494000000' };
    const created = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send(body);
    expect(created.status).toBe(HttpStatus.CREATED);
    expect(created.body).toMatchObject({ status: 'SUBMITTED', recipientName: 'Rosa' });
    const repeated = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send(body);
    expect(repeated.status).toBe(HttpStatus.CREATED);
    expect(repeated.body.id).toBe(created.body.id);
    const conflict = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send({ ...body, description: 'Otra necesidad' });
    expect(conflict.status).toBe(HttpStatus.CONFLICT);
    const list = await api().get(path).set('Authorization', auth);
    expect(list.status).toBe(HttpStatus.OK);
    expect(list.body.items).toHaveLength(1);
    expect(JSON.stringify(list.body)).not.toContain('2494000000');
    expect(JSON.stringify(list.body)).not.toContain('Belgrano');
    const detail = await api().get(`${path}/${created.body.id}`).set('Authorization', auth);
    expect(detail.status).toBe(HttpStatus.OK);
    expect(detail.headers['cache-control']).toBe('no-store');
    expect(detail.body.recipientName).toBe('Rosa');

    const registration = await api().post('/api/v1/app-auth/register').send({
      email: 'otra@servipronto.test', password: 'Otra-clave-contract-2026!', phone: '+5492494000002',
    });
    expect(registration.status).toBe(HttpStatus.CREATED);
    const verified = await api().post('/api/v1/app-auth/verify-registration').send({
      challengeId: registration.body.challengeId, code: fixture.deliveries.at(-1)!.code,
    });
    expect(verified.status).toBe(HttpStatus.OK);
    const otherAuth = `Bearer ${verified.body.accessToken}`;
    const otherProfile = await api().put('/api/v1/onboarding/client').set('Authorization', otherAuth).send({
      firstName: 'Lucía', lastName: 'García', birthDate: '1985-05-14',
      address: { street: 'San Martín', number: '100', city: 'Tandil' },
    });
    expect(otherProfile.status).toBe(HttpStatus.OK);
    const foreign = await api().get(`${path}/${created.body.id}`).set('Authorization', otherAuth);
    expect(foreign.status).toBe(HttpStatus.NOT_FOUND);
    const otherList = await api().get(path).set('Authorization', otherAuth);
    expect(otherList.body.items).toHaveLength(0);
    const sameKeyOtherOwner = await api().post(path).set('Authorization', otherAuth).set('Idempotency-Key', key).send(valid);
    expect(sameKeyOtherOwner.status).toBe(HttpStatus.CREATED);
    expect(sameKeyOtherOwner.body.id).not.toBe(created.body.id);
  });

  it('retira solo solicitudes propias una vez, conserva historial y no recrea al reintentar', async () => {
    const auth = `Bearer ${token()}`;
    expect((await api().post(`${path}/${key}/withdraw`).send({})).status).toBe(HttpStatus.UNAUTHORIZED);
    const profile = await api().put('/api/v1/onboarding/client').set('Authorization', auth).send({
      firstName: 'Ana', lastName: 'Pérez', birthDate: '1988-05-14',
      address: { street: 'Belgrano', number: '456', city: 'Tandil' },
    });
    expect(profile.status).toBe(HttpStatus.OK);
    const created = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send(valid);
    expect(created.status).toBe(HttpStatus.CREATED);
    const withdrawalPath = `${path}/${created.body.id}/withdraw`;

    const registration = await api().post('/api/v1/app-auth/register').send({
      email: 'otra@servipronto.test', password: 'Otra-clave-contract-2026!', phone: '+5492494000002',
    });
    const verified = await api().post('/api/v1/app-auth/verify-registration').send({
      challengeId: registration.body.challengeId, code: fixture.deliveries.at(-1)!.code,
    });
    const otherAuth = `Bearer ${verified.body.accessToken}`;
    const otherProfile = await api().put('/api/v1/onboarding/client').set('Authorization', otherAuth).send({
      firstName: 'Lucía', lastName: 'García', birthDate: '1985-05-14',
      address: { street: 'San Martín', number: '100', city: 'Tandil' },
    });
    expect(otherProfile.status).toBe(HttpStatus.OK);
    expect((await api().post(withdrawalPath).set('Authorization', otherAuth).send({})).status).toBe(HttpStatus.NOT_FOUND);
    expect((await api().post(withdrawalPath).set('Authorization', auth).send({ status: 'WITHDRAWN' })).status).toBe(HttpStatus.BAD_REQUEST);
    const withdrawn = await api().post(withdrawalPath).set('Authorization', auth).send({});
    expect(withdrawn.status).toBe(HttpStatus.OK);
    expect(withdrawn.body).toMatchObject({ id: created.body.id, status: 'WITHDRAWN', withdrawnAt: expect.any(String) });
    const repeat = await api().post(withdrawalPath).set('Authorization', auth).send({});
    expect(repeat.status).toBe(HttpStatus.OK);
    expect(repeat.body).toEqual(withdrawn.body);
    expect(fixture.database.serviceRequestEventCount()).toBe(1);
    const detail = await api().get(`${path}/${created.body.id}`).set('Authorization', auth);
    expect(detail.body.status).toBe('WITHDRAWN');
    const replay = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send(valid);
    expect(replay.body).toMatchObject({ id: created.body.id, status: 'WITHDRAWN' });
    const list = await api().get(path).set('Authorization', auth);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].status).toBe('WITHDRAWN');
  });

  it('valida categorías, modalidades, franja y receptor antes de crear', async () => {
    const auth = `Bearer ${token()}`;
    const profile = await api().put('/api/v1/onboarding/client').set('Authorization', auth).send({
      firstName: 'Ana', lastName: 'Pérez', birthDate: '1988-05-14',
      address: { street: 'Belgrano', number: '456', city: 'Tandil' },
    });
    expect(profile.status).toBe(HttpStatus.OK);
    const scheduled = { timing: 'SCHEDULED', scheduledStart: '2099-03-01T10:00:00-03:00', scheduledEnd: '2099-03-01T11:00:00-03:00', timeZone: 'America/Argentina/Buenos_Aires' };
    const invalid = [
      { ...valid, categoryId: '48261a07-3ed3-4ae0-9f60-d8457f29e491' },
      { ...valid, recipientName: 'Rosa' },
      { ...valid, modality: 'ONLINE', address: undefined },
      { ...valid, categoryId: 'ef216d73-a417-4127-9a21-d7be3fb78fc9' },
      { ...valid, ...scheduled, scheduledEnd: '2099-03-01T09:00:00-03:00' },
      { ...valid, ...scheduled, scheduledStart: '2099-03-01T10:00:00' },
      { ...valid, ...scheduled, timeZone: 'No/Existe' },
      { ...valid, ...scheduled, timing: 'URGENT' },
    ];
    for (const body of invalid) {
      const response = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send(body);
      expect(response.status, JSON.stringify(body)).toBe(HttpStatus.BAD_REQUEST);
    }
    const onlineClass = { ...valid, ...scheduled, categoryId: 'ef216d73-a417-4127-9a21-d7be3fb78fc9', modality: 'ONLINE', address: undefined };
    const created = await api().post(path).set('Authorization', auth).set('Idempotency-Key', key).send(onlineClass);
    expect(created.status).toBe(HttpStatus.CREATED);
    expect(created.body.modality).toBe('ONLINE');
    expect((await api().get(`${path}?limit=51`).set('Authorization', auth)).status).toBe(HttpStatus.BAD_REQUEST);
    expect((await api().get(`${path}?cursor=no`).set('Authorization', auth)).status).toBe(HttpStatus.BAD_REQUEST);
    expect((await api().get(`${path}?cursor=${key}`).set('Authorization', auth)).status).toBe(HttpStatus.NOT_FOUND);
  });
});
