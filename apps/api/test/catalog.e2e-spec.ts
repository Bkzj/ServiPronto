import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppAuthGuard } from '../src/app-auth/app-auth.guard.js';
import { CatalogController } from '../src/catalog/catalog.controller.js';
import { CatalogService } from '../src/catalog/catalog.service.js';
import { CatalogPublicationGuard } from '../src/catalog/catalog-publication.guard.js';
import { PrismaService } from '../src/database/prisma.service.js';

describe('catálogo HTTP', () => {
  let app: INestApplication;
  let token: string;
  let publicationEnabled = true;
  let environment = 'test';
  const providers = vi.fn().mockResolvedValue([{
    id: 'provider-1', firstName: 'Ana', lastName: 'Pérez', tasks: ['Clases'],
    taskClarification: null, modality: 'online', experience: 'Docencia',
    initialCategory: { id: 'category-1', name: 'Clases', slug: 'clases' },
  }]);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'catalog-test-secret' })],
      controllers: [CatalogController], providers: [CatalogService, AppAuthGuard, CatalogPublicationGuard,
        { provide: ConfigService, useValue: { get: (key: string) => key === 'NODE_ENV' ? environment : publicationEnabled ? 'true' : undefined } },
        { provide: PrismaService, useValue: { appIdentity: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE', phoneVerifiedAt: new Date(), email: 'a@example.test' }) }, providerAccount: { findMany: providers }, serviceCategory: { findMany: vi.fn().mockResolvedValue([]) } } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: 'id', email: 'a@example.test', role: 'APP' }, { expiresIn: '10m' });
  });
  afterAll(async () => app.close());

  it('requiere sesión y rechaza tokens inválidos', async () => {
    await request(app.getHttpServer()).get('/api/v1/catalog/providers').expect(401);
    await request(app.getHttpServer()).get('/api/v1/catalog/providers').set('Authorization', 'Bearer incorrecto').expect(401);
  });

  it('devuelve datos de exploración sin contacto ni identidad', async () => {
    const result = await request(app.getHttpServer()).get('/api/v1/catalog/providers').set('Authorization', `Bearer ${token}`).expect(200);
    expect(result.body[0]).toMatchObject({ firstName: 'Ana', initialCategory: { name: 'Clases' } });
    expect(result.body[0]).not.toHaveProperty('identity');
    expect(result.body[0]).not.toHaveProperty('email');
    expect(result.body[0]).not.toHaveProperty('phone');
    expect(providers.mock.calls.at(-1)?.[0]).toMatchObject({ where: { status: 'APPROVED', identity: { status: 'ACTIVE' }, initialCategory: { enabled: true } } });
  });

  it('rechaza un filtro de categoría inválido', async () => {
    await request(app.getHttpServer()).get('/api/v1/catalog/providers?categoryId=invalido').set('Authorization', `Bearer ${token}`).expect(400);
  });

  it('mantiene el catálogo de proveedores cerrado si no se habilita explícitamente', async () => {
    publicationEnabled = false;
    await request(app.getHttpServer()).get('/api/v1/catalog/providers').set('Authorization', `Bearer ${token}`).expect(503);
    publicationEnabled = true;
  });

  it('mantiene la publicación cerrada en producción aun con la bandera activa', async () => {
    environment = 'production';
    await request(app.getHttpServer()).get('/api/v1/catalog/providers').set('Authorization', `Bearer ${token}`).expect(503);
    environment = 'test';
  });
});
