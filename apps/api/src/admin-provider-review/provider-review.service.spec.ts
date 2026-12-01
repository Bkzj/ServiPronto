import { describe, expect, it, vi } from 'vitest';
import { ConflictException, BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service.js';
import { ProviderReviewService } from './provider-review.service.js';

function setup(status = 'IN_REVIEW', count = 1) {
  const tx = {
    providerAccount: {
      findUnique: vi.fn().mockResolvedValue({ id: 'p', status, presentationVersion: 2 }),
      updateMany: vi.fn().mockResolvedValue({ count }),
    },
    providerPresentation: { findUnique: vi.fn().mockResolvedValue({ id: 'snapshot', firstName: 'Ana', lastName: 'Pérez', tasks: ['Reparación'], modality: 'domicilio', coverage: { city: 'Tandil' }, availability: 'Lunes', experience: 'Cinco años', indicativePrice: 0, hourlyRate: null }) },
    providerReviewDecision: { create: vi.fn().mockResolvedValue({}) },
  };
  const prisma = { $transaction: vi.fn((callback: (t: typeof tx) => unknown) => callback(tx)) };
  return { tx, service: new ProviderReviewService(prisma as unknown as PrismaService) };
}

describe('revisión administrativa de proveedor', () => {
  it('registra la decisión vinculada a la presentación vigente', async () => {
    const { service, tx } = setup();
    await expect(service.decide('p', 'admin', 'CHANGES_REQUIRED', 2, '  Falta detalle  ')).resolves.toEqual({ providerId: 'p', status: 'CHANGES_REQUIRED', reason: 'Falta detalle' });
    expect(tx.providerReviewDecision.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ presentationId: 'snapshot', adminId: 'admin', previousStatus: 'IN_REVIEW', resultingStatus: 'CHANGES_REQUIRED' }) }));
    expect(tx.providerAccount.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'p', status: 'IN_REVIEW', presentationVersion: 2 } }));
  });

  it('exige motivo para rechazos y no registra una decisión', async () => {
    const { service, tx } = setup();
    await expect(service.decide('p', 'admin', 'REJECTED', 2, ' ')).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.providerReviewDecision.create).not.toHaveBeenCalled();
  });

  it('impide revisar dos veces o ante una transición concurrente', async () => {
    const resolved = setup('APPROVED');
    await expect(resolved.service.decide('p', 'admin', 'APPROVED', 2)).rejects.toBeInstanceOf(ConflictException);
    const concurrent = setup('IN_REVIEW', 0);
    await expect(concurrent.service.decide('p', 'admin', 'APPROVED', 2)).rejects.toBeInstanceOf(ConflictException);
    expect(concurrent.tx.providerReviewDecision.create).not.toHaveBeenCalled();
  });

  it('rechaza una versión distinta a la que revisó el administrador', async () => {
    const { service, tx } = setup();
    await expect(service.decide('p', 'admin', 'APPROVED', 1)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.providerAccount.updateMany).not.toHaveBeenCalled();
    expect(tx.providerReviewDecision.create).not.toHaveBeenCalled();
  });

  it('impide aprobar una presentación incompleta sin cambiar estado ni crear decisión', async () => {
    const { service, tx } = setup();
    tx.providerPresentation.findUnique.mockResolvedValueOnce({ id: 'snapshot', firstName: '', lastName: 'Pérez', tasks: [], modality: 'domicilio', coverage: { city: 'Tandil' }, availability: 'Lunes', experience: 'Experiencia', indicativePrice: 0, hourlyRate: null });
    await expect(service.decide('p', 'admin', 'APPROVED', 2)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.providerAccount.updateMany).not.toHaveBeenCalled();
    expect(tx.providerReviewDecision.create).not.toHaveBeenCalled();
  });

  it('impide aprobar una presentación con precio negativo almacenado', async () => {
    const { service, tx } = setup();
    tx.providerPresentation.findUnique.mockResolvedValueOnce({ id: 'snapshot', firstName: 'Ana', lastName: 'Pérez', tasks: ['Reparación'], modality: 'domicilio', coverage: { city: 'Tandil' }, availability: 'Lunes', experience: 'Experiencia', indicativePrice: -1, hourlyRate: null });
    await expect(service.decide('p', 'admin', 'APPROVED', 2)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.providerAccount.updateMany).not.toHaveBeenCalled();
  });

  it('impide aprobar una presentación con precio no finito almacenado', async () => {
    const { service, tx } = setup();
    tx.providerPresentation.findUnique.mockResolvedValueOnce({ id: 'snapshot', firstName: 'Ana', lastName: 'Pérez', tasks: ['Reparación'], modality: 'domicilio', coverage: { city: 'Tandil' }, availability: 'Lunes', experience: 'Experiencia', indicativePrice: Number.NaN, hourlyRate: null });
    await expect(service.decide('p', 'admin', 'APPROVED', 2)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.providerAccount.updateMany).not.toHaveBeenCalled();
  });
});
