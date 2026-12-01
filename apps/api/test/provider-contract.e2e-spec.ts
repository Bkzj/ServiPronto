import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RoleOnboardingFixture } from './support/role-onboarding.fixture.js';

describe('Contratos HTTP de alta y revisión de proveedores', () => {
  const fixture = new RoleOnboardingFixture();
  const api = () => request(fixture.app.getHttpServer());
  const providerPath = '/api/v1/onboarding/provider';
  const reviewPath = '/api/v1/admin/provider-reviews';

  beforeAll(() => fixture.start());
  beforeEach(() => fixture.reset());
  afterAll(() => fixture.stop());

  async function sessions() {
    const appLogin = await api().post('/api/v1/app-auth/login').send({
      email: 'perfil@servipronto.test', password: 'Admin-contract-2026!',
    });
    expect(appLogin.status).toBe(HttpStatus.OK);
    const verified = await api().post('/api/v1/app-auth/verify-login').send({
      challengeId: appLogin.body.challengeId, code: fixture.deliveries.at(-1)!.code,
    });
    expect(verified.status).toBe(HttpStatus.OK);
    const admin = await api().post('/api/v1/auth/login').send({
      email: 'admin@servipronto.test', password: 'Admin-contract-2026!',
    });
    expect(admin.status).toBe(HttpStatus.OK);
    return { app: verified.body.accessToken as string, admin: admin.body.accessToken as string };
  }

  it('rechaza accesos ausentes y no permite intercambiar tokens entre roles', async () => {
    const token = await sessions();
    expect((await api().get(providerPath)).status).toBe(HttpStatus.UNAUTHORIZED);
    expect((await api().get(reviewPath)).status).toBe(HttpStatus.UNAUTHORIZED);
    expect((await api().get(providerPath).set('Authorization', `Bearer ${token.admin}`)).status).toBe(HttpStatus.UNAUTHORIZED);
    expect((await api().get(reviewPath).set('Authorization', `Bearer ${token.app}`)).status).toBe(HttpStatus.UNAUTHORIZED);
  });

  it('rechaza datos reservados y no válidos antes de guardar un perfil', async () => {
    const token = await sessions();
    for (const draft of [
      { status: 'APPROVED' },
      { email: 'otro@servipronto.test' },
      { categoryId: 'no-es-uuid' },
      { indicativePrice: -1 },
      { coverage: { city: 'Tandil', extra: 'no permitido' } },
    ]) {
      const response = await api().put(providerPath).set('Authorization', `Bearer ${token.app}`).send(draft);
      expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    }
  });

  it('valida el identificador y la decisión administrativa antes de acceder a datos', async () => {
    const token = await sessions();
    const auth = `Bearer ${token.admin}`;
    expect((await api().get(`${reviewPath}/invalido`).set('Authorization', auth)).status).toBe(HttpStatus.BAD_REQUEST);
    const response = await api().post(`${reviewPath}/582680d3-1e34-4d8c-8d9a-0becc537306a/decision`)
      .set('Authorization', auth).send({ status: 'SUSPENDED' });
    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    for (const status of ['CHANGES_REQUIRED', 'REJECTED']) {
      const missingReason = await api().post(`${reviewPath}/582680d3-1e34-4d8c-8d9a-0becc537306a/decision`)
        .set('Authorization', auth).send({ status, presentationVersion: 1, reason: '   ' });
      expect(missingReason.status).toBe(HttpStatus.BAD_REQUEST);
    }
  });
});
