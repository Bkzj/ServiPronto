import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RoleOnboardingFixture } from './support/role-onboarding.fixture.js';

describe('bloqueo de oportunidades en AppModule', () => {
  const fixture = new RoleOnboardingFixture();
  const api = () => request(fixture.app.getHttpServer());
  beforeAll(() => fixture.start());
  beforeEach(() => fixture.reset());
  afterAll(() => fixture.stop());

  it('mantiene 503 por defecto y en producción aun con bandera activa', async () => {
    const login = await api().post('/api/v1/app-auth/login').send({ email: 'perfil@servipronto.test', password: 'Admin-contract-2026!' });
    expect(login.status).toBe(200);
    const verified = await api().post('/api/v1/app-auth/verify-login').send({ challengeId: login.body.challengeId, code: fixture.deliveries.at(-1)!.code });
    expect(verified.status).toBe(200);
    const config = fixture.app.get(ConfigService);
    const auth = `Bearer ${verified.body.accessToken}`;
    config.set('NODE_ENV', 'test');
    config.set('OPPORTUNITIES_TEST_ENABLED', 'false');
    await api().get('/api/v1/opportunities').set('Authorization', auth).expect(503);
    config.set('NODE_ENV', 'production');
    config.set('OPPORTUNITIES_TEST_ENABLED', 'true');
    await api().get('/api/v1/opportunities').set('Authorization', auth).expect(503);
  });
});
