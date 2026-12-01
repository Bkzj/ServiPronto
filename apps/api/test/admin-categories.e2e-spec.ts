import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AdminCategoriesController } from '../src/admin-categories/admin-categories.controller.js';
import { AdminCategoriesService } from '../src/admin-categories/admin-categories.service.js';
import { AdminAuthGuard } from '../src/auth/admin-auth.guard.js';
import { AuthService } from '../src/auth/auth.service.js';
import { PrismaService } from '../src/database/prisma.service.js';

describe('administración de categorías HTTP', () => {
  let app: INestApplication;
  let adminToken: string;
  let appToken: string;
  const id = '582680d3-1e34-4d8c-8d9a-0becc537306a';
  const update = vi.fn().mockResolvedValue({ id, name: 'Plomería', slug: 'plomeria', enabled: false });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-only-category-admin-secret' })],
      controllers: [AdminCategoriesController],
      providers: [AdminCategoriesService, AdminAuthGuard,
        { provide: AuthService, useValue: { profile: vi.fn().mockResolvedValue({ id: 'admin', status: 'ACTIVE' }) } },
        { provide: PrismaService, useValue: { serviceCategory: { findMany: vi.fn().mockResolvedValue([]) }, $transaction: (fn: (tx: unknown) => unknown) => fn({
          $queryRaw: vi.fn().mockResolvedValue([{ id, name: 'Plomería', slug: 'plomeria', enabled: true, opportunitiesEnabled: false }]), serviceCategory: { update }, categoryAvailabilityEvent: { create: vi.fn() }, categoryOpportunityAuthorizationEvent: { create: vi.fn() },
        }) } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    const jwt = module.get(JwtService);
    adminToken = await jwt.signAsync({ sub: 'admin', role: 'ADMIN' }, { expiresIn: '10m' });
    appToken = await jwt.signAsync({ sub: 'client', role: 'APP' }, { expiresIn: '10m' });
  });
  afterAll(async () => app.close());

  it('solo permite administración autenticada', async () => {
    await request(app.getHttpServer()).get('/admin/categories').expect(401);
    await request(app.getHttpServer()).get('/admin/categories').set('Authorization', `Bearer ${appToken}`).expect(401);
    await request(app.getHttpServer()).get('/admin/categories').set('Authorization', `Bearer ${adminToken}`).expect(200);
  });

  it('requiere UUID y booleano explícito y rechaza campos extra', async () => {
    const api = request(app.getHttpServer());
    await api.patch('/admin/categories/invalid/availability').set('Authorization', `Bearer ${adminToken}`).send({ enabled: false }).expect(400);
    await api.patch(`/admin/categories/${id}/availability`).set('Authorization', `Bearer ${adminToken}`).send({ enabled: 'false' }).expect(400);
    await api.patch(`/admin/categories/${id}/availability`).set('Authorization', `Bearer ${adminToken}`).send({ enabled: false, published: true }).expect(400);
    await api.patch(`/admin/categories/${id}/availability`).set('Authorization', `Bearer ${adminToken}`).send({ enabled: false }).expect(200);
    expect(update).toHaveBeenCalledWith({ where: { id }, data: { enabled: false }, select: { id: true, name: true, slug: true, enabled: true } });
  });
  it('reserva autorización de oportunidades al administrador', async () => {
    const route = `/admin/categories/${id}/opportunities-authorization`;
    await request(app.getHttpServer()).patch(route).send({ enabled: true }).expect(401);
    await request(app.getHttpServer()).patch(route).set('Authorization', `Bearer ${appToken}`).send({ enabled: true }).expect(401);
    await request(app.getHttpServer()).patch(route).set('Authorization', `Bearer ${adminToken}`).send({ enabled: 'true' }).expect(400);
    await request(app.getHttpServer()).patch(route).set('Authorization', `Bearer ${adminToken}`).send({ enabled: true }).expect(200);
  });
});
