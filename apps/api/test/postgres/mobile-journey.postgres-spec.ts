import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { it, expect } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { PHONE_VERIFICATION_GATEWAY, type PhoneVerificationDelivery } from '../../src/app-auth/phone-verification.gateway.js';

const database = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test';
if (process.env.DATABASE_URL !== database) throw new Error('Se requiere la base descartable.');

it.skipIf(!process.env.FLUTTER_DART_BIN)('conecta los clientes Dart con los dos perfiles, revisión y elección en PostgreSQL', async () => {
  const key = randomUUID();
  Object.assign(process.env, { NODE_ENV: 'test', JWT_SECRET: key, OPPORTUNITIES_TEST_ENABLED: 'true',
    SEED_ADMIN_EMAIL: 'test@example.test', SEED_ADMIN_PASSWORD: key, LOG_LEVEL: 'error' });
  const folder = await mkdtemp(join(tmpdir(), 'sp-mobile-test-'));
  const { AppModule } = await import('../../src/app.module.js');
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PHONE_VERIFICATION_GATEWAY)
    .useValue({ deliver: (delivery: PhoneVerificationDelivery) => writeFile(join(folder, delivery.phone), delivery.code) }).compile();
  const app = module.createNestApplication();
  try {
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.listen(0, '127.0.0.1');
    const db = app.get(PrismaService);
    const admin = await db.adminAccount.create({ data: { email: key+'@example.test', displayName: 'Fixture', passwordHash: 'fixture' } });
    const category = await db.serviceCategory.create({ data: { name: 'Oficio de prueba', slug: key, enabled: true, opportunitiesEnabled: true } });
    const token = await new JwtService({ secret: key }).signAsync({ sub: admin.id, email: admin.email, role: 'ADMIN' }, { expiresIn: '2m' });
    const { stdout } = await promisify(execFile)(process.env.FLUTTER_DART_BIN!, ['run', 'tool/verify_isolated_journey.dart'], {
      cwd: resolve('../mobile'), timeout: 60000, env: { ...process.env, SP_TEST_API: (await app.getUrl())+'/api/v1',
        SP_TEST_DELIVERY: folder, SP_TEST_ADMIN: token, SP_TEST_CATEGORY: category.id },
    });
    expect(stdout.trim()).toContain('recorrido verificado');
    expect(await db.providerSelection.count({ where: { interest: { request: { categoryId: category.id } } } })).toBe(1);
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
}, 90000);
