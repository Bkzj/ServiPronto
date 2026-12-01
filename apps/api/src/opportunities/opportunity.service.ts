import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { validatePublicationConsent } from './publication-consent.js';
import { isOpportunityEligible } from './opportunity-policy.js';
import { OpportunityCursorCodec } from './opportunity-cursor.js';

export const PUBLICATION_CONSENT_VERSION = 'v1';
export const PUBLICATION_CONSENT_TEXT = 'Al publicar, compartís con proveedores habilitados el servicio, la urgencia, la modalidad, el horario y la ciudad. No compartimos tu domicilio, contacto ni descripción en el listado. Publicar no contrata a nadie.';

/** Operaciones protegidas por OpportunityAccessGuard; difusión cerrada en producción. */
@Injectable()
export class OpportunityService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly config?: ConfigService) {}

  private async serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && (
          ['P2034', 'P2002'].includes(error.code) ||
          (error.code === 'P2010' && (error.meta?.code === '40001' || error.meta?.message === 'Transaction write conflict'))
        )) {
          if (attempt < 2) continue;
          throw new ConflictException('La solicitud cambió. Volvé a intentarlo.');
        }
        throw error;
      }
    }
    throw new ConflictException('No se pudo completar la operación');
  }

  async publish(identityId: string, requestId: string, payload: unknown) {
    const consent = validatePublicationConsent(payload, PUBLICATION_CONSENT_VERSION);
    return this.changePublication(identityId, requestId, true, consent.version);
  }

  async revoke(identityId: string, requestId: string) {
    return this.changePublication(identityId, requestId, false);
  }

  private async requireEligibleRequest(tx: Prisma.TransactionClient, requestId: string, provider: { initialCategoryId: string | null; coverage: Prisma.JsonValue }) {
    const request = await tx.serviceRequest.findUnique({ where: { id: requestId }, include: { category: true, publicationEvents: { orderBy: { sequence: 'desc' }, take: 1 } } });
    const event = request?.publicationEvents[0];
    function city(value: Prisma.JsonValue): string | null {
      return value && typeof value === 'object' && !Array.isArray(value) && typeof value.city === 'string' ? value.city : null;
    }
    if (!request || !request.category.opportunitiesEnabled || event?.kind !== 'PUBLISHED' || event.version !== request.consentVersion ||
      !isOpportunityEligible({ approved: true, identityActive: true, phoneVerified: true, categoryEnabled: request.category.enabled,
        categoryId: request.categoryId, providerCategoryId: provider.initialCategoryId, status: request.status, published: request.published,
        consentVersion: request.consentVersion, consentActorId: event.clientId, requestOwnerId: request.clientId, modality: request.modality,
        requestCity: city(request.address), providerCity: city(provider.coverage), categoryAllowsOnline: request.category.slug === 'clases-particulares' })) {
      throw new NotFoundException('Oportunidad no encontrada');
    }
  }

  async selectProvider(identityId: string, requestId: string, providerId: string) {
    return this.serializable(async (tx) => {
      const owner = await tx.clientAccount.findFirst({ where: { identityId, identity: { status: 'ACTIVE', phoneVerifiedAt: { not: null } } }, select: { id: true } });
      if (!owner) throw new NotFoundException('Solicitud no encontrada');
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM service_requests WHERE id = ${requestId}::uuid AND client_id = ${owner.id}::uuid FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Solicitud no encontrada');
      const previous = await tx.providerSelection.findUnique({ where: { requestId } });
      if (previous) {
        if (previous.providerId !== providerId) throw new ConflictException('Ya elegiste otro profesional');
        return previous;
      }
      const interest = await tx.providerInterest.findFirst({
        where: { requestId, providerId, provider: { status: 'APPROVED', identity: { status: 'ACTIVE', phoneVerifiedAt: { not: null } } } },
        select: { provider: { select: { initialCategoryId: true, coverage: true } } },
      });
      if (!interest) throw new NotFoundException('Profesional interesado no disponible');
      await this.requireEligibleRequest(tx, requestId, interest.provider);
      await tx.serviceRequest.update({ where: { id: requestId }, data: { published: false } });
      return tx.providerSelection.create({ data: { requestId, providerId } });
    });
  }

  async expressInterest(identityId: string, requestId: string) {
    return this.serializable(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId }, include: { providerAccount: true } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      const provider = identity.providerAccount;
      if (!provider || provider.status !== 'APPROVED') throw new ForbiddenException('Proveedor no habilitado');
      await tx.$queryRaw`SELECT id FROM service_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
      await this.requireEligibleRequest(tx, requestId, provider);
      const interest = await tx.providerInterest.upsert({ where: { requestId_providerId: { requestId, providerId: provider.id } }, create: { requestId, providerId: provider.id }, update: {}, select: { id: true, createdAt: true } });
      return { id: interest.id, createdAt: interest.createdAt };
    });
  }

  async listInterests(identityId: string, requestId: string) {
    return this.serializable(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId }, include: { clientAccount: true } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      if (!identity.clientAccount) throw new NotFoundException('Solicitud no encontrada');
      const request = await tx.serviceRequest.findFirst({ where: { id: requestId, clientId: identity.clientAccount.id }, select: { id: true } });
      if (!request) throw new NotFoundException('Solicitud no encontrada');
      return tx.providerInterest.findMany({
        where: { requestId, provider: { status: 'APPROVED', identity: { status: 'ACTIVE', phoneVerifiedAt: { not: null } }, initialCategory: { enabled: true, opportunitiesEnabled: true } } },
        select: { id: true, createdAt: true, provider: { select: { id: true, firstName: true, lastName: true, tasks: true, modality: true, experience: true, initialCategory: { select: { id: true, name: true, slug: true } } } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 100,
      });
    });
  }

  async getOwnInterest(identityId: string, requestId: string) {
    return this.serializable(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId }, include: { providerAccount: true } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      const provider = identity.providerAccount;
      if (!provider || provider.status !== 'APPROVED') throw new ForbiddenException('Proveedor no habilitado');
      const interest = await tx.providerInterest.findFirst({ where: { requestId, providerId: provider.id }, select: { id: true, createdAt: true } });
      if (!interest) throw new NotFoundException('Interés no encontrado');
      return interest;
    });
  }

  async listOpportunities(identityId: string, limit: number, cursor?: string) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new ConflictException('Límite inválido');
    return this.serializable(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId }, include: { providerAccount: true } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      if (!identity.providerAccount || identity.providerAccount.status !== 'APPROVED') throw new ForbiddenException('Proveedor no habilitado');
      const provider = identity.providerAccount;
      if (!provider.initialCategoryId) return { items: [], nextCursor: null };
      const secret = this.config?.get<string>('JWT_SECRET');
      if (!secret || secret.length < 32) throw new Error('No está configurada la clave de cursor');
      const codec = new OpportunityCursorCodec(secret);
      const anchor = cursor ? codec.decode(identityId, cursor) : null;
      const rows = await tx.serviceRequest.findMany({
        where: { status: 'SUBMITTED', published: true, categoryId: provider.initialCategoryId ?? '', category: { enabled: true, opportunitiesEnabled: true }, ...(anchor ? { OR: [{ createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } }] } : {}) },
        include: { category: true, interests: { where: { providerId: provider.id }, select: { id: true }, take: 1 }, publicationEvents: { orderBy: { sequence: 'desc' }, take: 1 } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: Math.min(limit * 10, 500),
      });
      const providerCity = provider.coverage && typeof provider.coverage === 'object' && !Array.isArray(provider.coverage) && typeof provider.coverage.city === 'string' ? provider.coverage.city : null;
      const eligible = rows.filter((request) => {
        const city = request.address && typeof request.address === 'object' && !Array.isArray(request.address) && typeof request.address.city === 'string' ? request.address.city : null;
        const event = request.publicationEvents[0];
        return event?.kind === 'PUBLISHED' && event.version === request.consentVersion && isOpportunityEligible({ approved: true, identityActive: true, phoneVerified: true, categoryEnabled: request.category.enabled, categoryId: request.categoryId, providerCategoryId: provider.initialCategoryId, status: request.status, published: request.published, consentVersion: request.consentVersion, consentActorId: event.clientId, requestOwnerId: request.clientId, modality: request.modality, requestCity: city, providerCity, categoryAllowsOnline: request.category.slug === 'clases-particulares' });
      });
      const selected = eligible.slice(0, limit);
      const items = selected.map((request) => ({ id: request.id, interested: request.interests.length > 0, category: request.category.name, timing: request.timing, modality: request.modality, scheduledStart: request.scheduledStart, scheduledEnd: request.scheduledEnd, city: request.modality === 'AT_HOME' && request.address && typeof request.address === 'object' && !Array.isArray(request.address) ? request.address.city : null, createdAt: request.createdAt }));
      const hasMore = eligible.length > limit || rows.length === Math.min(limit * 10, 500);
      const last = selected.length === limit ? selected[selected.length - 1] : rows[rows.length - 1];
      return { items, nextCursor: hasMore ? codec.encode(identityId, { id: last.id, createdAt: last.createdAt }) : null };
    });
  }

  private async changePublication(identityId: string, requestId: string, publish: boolean, consentVersion?: string) {
    return this.serializable(async (tx) => {
      const identity = await tx.appIdentity.findUnique({ where: { id: identityId }, include: { clientAccount: true } });
      if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
      if (!identity.clientAccount) throw new NotFoundException('Solicitud no encontrada');
      const clientId = identity.clientAccount.id;
      await tx.$queryRaw`SELECT id FROM service_requests WHERE id = ${requestId}::uuid AND client_id = ${clientId}::uuid FOR UPDATE`;
      const request = await tx.serviceRequest.findFirst({ where: { id: requestId, clientId }, include: { _count: { select: { interests: true } } } });
      if (!request) throw new NotFoundException('Solicitud no encontrada');
      if (request.status !== 'SUBMITTED') throw new ConflictException('La solicitud ya no está disponible');
      if (publish && !request.published && request._count.interests && await tx.providerSelection.findUnique({ where: { requestId } })) throw new ConflictException('La solicitud ya tiene un profesional elegido');
      if (request.published === publish) return { published: request.published };
      if (!publish && request._count.interests) throw new ConflictException('No se puede retirar la publicación con intereses');
      const version = consentVersion ?? request.consentVersion;
      if (!version) throw new ConflictException('No existe una confirmación previa');
      await tx.serviceRequest.update({ where: { id: request.id }, data: publish ? { published: true, consentVersion: version, consentAt: new Date() } : { published: false } });
      await tx.requestPublicationEvent.create({ data: { requestId: request.id, clientId, kind: publish ? 'PUBLISHED' : 'REVOKED', version } });
      return { published: publish };
    });
  }
}
