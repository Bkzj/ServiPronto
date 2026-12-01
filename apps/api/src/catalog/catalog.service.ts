import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  categories() {
    return this.prisma.serviceCategory.findMany({
      where: { enabled: true }, select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' },
    });
  }

  providers(categoryId?: string) {
    return this.prisma.providerAccount.findMany({
      where: {
        status: 'APPROVED', identity: { status: 'ACTIVE', phoneVerifiedAt: { not: null } },
        initialCategory: { enabled: true, ...(categoryId ? { id: categoryId } : {}) },
      },
      select: {
        id: true, firstName: true, lastName: true, tasks: true, taskClarification: true,
        modality: true, experience: true, initialCategory: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
      take: 100,
    });
  }
}
