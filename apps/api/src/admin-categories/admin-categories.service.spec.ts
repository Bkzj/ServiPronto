import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service.js';
import { AdminCategoriesService } from './admin-categories.service.js';

describe('disponibilidad administrativa de categorías', () => {
  it('audita cada cambio efectivo de autorización de oportunidades', async () => {
    const create = vi.fn();
    const category = { id: 'category', name: 'Plomería', slug: 'plomeria', enabled: true, opportunitiesEnabled: false };
    const tx = { $queryRaw: vi.fn().mockResolvedValue([category]), serviceCategory: { update: vi.fn().mockResolvedValue({ ...category, opportunitiesEnabled: true }) }, categoryOpportunityAuthorizationEvent: { create } };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    await new AdminCategoriesService(prisma).setOpportunitiesEnabled('category', true, 'admin', ' Validado ');
    expect(create).toHaveBeenCalledWith({ data: { categoryId: 'category', adminId: 'admin', previousEnabled: false, enabled: true, reason: 'Validado' } });
  });
  it('no registra un evento si la autorización ya tiene el valor solicitado', async () => {
    const create = vi.fn();
    const tx = { $queryRaw: vi.fn().mockResolvedValue([{ id: 'category', opportunitiesEnabled: false }]), categoryOpportunityAuthorizationEvent: { create } };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    await new AdminCategoriesService(prisma).setOpportunitiesEnabled('category', false, 'admin');
    expect(create).not.toHaveBeenCalled();
  });
  it('registra actor y motivo solo cuando cambia el estado', async () => {
    const current = { id: 'category', name: 'Plomería', slug: 'plomeria', enabled: true };
    const create = vi.fn();
    const tx = { $queryRaw: vi.fn().mockResolvedValue([current]), serviceCategory: { update: vi.fn().mockResolvedValue({ ...current, enabled: false }) }, categoryAvailabilityEvent: { create } };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    await new AdminCategoriesService(prisma).setEnabled('category', false, 'admin', '  Pausa  ');
    expect(create).toHaveBeenCalledWith({ data: { categoryId: 'category', adminId: 'admin', previousEnabled: true, enabled: false, reason: 'Pausa' } });
  });
  it('actualiza únicamente la disponibilidad y devuelve su estado', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'category', name: 'Plomería', slug: 'plomeria', enabled: false });
    const tx = { $queryRaw: vi.fn().mockResolvedValue([{ enabled: true }]), serviceCategory: { update }, categoryAvailabilityEvent: { create: vi.fn() } };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    const result = await new AdminCategoriesService(prisma).setEnabled('category', false, 'admin');
    expect(update).toHaveBeenCalledWith({ where: { id: 'category' }, data: { enabled: false }, select: { id: true, name: true, slug: true, enabled: true } });
    expect(result.enabled).toBe(false);
  });

  it('rechaza una categoría inexistente', async () => {
    const tx = { $queryRaw: vi.fn().mockResolvedValue([]) };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    await expect(new AdminCategoriesService(prisma).setEnabled('missing', true, 'admin')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('permite repetir una decisión sin crear categorías nuevas', async () => {
    const create = vi.fn();
    const tx = { $queryRaw: vi.fn().mockResolvedValue([{ id: 'category', enabled: true }]), categoryAvailabilityEvent: { create } };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    const service = new AdminCategoriesService(prisma);
    expect(await service.setEnabled('category', true, 'admin')).toEqual(await service.setEnabled('category', true, 'admin'));
    expect(create).not.toHaveBeenCalled();
  });
});
