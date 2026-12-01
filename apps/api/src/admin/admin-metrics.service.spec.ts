import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../database/prisma.service.js';
import { AdminMetricsService } from './admin-metrics.service.js';

describe('métricas operativas', () => {
  it('devuelve únicamente cantidades agregadas por estado', async () => {
    const tx = {
      clientAccount: { count: vi.fn().mockResolvedValue(3) },
      serviceCategory: { count: vi.fn().mockResolvedValue(2) },
      providerAccount: { groupBy: vi.fn().mockResolvedValue([{ status: 'APPROVED', _count: { _all: 1 } }]) },
      serviceRequest: { groupBy: vi.fn().mockResolvedValue([{ status: 'SUBMITTED', _count: { _all: 2 } }]) },
    };
    const db = { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    const result = await new AdminMetricsService(db).summary();
    expect(result).toEqual({ completeClients: 3, enabledCategories: 2, providers: { APPROVED: 1 }, requests: { SUBMITTED: 2 } });
    expect(JSON.stringify(result)).not.toContain('email');
  });
});
