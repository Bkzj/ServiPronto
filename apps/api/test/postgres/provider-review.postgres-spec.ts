import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { ProviderOnboardingService } from '../../src/onboarding/provider-onboarding.service.js';
import { ProviderReviewService } from '../../src/admin-provider-review/provider-review.service.js';
import { AdminCategoriesService } from '../../src/admin-categories/admin-categories.service.js';
import { AdminMetricsService } from '../../src/admin/admin-metrics.service.js';

const expectedUrl = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test';
if (process.env.DATABASE_URL !== expectedUrl) {
  throw new Error('DATABASE_URL debe apuntar exclusivamente a la base descartable de pruebas.');
}

const prisma = new PrismaService(new ConfigService({ DATABASE_URL: expectedUrl }));
const onboarding = new ProviderOnboardingService(prisma);
const review = new ProviderReviewService(prisma);
const categories = new AdminCategoriesService(prisma);
const identityId = randomUUID();
const adminId = randomUUID();
const categoryId = randomUUID();
let providerId: string;

beforeAll(async () => {
  await prisma.$connect();
  await prisma.appIdentity.create({ data: {
    id: identityId, email: `${identityId}@example.test`,
    phone: `+547${identityId.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
    passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(),
  } });
  await prisma.adminAccount.create({ data: {
    id: adminId, email: `${adminId}@example.test`, passwordHash: 'test-only', displayName: 'Revisor de prueba',
  } });
  await prisma.serviceCategory.create({ data: { id: categoryId, name: 'Prueba', slug: `test-${categoryId}`, enabled: true } });
  const profile = await onboarding.save(identityId, {
    firstName: 'Sofía', lastName: 'Prueba', categoryId, tasks: ['Reparación'],
    modality: 'A domicilio', coverage: { city: 'Tandil' }, availability: 'Mañana',
    experience: 'Dos años', indicativePrice: 1000,
  });
  if (!profile.id) throw new Error('No se creó el proveedor de prueba');
  providerId = profile.id;
  await onboarding.submit(identityId);
});
afterAll(async () => { await prisma.$disconnect(); });

describe('PostgreSQL aislado: revisión de proveedor', () => {
  it('audita autorización de oportunidades concurrente y revierte si falla el actor', async () => {
    const id = randomUUID();
    await prisma.serviceCategory.create({ data: { id, name: 'Oportunidades', slug: `opportunity-audit-${id}`, enabled: true } });
    await Promise.all([categories.setOpportunitiesEnabled(id, true, adminId, 'Revisión completada'), categories.setOpportunitiesEnabled(id, true, adminId, 'Revisión completada')]);
    const events = await prisma.categoryOpportunityAuthorizationEvent.findMany({ where: { categoryId: id } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ adminId, previousEnabled: false, enabled: true, reason: 'Revisión completada' });
    await expect(categories.setOpportunitiesEnabled(id, false, randomUUID())).rejects.toThrow();
    expect((await prisma.serviceCategory.findUniqueOrThrow({ where: { id } })).opportunitiesEnabled).toBe(true);
    expect(await prisma.categoryOpportunityAuthorizationEvent.count({ where: { categoryId: id } })).toBe(1);
  });
  it('calcula cantidades agregadas sin devolver información personal', async () => {
    const result = await new AdminMetricsService(prisma).summary();
    expect(result.providers.IN_REVIEW).toBeGreaterThanOrEqual(1);
    expect(result.enabledCategories).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(result)).not.toContain(identityId);
    expect(result.completeClients).toBeGreaterThanOrEqual(0);
  });
  it('audita un único cambio concurrente y revierte si el actor no existe', async () => {
    const id = randomUUID();
    await prisma.serviceCategory.create({ data: { id, name: 'Auditoría', slug: `audit-${id}`, enabled: true } });
    await Promise.all([categories.setEnabled(id, false, adminId, 'Pausa'), categories.setEnabled(id, false, adminId, 'Pausa')]);
    const events = await prisma.categoryAvailabilityEvent.findMany({ where: { categoryId: id } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ adminId, previousEnabled: true, enabled: false, reason: 'Pausa' });
    await expect(categories.setEnabled(id, true, randomUUID())).rejects.toThrow();
    expect((await prisma.serviceCategory.findUniqueOrThrow({ where: { id } })).enabled).toBe(false);
    expect(await prisma.categoryAvailabilityEvent.count({ where: { categoryId: id } })).toBe(1);
  });
  it('registra una sola decisión cuando dos revisores resuelven simultáneamente', async () => {
    const outcomes = await Promise.allSettled([
      review.decide(providerId, adminId, 'CHANGES_REQUIRED', 1, 'Aclarar experiencia'),
      review.decide(providerId, adminId, 'CHANGES_REQUIRED', 1, 'Aclarar experiencia'),
    ]);
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.providerReviewDecision.count({ where: { providerId } })).toBe(1);
    expect((await prisma.providerAccount.findUniqueOrThrow({ where: { id: providerId } })).status).toBe('CHANGES_REQUIRED');
  });

  it('conserva la versión y decisión anterior al corregir y reenviar', async () => {
    const first = await prisma.providerPresentation.findUniqueOrThrow({ where: { providerId_version: { providerId, version: 1 } } });
    await onboarding.save(identityId, { experience: 'Tres años' });
    await onboarding.submit(identityId);
    const [preserved, second, decision] = await Promise.all([
      prisma.providerPresentation.findUniqueOrThrow({ where: { providerId_version: { providerId, version: 1 } } }),
      prisma.providerPresentation.findUniqueOrThrow({ where: { providerId_version: { providerId, version: 2 } } }),
      prisma.providerReviewDecision.findFirstOrThrow({ where: { providerId } }),
    ]);
    expect(preserved).toEqual(first);
    expect(preserved.experience).toBe('Dos años');
    expect(second.experience).toBe('Tres años');
    expect(decision.presentationId).toBe(first.id);
    await expect(review.decide(providerId, adminId, 'APPROVED', 1)).rejects.toThrow('La presentación cambió');
    expect((await prisma.providerAccount.findUniqueOrThrow({ where: { id: providerId } })).status).toBe('IN_REVIEW');
  });

  it('rechaza aprobar una presentación incompleta y conserva el estado', async () => {
    const otherId = randomUUID();
    const category = randomUUID();
    await prisma.serviceCategory.create({ data: { id: category, name: 'Revisión', slug: `incomplete-${category}`, enabled: true } });
    await prisma.appIdentity.create({ data: {
      id: otherId, email: `${otherId}@example.test`,
      phone: `+544${otherId.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
      passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(),
    } });
    const account = await prisma.providerAccount.create({ data: { identityId: otherId, status: 'IN_REVIEW', presentationVersion: 1 } });
    await prisma.providerPresentation.create({ data: {
      providerId: account.id, version: 1, contactEmail: `${otherId}@example.test`, verifiedPhone: '+544000000000000',
      firstName: 'Ana', lastName: 'Prueba', initialCategoryId: category, categorySlug: `incomplete-${category}`,
      categoryName: 'Revisión', tasks: [], modality: 'A domicilio', coverage: { city: 'Tandil' },
      availability: 'Mañana', experience: 'Dos años', indicativePrice: 1000,
    } });
    await expect(review.decide(account.id, adminId, 'APPROVED', 1)).rejects.toThrow('presentación está incompleta');
    expect((await prisma.providerAccount.findUniqueOrThrow({ where: { id: account.id } })).status).toBe('IN_REVIEW');
    expect(await prisma.providerReviewDecision.count({ where: { providerId: account.id } })).toBe(0);
    await prisma.providerPresentation.update({ where: { providerId_version: { providerId: account.id, version: 1 } }, data: { tasks: ['Reparación'], indicativePrice: -1 } });
    await expect(review.decide(account.id, adminId, 'APPROVED', 1)).rejects.toThrow('presentación está incompleta');
    expect(await prisma.providerReviewDecision.count({ where: { providerId: account.id } })).toBe(0);
  });

  it('impide enviar un borrador si la categoría fue deshabilitada', async () => {
    const otherId = randomUUID();
    await prisma.appIdentity.create({ data: {
      id: otherId, email: `${otherId}@example.test`,
      phone: `+546${otherId.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
      passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(),
    } });
    await onboarding.save(otherId, {
      firstName: 'Ana', lastName: 'Prueba', categoryId, tasks: ['Reparación'],
      modality: 'A domicilio', coverage: { city: 'Tandil' }, availability: 'Mañana',
      experience: 'Dos años', indicativePrice: 1000,
    });
    const disabled = await categories.setEnabled(categoryId, false, adminId);
    const repeated = await categories.setEnabled(categoryId, false, adminId);
    expect(repeated).toEqual(disabled);
    await expect(onboarding.submit(otherId)).rejects.toThrow('Elegí una categoría disponible');
    const account = await prisma.providerAccount.findUniqueOrThrow({ where: { identityId: otherId } });
    expect(account.status).toBe('INCOMPLETE');
    expect(await prisma.providerPresentation.count({ where: { providerId: account.id } })).toBe(0);
  });

  it('mantiene consistente el envío concurrente con la deshabilitación', async () => {
    const concurrentCategory = randomUUID();
    const concurrentIdentity = randomUUID();
    await prisma.serviceCategory.create({ data: {
      id: concurrentCategory, name: 'Categoría concurrente',
      slug: `race-${concurrentCategory}`, enabled: true,
    } });
    await prisma.appIdentity.create({ data: {
      id: concurrentIdentity, email: `${concurrentIdentity}@example.test`,
      phone: `+545${concurrentIdentity.replace(/\D/g, '').padEnd(12, '0').slice(0, 12)}`,
      passwordHash: 'test-only', status: 'ACTIVE', phoneVerifiedAt: new Date(),
    } });
    await onboarding.save(concurrentIdentity, {
      firstName: 'Luis', lastName: 'Prueba', categoryId: concurrentCategory,
      tasks: ['Reparación'], modality: 'A domicilio', coverage: { city: 'Tandil' },
      availability: 'Mañana', experience: 'Dos años', indicativePrice: 1000,
    });

    const [submission, disable] = await Promise.allSettled([
      onboarding.submit(concurrentIdentity),
      categories.setEnabled(concurrentCategory, false, adminId),
    ]);
    expect(disable.status).toBe('fulfilled');
    const account = await prisma.providerAccount.findUniqueOrThrow({ where: { identityId: concurrentIdentity } });
    const presentations = await prisma.providerPresentation.count({ where: { providerId: account.id } });
    expect((await prisma.serviceCategory.findUniqueOrThrow({ where: { id: concurrentCategory } })).enabled).toBe(false);
    if (submission.status === 'fulfilled') {
      expect(account.status).toBe('IN_REVIEW');
      expect(presentations).toBe(1);
    } else {
      expect(account.status).toBe('INCOMPLETE');
      expect(presentations).toBe(0);
    }
  });
});
