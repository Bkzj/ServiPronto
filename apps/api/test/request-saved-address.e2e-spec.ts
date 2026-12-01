import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppAuthGuard } from '../src/app-auth/app-auth.guard.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { ServiceRequestController } from '../src/service-requests/service-request.controller.js';
import { ServiceRequestService } from '../src/service-requests/service-request.service.js';

describe('solicitud con dirección guardada HTTP', () => {
  let app: INestApplication;
  let token: string;
  const id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const identity = { status: 'ACTIVE', phoneVerifiedAt: new Date(), email: 'test@example.test', clientAccount: { id: 'owner', isComplete: true, firstName: 'Ana', lastName: 'Pérez', birthDate: new Date('1990-01-01'), address: { street: 'A', number: '1', city: 'Tandil' } } };
  const tx = { appIdentity: { findUnique: vi.fn().mockResolvedValue(identity) }, serviceCategory: { findUnique: vi.fn().mockResolvedValue({ enabled: true, slug: 'plomeria' }) }, savedAddress: { findFirst: vi.fn().mockResolvedValue(null) }, serviceRequest: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() } };
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [JwtModule.register({ secret: 'request-address-test-secret' })], controllers: [ServiceRequestController], providers: [ServiceRequestService, AppAuthGuard, { provide: PrismaService, useValue: { ...tx, $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) } }] }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    token = await module.get(JwtService).signAsync({ sub: 'identity', email: identity.email, role: 'APP' }, { expiresIn: '10m' });
  });
  afterAll(async () => app.close());
  it('rechaza domicilio ajeno y una selección ambigua', async () => {
    const body = { categoryId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', description: 'Agua', timing: 'URGENT', modality: 'AT_HOME', savedAddressId: id };
    const invoke = () => request(app.getHttpServer()).post('/service-requests').set('Authorization', `Bearer ${token}`).set('Idempotency-Key', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    await invoke().send(body).expect(404);
    await invoke().send({ ...body, address: { street: 'A', number: '1', city: 'Tandil' } }).expect(400);
    expect(tx.serviceRequest.create).not.toHaveBeenCalled();
  });
});
