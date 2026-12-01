import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import type { ProviderDraftDto } from './provider-onboarding.dto.js';

@Injectable()
export class ProviderOnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async categories() {
    return this.prisma.serviceCategory.findMany({ where: { enabled: true }, select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' } });
  }

  async get(identityId: string) {
    const identity = await this.prisma.appIdentity.findUnique({ where: { id: identityId } });
    if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
    const account = await this.prisma.providerAccount.findUnique({ where: { identityId }, include: { reviewDecisions: { orderBy: { createdAt: 'desc' }, select: { resultingStatus: true, reason: true, createdAt: true } } } });
    return account ? {
      id: account.id, status: account.status, firstName: account.firstName, lastName: account.lastName,
      initialCategoryId: account.initialCategoryId, tasks: account.tasks, taskClarification: account.taskClarification,
      modality: account.modality, coverage: account.coverage, availability: account.availability,
      experience: account.experience, indicativePrice: account.indicativePrice, hourlyRate: account.hourlyRate,
      declaredCredential: account.declaredCredential, submittedAt: account.submittedAt,
      presentationVersion: account.presentationVersion, reviewDecisions: account.reviewDecisions,
      email: identity.email, phone: identity.phone, credentialVerified: false,
    } : { id: null, status: 'INCOMPLETE', email: identity.email, phone: identity.phone, credentialVerified: false, reviewDecisions: [] };
  }

  async save(identityId: string, draft: ProviderDraftDto) {
    if (!Object.keys(draft).length) throw new BadRequestException('Ingresá al menos un dato');
    try {
    await this.prisma.$transaction(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      const existing = await tx.providerAccount.findUnique({ where: { identityId } });
      if (existing && !['INCOMPLETE', 'CHANGES_REQUIRED'].includes(existing.status)) throw new ConflictException('El perfil no puede editarse en su estado actual');
      if (draft.categoryId) {
        const category = await tx.serviceCategory.findUnique({ where: { id: draft.categoryId } });
        if (!category?.enabled) throw new BadRequestException('La categoría no está disponible');
      }
      const { categoryId, coverage, ...rest } = draft;
      const changes = { ...rest, ...(coverage ? { coverage: { city: coverage.city } } : {}), ...(categoryId ? { initialCategoryId: categoryId } : {}) };
      await tx.providerAccount.upsert({ where: { identityId }, create: { identityId, ...changes }, update: changes });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
        throw new ConflictException('El perfil cambió mientras se guardaba. Volvé a intentarlo.');
      }
      throw error;
    }
    return this.get(identityId);
  }

  async submit(identityId: string) {
    try {
    await this.prisma.$transaction(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      const account = await tx.providerAccount.findUnique({ where: { identityId }, include: { initialCategory: true } });
      if (!account || !['INCOMPLETE', 'CHANGES_REQUIRED'].includes(account.status)) throw new ConflictException('El perfil no puede enviarse en su estado actual');
      const category = account.initialCategory;
      if (!category?.enabled) throw new BadRequestException('Elegí una categoría disponible');
      const coverage = account.coverage;
      const city = coverage && typeof coverage === 'object' && !Array.isArray(coverage) ? coverage.city : null;
      if (!account.firstName?.trim() || !account.lastName?.trim() || !account.tasks.length || account.tasks.some((task) => !task.trim()) || !account.modality?.trim() || typeof city !== 'string' || !city.trim() || !account.availability?.trim() || !account.experience?.trim() || (account.indicativePrice === null && account.hourlyRate === null) || (account.indicativePrice !== null && (!Number.isFinite(Number(account.indicativePrice)) || Number(account.indicativePrice) < 0)) || (account.hourlyRate !== null && (!Number.isFinite(Number(account.hourlyRate)) || Number(account.hourlyRate) < 0))) throw new BadRequestException('Completá los datos del perfil antes de enviarlo');
      const submittedAt = new Date();
      const version = account.presentationVersion + 1;
      await tx.providerPresentation.create({ data: {
        providerId: account.id, version, submittedAt, contactEmail: identity.email, verifiedPhone: identity.phone,
        firstName: account.firstName, lastName: account.lastName, initialCategoryId: category.id, categorySlug: category.slug, categoryName: category.name,
        tasks: account.tasks, taskClarification: account.taskClarification, modality: account.modality,
        coverage: account.coverage as Prisma.InputJsonValue, availability: account.availability, experience: account.experience,
        indicativePrice: account.indicativePrice, hourlyRate: account.hourlyRate, declaredCredential: account.declaredCredential,
      } });
      await tx.providerAccount.update({ where: { id: account.id }, data: { status: 'IN_REVIEW', submittedAt, presentationVersion: version } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
        throw new ConflictException('El perfil cambió mientras se enviaba. Volvé a intentarlo.');
      }
      throw error;
    }
    return this.get(identityId);
  }
}
