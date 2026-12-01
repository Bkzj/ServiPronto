import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../database/prisma.service.js';
import { SavedAddressesService } from './saved-addresses.service.js';

describe('direcciones guardadas', () => {
  it('responde 409 si una edición entra en conflicto de concurrencia', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('conflict', {
      code: 'P2034',
      clientVersion: '6.12.0',
    });
    const service = new SavedAddressesService({
      $transaction: vi.fn().mockRejectedValue(error),
    } as unknown as PrismaService);
    await expect(
      service.update('identity', 'address', {
        label: 'Casa',
        street: 'Calle',
        number: '1',
        city: 'Tandil',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it('no permite editar una dirección ajena', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const tx = {
      appIdentity: {
        findUnique: vi
          .fn()
          .mockResolvedValue({
            status: 'ACTIVE',
            phoneVerifiedAt: new Date(),
            clientAccount: { id: 'owner' },
          }),
      },
      savedAddress: { updateMany },
    };
    const service = new SavedAddressesService({
      $transaction: (callback: (value: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaService);
    await expect(
      service.update('identity', 'address', {
        label: 'Casa',
        street: 'Calle',
        number: '1',
        city: 'Tandil',
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'address', clientId: 'owner' } }),
    );
  });
  it('impide guardar más de 50 direcciones', async () => {
    const create = vi.fn();
    const tx = {
      appIdentity: {
        findUnique: vi
          .fn()
          .mockResolvedValue({
            status: 'ACTIVE',
            phoneVerifiedAt: new Date(),
            clientAccount: { id: 'owner' },
          }),
      },
      savedAddress: { count: vi.fn().mockResolvedValue(50), create },
    };
    const service = new SavedAddressesService({
      $transaction: (callback: (value: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaService);
    await expect(
      service.create('identity', {
        label: 'Casa',
        street: 'Calle',
        number: '1',
        city: 'Tandil',
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(create).not.toHaveBeenCalled();
  });
  it('verifica al titular y crea dentro de una misma transacción', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'address' });
    const tx = {
      appIdentity: {
        findUnique: vi
          .fn()
          .mockResolvedValue({
            status: 'ACTIVE',
            phoneVerifiedAt: new Date(),
            clientAccount: { id: 'owner' },
          }),
      },
      savedAddress: { count: vi.fn().mockResolvedValue(0), create },
    };
    const transaction = vi.fn(async (callback: (value: typeof tx) => unknown) =>
      callback(tx),
    );
    const service = new SavedAddressesService({
      $transaction: transaction,
    } as unknown as PrismaService);
    await service.create('identity', {
      label: ' Casa ',
      street: ' Calle ',
      number: ' 1 ',
      city: ' Tandil ',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          clientId: 'owner',
          label: 'Casa',
          street: 'Calle',
        }),
      }),
    );
    expect(transaction).toHaveBeenCalledOnce();
  });
  it('lista solamente direcciones del cliente autenticado', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prisma = {
      appIdentity: {
        findUnique: vi
          .fn()
          .mockResolvedValue({
            status: 'ACTIVE',
            phoneVerifiedAt: new Date(),
            clientAccount: { id: 'owner' },
          }),
      },
      savedAddress: { findMany },
    };
    await new SavedAddressesService({
      $transaction: (callback: (value: typeof prisma) => unknown) =>
        callback(prisma),
    } as unknown as PrismaService).list('identity');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { clientId: 'owner' } }),
    );
  });

  it('rechaza identidades suspendidas aunque tengan cuenta', async () => {
    const prisma = {
      appIdentity: {
        findUnique: vi
          .fn()
          .mockResolvedValue({
            status: 'SUSPENDED',
            phoneVerifiedAt: new Date(),
            clientAccount: { id: 'owner' },
          }),
      },
    };
    await expect(
      new SavedAddressesService({
        $transaction: (callback: (value: typeof prisma) => unknown) =>
          callback(prisma),
      } as unknown as PrismaService).list('identity'),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('no revela ni elimina direcciones de otro titular', async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      appIdentity: {
        findUnique: vi
          .fn()
          .mockResolvedValue({
            status: 'ACTIVE',
            phoneVerifiedAt: new Date(),
            clientAccount: { id: 'owner' },
          }),
      },
      savedAddress: { deleteMany },
    };
    const service = new SavedAddressesService({
      $transaction: (callback: (value: typeof prisma) => unknown) =>
        callback(prisma),
    } as unknown as PrismaService);
    await expect(service.remove('identity', 'address')).rejects.toMatchObject({
      status: 404,
    });
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: 'address', clientId: 'owner' },
    });
  });
});
