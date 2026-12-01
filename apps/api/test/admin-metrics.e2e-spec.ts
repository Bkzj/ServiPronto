import { type INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AdminController } from '../src/admin/admin.controller.js';
import { AdminMetricsService } from '../src/admin/admin-metrics.service.js';
import { AdminAuthGuard } from '../src/auth/admin-auth.guard.js';
import { AuthService } from '../src/auth/auth.service.js';

describe('métricas administrativas HTTP', () => {
  let app: INestApplication;
  let adminToken: string;
  let appToken: string;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'metrics-test-only-secret' })],
      controllers: [AdminController],
      providers: [AdminAuthGuard,
        { provide: AuthService, useValue: { profile: vi.fn().mockResolvedValue({ id: 'admin', status: 'ACTIVE' }) } },
        { provide: AdminMetricsService, useValue: { summary: vi.fn().mockResolvedValue({ completeClients: 0, enabledCategories: 0, providers: {}, requests: {} }) } },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    const jwt = module.get(JwtService);
    adminToken = await jwt.signAsync({ sub: 'admin', role: 'ADMIN' }, { expiresIn: '10m' });
    appToken = await jwt.signAsync({ sub: 'client', role: 'APP' }, { expiresIn: '10m' });
  });
  afterAll(async () => app.close());

  it('restringe la consulta a administración y entrega solo agregados', async () => {
    const api = request(app.getHttpServer());
    await api.get('/admin/metrics').expect(401);
    await api.get('/admin/metrics').set('Authorization', `Bearer ${appToken}`).expect(401);
    const response = await api.get('/admin/metrics').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).toEqual({ completeClients: 0, enabledCategories: 0, providers: {}, requests: {} });
  });

  it('conserva el contrato de módulos usado por el panel existente', async () => {
    const response = await request(app.getHttpServer()).get('/admin/modules')
      .set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(response.body.modules).toEqual(expect.any(Array));
    expect(response.body.modules[0]).toEqual(expect.objectContaining({
      key: expect.any(String), name: expect.any(String), status: expect.any(String), description: expect.any(String),
    }));
  });
});
