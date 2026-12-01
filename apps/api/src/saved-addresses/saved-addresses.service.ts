import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import type { SavedAddressDto } from './saved-addresses.dto.js';

const projection = {
  id: true,
  label: true,
  street: true,
  number: true,
  city: true,
  instructions: true,
  createdAt: true,
} as const;

@Injectable()
export class SavedAddressesService {
  constructor(private readonly prisma: PrismaService) {}

  private async owner(
    identityId: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<string> {
    const identity = await db.appIdentity.findUnique({
      where: { id: identityId },
      include: { clientAccount: true },
    });
    if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt)
      throw new UnauthorizedException('Sesión inválida');
    if (!identity.clientAccount)
      throw new ConflictException('Creá tu perfil Cliente');
    return identity.clientAccount.id;
  }

  async list(identityId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const clientId = await this.owner(identityId, tx);
        return tx.savedAddress.findMany({
          where: { clientId },
          select: projection,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async create(identityId: string, input: SavedAddressDto) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const clientId = await this.owner(identityId, tx);
            if ((await tx.savedAddress.count({ where: { clientId } })) >= 50)
              throw new ConflictException(
                'Alcanzaste el límite de direcciones guardadas',
              );
            return tx.savedAddress.create({
              data: {
                clientId,
                label: input.label.trim(),
                street: input.street.trim(),
                number: input.number.trim(),
                city: input.city.trim(),
                instructions: input.instructions?.trim() || null,
              },
              select: projection,
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        ) {
          if (attempt < 2) continue;
          throw new ConflictException('La lista cambió. Volvé a intentarlo.');
        }
        throw error;
      }
    }
    throw new ConflictException('No se pudo guardar la dirección');
  }

  async remove(identityId: string, id: string) {
    await this.prisma.$transaction(
      async (tx) => {
        const clientId = await this.owner(identityId, tx);
        const result = await tx.savedAddress.deleteMany({
          where: { id, clientId },
        });
        if (!result.count)
          throw new NotFoundException('Dirección no encontrada');
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(identityId: string, id: string, input: SavedAddressDto) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const clientId = await this.owner(identityId, tx);
          const result = await tx.savedAddress.updateMany({
            where: { id, clientId },
            data: {
              label: input.label.trim(),
              street: input.street.trim(),
              number: input.number.trim(),
              city: input.city.trim(),
              instructions: input.instructions?.trim() || null,
            },
          });
          if (!result.count)
            throw new NotFoundException('Dirección no encontrada');
          return tx.savedAddress.findFirstOrThrow({
            where: { id, clientId },
            select: projection,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException('La dirección cambió. Volvé a intentarlo.');
      }
      throw error;
    }
  }
}
