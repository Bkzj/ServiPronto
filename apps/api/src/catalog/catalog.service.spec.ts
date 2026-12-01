import { describe, expect, it, vi } from 'vitest';
import { CatalogService } from './catalog.service.js';
import type { PrismaService } from '../database/prisma.service.js';

describe('catálogo', () => {
  it('solicita solo proveedores aprobados de categorías habilitadas sin identidad ni contacto', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new CatalogService({ providerAccount: { findMany } } as unknown as PrismaService);
    expect(await service.providers()).toEqual([]);
    const query = findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({ status: 'APPROVED', identity: { status: 'ACTIVE', phoneVerifiedAt: { not: null } }, initialCategory: { enabled: true } });
    expect(query.select.identity).toBeUndefined();
    expect(query.select).not.toHaveProperty('reviewDecisions');
  });
});
