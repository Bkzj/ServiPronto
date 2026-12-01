import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class AdminMetricsService {
  constructor(private readonly prisma: PrismaService) {}

  summary() {
    return this.prisma.$transaction(async (tx) => {
      const [completeClients, enabledCategories, providerCounts, requestCounts] = await Promise.all([
        tx.clientAccount.count({ where: { isComplete: true } }),
        tx.serviceCategory.count({ where: { enabled: true } }),
        tx.providerAccount.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.serviceRequest.groupBy({ by: ['status'], _count: { _all: true } }),
      ]);
      return {
        completeClients,
        enabledCategories,
        providers: Object.fromEntries(providerCounts.map((entry) => [entry.status, entry._count._all])),
        requests: Object.fromEntries(requestCounts.map((entry) => [entry.status, entry._count._all])),
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
}
