import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProviderAccountStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';

export type ReviewOutcome = 'APPROVED' | 'CHANGES_REQUIRED' | 'REJECTED';

@Injectable()
export class ProviderReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const providers = await this.prisma.providerAccount.findMany({
      where: { status: 'IN_REVIEW' },
      orderBy: { submittedAt: 'asc' },
      select: { id: true, status: true, submittedAt: true, presentations: { orderBy: { version: 'desc' }, take: 1 } },
    });
    return { providers };
  }

  async detail(providerId: string) {
    const provider = await this.prisma.providerAccount.findUnique({
      where: { id: providerId },
      select: { id: true, status: true, submittedAt: true, presentations: { orderBy: { version: 'desc' }, include: { reviewDecisions: { orderBy: { createdAt: 'asc' } } } } },
    });
    if (!provider) throw new NotFoundException('Proveedor no encontrado');
    return provider;
  }

  async decide(providerId: string, adminId: string, status: ReviewOutcome, presentationVersion: number, reason?: string) {
    if (!['APPROVED', 'CHANGES_REQUIRED', 'REJECTED'].includes(status)) throw new BadRequestException('Decisión inválida');
    if (!Number.isSafeInteger(presentationVersion) || presentationVersion < 1) throw new BadRequestException('Versión de presentación inválida');
    const normalizedReason = reason?.trim();
    if (status !== 'APPROVED' && !normalizedReason) throw new BadRequestException('Indicá un motivo');
    if (normalizedReason && normalizedReason.length > 1000) throw new BadRequestException('Motivo demasiado largo');
    return this.prisma.$transaction(async (tx) => {
      const provider = await tx.providerAccount.findUnique({ where: { id: providerId }, select: { id: true, status: true, presentationVersion: true } });
      if (!provider) throw new NotFoundException('Proveedor no encontrado');
      if (provider.status !== 'IN_REVIEW') throw new ConflictException('La presentación ya no está en revisión');
      if (provider.presentationVersion !== presentationVersion) throw new ConflictException('La presentación cambió. Revisá la versión actual');
      const presentation = await tx.providerPresentation.findUnique({ where: { providerId_version: { providerId, version: provider.presentationVersion } } });
      if (!presentation) throw new ConflictException('No existe una presentación para revisar');
      if (status === 'APPROVED') {
        const coverage = presentation.coverage;
        const city = coverage && typeof coverage === 'object' && !Array.isArray(coverage) ? coverage.city : null;
        if (!presentation.firstName.trim() || !presentation.lastName.trim() || !presentation.tasks.length ||
            presentation.tasks.some((task) => !task.trim()) || !presentation.modality.trim() ||
            typeof city !== 'string' || !city.trim() || !presentation.availability.trim() ||
            !presentation.experience.trim() || (presentation.indicativePrice === null && presentation.hourlyRate === null) ||
            (presentation.indicativePrice !== null && (!Number.isFinite(Number(presentation.indicativePrice)) || Number(presentation.indicativePrice) < 0)) ||
            (presentation.hourlyRate !== null && (!Number.isFinite(Number(presentation.hourlyRate)) || Number(presentation.hourlyRate) < 0))) {
          throw new ConflictException('La presentación está incompleta y no puede aprobarse');
        }
      }
      const changed = await tx.providerAccount.updateMany({ where: { id: providerId, status: 'IN_REVIEW', presentationVersion: provider.presentationVersion }, data: { status: status as ProviderAccountStatus } });
      if (changed.count !== 1) throw new ConflictException('La presentación ya fue revisada');
      await tx.providerReviewDecision.create({ data: { providerId, presentationId: presentation.id, adminId, previousStatus: 'IN_REVIEW', resultingStatus: status as ProviderAccountStatus, reason: normalizedReason || null } });
      return { providerId, status, reason: normalizedReason || null };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}
