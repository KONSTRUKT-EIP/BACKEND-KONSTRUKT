import { Injectable } from '@nestjs/common';
import { SiteStatus } from '@prisma/client';
import { PrismaService } from '../../../lib/prisma/prisma.service';
import {
  type SiteListRecord,
  type SiteRecord,
  type SiteRepository,
  type SiteUpdateData,
  type SiteWriteData,
} from '../application/site.repository';

@Injectable()
export class PrismaSiteRepository implements SiteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    organizationId: string,
    includeArchived: boolean,
  ): Promise<SiteListRecord[]> {
    return this.prisma.site.findMany({
      where: {
        organizationId,
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        organization: { select: { id: true, name: true } },
        _count: { select: { resources: true, deliveries: true } },
        photo: { select: { updatedAt: true } },
        zones: {
          select: {
            tasks: {
              select: {
                status: true,
                progress: {
                  select: { progressPercent: true },
                  orderBy: { date: 'desc' },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });
  }

  async findById(
    organizationId: string,
    siteId: string,
  ): Promise<SiteRecord | null> {
    return this.prisma.site.findFirst({
      where: { id: siteId, organizationId },
      include: {
        organization: { select: { id: true, name: true } },
        resources: { orderBy: { name: 'asc' } },
        _count: { select: { deliveries: true, documents: true } },
        photo: { select: { updatedAt: true } },
      },
    });
  }

  async create(
    organizationId: string,
    data: SiteWriteData,
  ): Promise<SiteRecord> {
    return this.prisma.site.create({
      data: {
        organizationId,
        name: data.name,
        address: data.address,
        city: data.city,
        postalCode: data.postalCode,
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : null,
        status: data.status as SiteStatus,
        budget: data.budget,
      },
      include: { organization: { select: { id: true, name: true } } },
    });
  }

  async update(
    organizationId: string,
    siteId: string,
    data: SiteUpdateData,
  ): Promise<SiteRecord | null> {
    const result = await this.prisma.site.updateMany({
      where: { id: siteId, organizationId, archivedAt: null },
      data: {
        name: data.name,
        address: data.address,
        city: data.city,
        postalCode: data.postalCode,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate:
          data.endDate === null
            ? null
            : data.endDate
              ? new Date(data.endDate)
              : undefined,
        status: data.status as SiteStatus | undefined,
        budget: data.budget,
      },
    });
    if (result.count === 0) return null;
    return this.findById(organizationId, siteId);
  }

  async archive(
    organizationId: string,
    siteId: string,
    archivedAt: Date,
  ): Promise<boolean> {
    const result = await this.prisma.site.updateMany({
      where: { id: siteId, organizationId, archivedAt: null },
      data: { archivedAt },
    });
    if (result.count > 0) return true;

    const existing = await this.prisma.site.findFirst({
      where: { id: siteId, organizationId, archivedAt: { not: null } },
      select: { id: true },
    });
    return existing !== null;
  }
}
