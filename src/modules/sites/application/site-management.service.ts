import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SITE_REPOSITORY,
  type SiteRepository,
  type SiteUpdateData,
  type SiteWriteData,
} from './site.repository';
import { calculateWorkProgress } from '../domain/site-progress';

@Injectable()
export class SiteManagementService {
  constructor(
    @Inject(SITE_REPOSITORY)
    private readonly sites: SiteRepository,
  ) {}

  async findAll(
    organizationId: string | null | undefined,
    includeArchived = false,
  ) {
    if (!organizationId) return [];

    const records = await this.sites.findAll(organizationId, includeArchived);
    return records.map(({ zones, ...site }) => ({
      ...site,
      progressPct: calculateWorkProgress(zones.flatMap((zone) => zone.tasks)),
    }));
  }

  async findOne(siteId: string, organizationId: string | null | undefined) {
    if (!organizationId) {
      throw new NotFoundException(`Site ${siteId} introuvable`);
    }

    const site = await this.sites.findById(organizationId, siteId);
    if (!site) throw new NotFoundException(`Site ${siteId} introuvable`);
    return site;
  }

  async create(data: SiteWriteData, organizationId: string | null | undefined) {
    if (!organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    return this.sites.create(organizationId, data);
  }

  async update(
    siteId: string,
    data: SiteUpdateData,
    organizationId: string | null | undefined,
  ) {
    if (!organizationId) {
      throw new NotFoundException(`Site ${siteId} introuvable`);
    }

    const site = await this.sites.update(organizationId, siteId, data);
    if (!site) throw new NotFoundException(`Site ${siteId} introuvable`);
    return site;
  }

  async archive(siteId: string, organizationId: string | null | undefined) {
    if (!organizationId) {
      throw new NotFoundException(`Site ${siteId} introuvable`);
    }

    const archived = await this.sites.archive(
      organizationId,
      siteId,
      new Date(),
    );
    if (!archived) throw new NotFoundException(`Site ${siteId} introuvable`);
    return { message: 'Site archivé' };
  }
}
