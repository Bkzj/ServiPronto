import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma, type ServiceRequest } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../database/prisma.service.js';
import type { CreateServiceRequestDto } from './service-request.dto.js';
import { validateRequest } from './service-request.validation.js';

@Injectable()
export class ServiceRequestService {
  constructor(private readonly prisma: PrismaService) {}

  private async owner(identityId: string, db: Prisma.TransactionClient) {
    const identity = await db.appIdentity.findUnique({ where: { id: identityId }, include: { clientAccount: true } });
    if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
    const client = identity.clientAccount;
    const address = client?.address as Record<string, unknown> | null;
    if (!client?.isComplete || !client.firstName?.trim() || !client.lastName?.trim() || !client.birthDate || !address || !['street', 'number', 'city'].every((part) => typeof address[part] === 'string' && (address[part] as string).trim())) throw new ConflictException('Completá tu perfil Cliente');
    return client;
  }

  async create(identityId: string, key: string, input: CreateServiceRequestDto) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) throw new BadRequestException('Clave de solicitud inválida');
    key = key.toLowerCase();
    const normalized = {
      categoryId: input.categoryId.toLowerCase(), description: input.description.trim(), timing: input.timing, modality: input.modality,
      scheduledStart: input.scheduledStart ?? null, scheduledEnd: input.scheduledEnd ?? null, timeZone: input.timeZone ?? null,
      address: input.address ? { street: input.address.street.trim(), number: input.address.number.trim(), city: input.address.city.trim() } : null,
      arrivalInstructions: input.arrivalInstructions?.trim() ?? null, recipientName: input.recipientName?.trim() ?? null, recipientContact: input.recipientContact?.trim() ?? null,
      ...(input.savedAddressId ? { savedAddressId: input.savedAddressId.toLowerCase() } : {}),
    };
    const hash = createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const client = await this.owner(identityId, tx);
          const previous = await tx.serviceRequest.findUnique({ where: { clientId_idempotencyKey: { clientId: client.id, idempotencyKey: key } } });
          if (previous) {
            if (previous.requestHash !== hash) throw new ConflictException('La clave ya corresponde a otra solicitud');
            return this.publicDetail(previous);
          }
          const category = await tx.serviceCategory.findUnique({ where: { id: input.categoryId } });
          if (!category?.enabled) throw new BadRequestException('Categoría no disponible');
          if (input.savedAddressId && (input.address || input.arrivalInstructions !== undefined || input.modality !== 'AT_HOME')) throw new BadRequestException('Elegí una sola dirección a domicilio');
          const savedAddress = input.savedAddressId ? await tx.savedAddress.findFirst({ where: { id: input.savedAddressId, clientId: client.id }, select: { street: true, number: true, city: true, instructions: true } }) : null;
          if (input.savedAddressId && !savedAddress) throw new NotFoundException('Dirección no encontrada');
          const address = savedAddress ? { street: savedAddress.street, number: savedAddress.number, city: savedAddress.city } : normalized.address;
          validateRequest(input, category.slug, !!savedAddress);
          const request = await tx.serviceRequest.create({ data: {
            clientId: client.id, categoryId: input.categoryId, idempotencyKey: key, requestHash: hash,
            description: normalized.description, timing: input.timing, modality: input.modality,
            scheduledStart: input.scheduledStart ? new Date(input.scheduledStart) : null,
            scheduledEnd: input.scheduledEnd ? new Date(input.scheduledEnd) : null, timeZone: normalized.timeZone,
            address: address ?? Prisma.JsonNull, arrivalInstructions: savedAddress ? savedAddress.instructions : normalized.arrivalInstructions,
            recipientName: normalized.recipientName, recipientContact: normalized.recipientContact,
          } });
          return this.publicDetail(request);
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
          if (attempt < 2) continue;
          throw new ConflictException('La solicitud cambió. Volvé a intentarlo.');
        }
        throw error;
      }
    }
    throw new ConflictException('No se pudo registrar la solicitud');
  }

  async list(identityId: string, limit: number, cursor?: string) {
    const client = await this.owner(identityId, this.prisma);
    const anchor = cursor ? await this.prisma.serviceRequest.findFirst({ where: { id: cursor, clientId: client.id } }) : null;
    if (cursor && !anchor) throw new NotFoundException('Solicitud no encontrada');
    const rows = await this.prisma.serviceRequest.findMany({ where: { clientId: client.id, ...(anchor ? { OR: [{ createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } }] } : {}) }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit + 1 });
    const items = rows.slice(0, limit).map((row) => ({ id: row.id, categoryId: row.categoryId, description: row.description.slice(0, 160), status: row.status, timing: row.timing, modality: row.modality, scheduledStart: row.scheduledStart, scheduledEnd: row.scheduledEnd, timeZone: row.timeZone, createdAt: row.createdAt }));
    return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
  }

  async detail(identityId: string, id: string) {
    const client = await this.owner(identityId, this.prisma);
    const row = await this.prisma.serviceRequest.findFirst({ where: { id, clientId: client.id } });
    if (!row) throw new NotFoundException('Solicitud no encontrada');
    return this.publicDetail(row);
  }

  async withdraw(identityId: string, id: string) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const client = await this.owner(identityId, tx);
          await tx.$queryRaw`SELECT id FROM service_requests WHERE id = ${id}::uuid AND client_id = ${client.id}::uuid FOR UPDATE`;
          const existing = await tx.serviceRequest.findFirst({ where: { id, clientId: client.id } });
          if (!existing) throw new NotFoundException('Solicitud no encontrada');
          if (existing.status === 'SUBMITTED' && await tx.providerInterest.count({ where: { requestId: id } })) throw new ConflictException('La solicitud tiene intereses y no puede retirarse');
          const changed = await tx.serviceRequest.updateMany({
            where: { id, clientId: client.id, status: 'SUBMITTED' },
            data: { status: 'WITHDRAWN', withdrawnAt: new Date() },
          });
          const row = await tx.serviceRequest.findFirst({ where: { id, clientId: client.id } });
          if (!row) throw new NotFoundException('Solicitud no encontrada');
          if (changed.count === 1) {
            await tx.serviceRequestEvent.create({ data: { requestId: id, actorId: client.id, type: 'WITHDRAWN' } });
          } else if (row.status !== 'WITHDRAWN') {
            throw new ConflictException('La solicitud no puede retirarse en su estado actual');
          }
          return this.publicDetail(row);
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
          if (attempt < 2) continue;
          throw new ConflictException('La solicitud cambió. Volvé a intentarlo.');
        }
        throw error;
      }
    }
    throw new ConflictException('No se pudo retirar la solicitud');
  }

  private publicDetail(row: ServiceRequest) {
    return {
      id: row.id, categoryId: row.categoryId, status: row.status,
      description: row.description, timing: row.timing, modality: row.modality,
      scheduledStart: row.scheduledStart, scheduledEnd: row.scheduledEnd,
      timeZone: row.timeZone, address: row.address,
      arrivalInstructions: row.arrivalInstructions,
      recipientName: row.recipientName, recipientContact: row.recipientContact,
      createdAt: row.createdAt, withdrawnAt: row.withdrawnAt, published: row.published,
    };
  }
}
