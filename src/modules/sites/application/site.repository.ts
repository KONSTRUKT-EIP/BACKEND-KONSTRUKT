export const SITE_REPOSITORY = Symbol('SITE_REPOSITORY');

export interface SiteWriteData {
  name: string;
  address: string;
  city: string;
  postalCode: string;
  startDate: string;
  endDate?: string;
  status: string;
  budget: number;
}

export interface SiteUpdateData {
  name?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  startDate?: string;
  endDate?: string | null;
  status?: string;
  budget?: number;
}

export interface SiteRecord {
  id: string;
  organizationId: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  startDate: Date;
  endDate: Date | null;
  status: string;
  budget: number | string | { toString(): string };
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
}

export interface SiteListRecord extends SiteRecord {
  zones: {
    tasks: {
      status: string;
      progress: { progressPercent: number }[];
    }[];
  }[];
}

export interface SiteRepository {
  findAll(
    organizationId: string,
    includeArchived: boolean,
  ): Promise<SiteListRecord[]>;
  findById(organizationId: string, siteId: string): Promise<SiteRecord | null>;
  create(organizationId: string, data: SiteWriteData): Promise<SiteRecord>;
  update(
    organizationId: string,
    siteId: string,
    data: SiteUpdateData,
  ): Promise<SiteRecord | null>;
  archive(
    organizationId: string,
    siteId: string,
    archivedAt: Date,
  ): Promise<boolean>;
}
