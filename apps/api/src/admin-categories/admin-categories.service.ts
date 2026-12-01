import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class AdminCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.serviceCategory.findMany({
      select: { id: true, name: true, slug: true, enabled: true, opportunitiesEnabled: true },
      orderBy: { name: 'asc' },
    });
  }

  async setOpportunitiesEnabled(id: string, enabled: boolean, adminId: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; name: string; slug: string; enabled: boolean; opportunitiesEnabled: boolean }>>`SELECT id, name, slug, enabled, opportunities_enabled AS "opportunitiesEnabled" FROM service_categories WHERE id = ${id}::uuid FOR UPDATE`;
      const category = rows[0];
      if (!category) throw new NotFoundException('Categoría no encontrada');
      if (category.opportunitiesEnabled === enabled) return category;
      const updated = await tx.serviceCategory.update({ where: { id }, data: { opportunitiesEnabled: enabled }, select: { id: true, name: true, slug: true, enabled: true, opportunitiesEnabled: true } });
      await tx.categoryOpportunityAuthorizationEvent.create({ data: { categoryId: id, adminId, previousEnabled: category.opportunitiesEnabled, enabled, reason: reason?.trim() || null } });
      return updated;
    });
  }

  async setEnabled(id: string, enabled: boolean, adminId: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; name: string; slug: string; enabled: boolean }>>`SELECT id, name, slug, enabled FROM service_categories WHERE id = ${id}::uuid FOR UPDATE`;
      const category = rows[0];
      if (!category) throw new NotFoundException('Categoría no encontrada');
      if (category.enabled === enabled) return category;
      const updated = await tx.serviceCategory.update({ where: { id }, data: { enabled }, select: { id: true, name: true, slug: true, enabled: true } });
      await tx.categoryAvailabilityEvent.create({ data: { categoryId: id, adminId, previousEnabled: category.enabled, enabled, reason: reason?.trim() || null } });
      return updated;
    });
  }
}
