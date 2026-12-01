import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';

const summary = {
  requestId: true, providerId: true, selectedAt: true,
  interest: { select: { provider: { select: { firstName: true, lastName: true } }, request: { select: {
    category: { select: { id: true, name: true } }, timing: true, modality: true,
    scheduledStart: true, scheduledEnd: true, timeZone: true,
  } } } },
} satisfies Prisma.ProviderSelectionSelect;

function participant(identityId: string): Prisma.ProviderSelectionWhereInput {
  const identity = { id: identityId, status: 'ACTIVE' as const, phoneVerifiedAt: { not: null } };
  return { OR: [
    { interest: { request: { client: { identity } } } },
    { interest: { provider: { status: 'APPROVED', identity } } },
  ] };
}

function job(row: Prisma.ProviderSelectionGetPayload<{ select: typeof summary }>) {
  return { requestId: row.requestId, providerId: row.providerId, selectedAt: row.selectedAt,
    status: 'AWAITING_COORDINATION', provider: row.interest.provider, ...row.interest.request };
}

@Injectable()
export class JobService {
  constructor(private readonly prisma: PrismaService) {}

  async selection(identityId: string, requestId: string) {
    const row = await this.prisma.providerSelection.findFirst({
      where: { requestId, ...participant(identityId) }, select: { requestId: true, providerId: true, selectedAt: true },
    });
    if (!row) throw new NotFoundException('Trabajo no encontrado');
    return row;
  }

  async detail(identityId: string, requestId: string) {
    const row = await this.prisma.providerSelection.findFirst({ where: { requestId, ...participant(identityId) }, select: summary });
    if (!row) throw new NotFoundException('Trabajo no encontrado');
    return job(row);
  }

  async list(identityId: string, limit: number, cursor?: string) {
    const visible = participant(identityId);
    const anchor = cursor ? await this.selection(identityId, cursor) : null;
    const rows = await this.prisma.providerSelection.findMany({
      where: { AND: [visible, ...(anchor ? [{ OR: [
        { selectedAt: { lt: anchor.selectedAt } },
        { selectedAt: anchor.selectedAt, requestId: { lt: anchor.requestId } },
      ] }] : [])] },
      select: summary, orderBy: [{ selectedAt: 'desc' }, { requestId: 'desc' }], take: limit + 1,
    });
    return { items: rows.slice(0, limit).map(job), nextCursor: rows.length > limit ? rows[limit - 1].requestId : null };
  }
}
