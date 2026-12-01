import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppAuthGuard } from '../src/app-auth/app-auth.guard.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { OpportunityAccessGuard } from '../src/opportunities/opportunity-access.guard.js';
import { OpportunityController } from '../src/opportunities/opportunity.controller.js';
import { OpportunityService } from '../src/opportunities/opportunity.service.js';

describe('oportunidades HTTP', () => {
  let app: INestApplication;
  let token: string;
  let environment = 'test';
  let enabled = 'true';
  const service = { listOpportunities: vi.fn().mockResolvedValue({ items: [], nextCursor: null }), publish: vi.fn(), revoke: vi.fn(), expressInterest: vi.fn(), listInterests: vi.fn(), getOwnInterest: vi.fn().mockResolvedValue({ id: 'interest', createdAt: '2026-10-29T12:00:00Z' }) };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'opportunity-test-secret' })],
      controllers: [OpportunityController], providers: [AppAuthGuard, OpportunityAccessGuard,
        { provide: ConfigService, useValue: { get: (key: string) => key === 'NODE_ENV' ? environment : enabled } },
        { provide: PrismaService, useValue: { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), email: 'test@example.test' }) } } },
        { provide: OpportunityService, useValue: service },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: 'identity', email: 'test@example.test', role: 'APP' }, { expiresIn: '10m' });
  });
  afterAll(async () => app.close());

  it('requiere sesión y mantiene producción cerrada', async () => {
    await request(app.getHttpServer()).get('/opportunities').expect(401);
    environment = 'production';
    await request(app.getHttpServer()).get('/opportunities').set('Authorization', `Bearer ${token}`).expect(503);
    environment = 'test'; enabled = 'false';
    await request(app.getHttpServer()).get('/opportunities').set('Authorization', `Bearer ${token}`).expect(503);
    enabled = 'true';
  });
  it('rechaza límites, cursores y cuerpos inesperados', async () => {
    await request(app.getHttpServer()).get('/opportunities?limit=999').set('Authorization', `Bearer ${token}`).expect(400);
    await request(app.getHttpServer()).get('/opportunities?cursor=invalid').set('Authorization', `Bearer ${token}`).expect(400);
    await request(app.getHttpServer()).post('/opportunities/00000000-0000-4000-8000-000000000001/interest').set('Authorization', `Bearer ${token}`).send({ providerId: 'otro' }).expect(400);
    expect(service.expressInterest).not.toHaveBeenCalled();
  });
  it('consulta interés propio con identidad de sesión', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    await request(app.getHttpServer()).get(`/opportunities/${id}/my-interest`).expect(401);
    const response = await request(app.getHttpServer()).get(`/opportunities/${id}/my-interest`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(response.body.id).toBe('interest');
    expect(service.getOwnInterest).toHaveBeenCalledWith('identity', id);
  });
  it('informa el texto y la versión antes de pedir confirmación', async () => {
    const response = await request(app.getHttpServer()).get('/opportunities/publication-consent').set('Authorization', `Bearer ${token}`).expect(200);
    expect(response.body.version).toBe('v1');
    expect(response.body.text).toContain('ciudad');
    expect(response.body.text).toContain('domicilio');
  });
  it('no permite cachear respuestas de oportunidades ni de intereses', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    service.listInterests.mockResolvedValue([]);
    for (const path of ['/opportunities', '/opportunities/publication-consent', `/opportunities/${id}/interests`, `/opportunities/${id}/my-interest`]) {
      const response = await request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`).expect(200);
      expect(response.headers['cache-control']).toBe('no-store');
    }
  });
});
