import { PrismaSiteRepository } from '../../../src/modules/sites/infrastructure/prisma-site.repository';
import { PrismaService } from '../../../src/lib/prisma/prisma.service';
import type { SiteUpdateData } from '../../../src/modules/sites/application/site.repository';

describe('PrismaSiteRepository', () => {
  let repository: PrismaSiteRepository;
  let site: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
    create: jest.Mock;
    updateMany: jest.Mock;
  };

  beforeEach(() => {
    site = {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      updateMany: jest.fn(),
    };
    repository = new PrismaSiteRepository({ site } as unknown as PrismaService);
  });

  it('scopes the default list to the organization and active sites', async () => {
    await repository.findAll('org-auth', false);

    expect(site.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-auth', archivedAt: null },
      }),
    );
  });

  it('includes archived sites only when explicitly requested', async () => {
    await repository.findAll('org-auth', true);

    expect(site.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-auth' },
      }),
    );
  });

  it('scopes detail reads to the authenticated organization', async () => {
    await repository.findById('org-auth', 'site-1');

    expect(site.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'site-1', organizationId: 'org-auth' },
      }),
    );
  });

  it('sets the authenticated organization during creation, ignoring client fields', async () => {
    site.create.mockResolvedValue({ id: 'site-1' });
    const data = {
      name: 'Site',
      address: '1 rue',
      city: 'Paris',
      postalCode: '75001',
      startDate: '2026-01-01',
      status: 'EN_COURS',
      budget: 1000,
      organizationId: 'org-from-client',
    };

    await repository.create('org-from-auth', data);

    expect(site.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-from-auth',
        name: 'Site',
        address: '1 rue',
        city: 'Paris',
        postalCode: '75001',
        startDate: new Date('2026-01-01'),
        endDate: null,
        status: 'EN_COURS',
        budget: 1000,
      },
      include: { organization: { select: { id: true, name: true } } },
    });
  });

  it('updates only active sites belonging to the organization', async () => {
    site.updateMany.mockResolvedValue({ count: 0 });
    const data: SiteUpdateData & {
      organizationId: string;
      archivedAt: Date;
    } = {
      name: 'Updated',
      organizationId: 'org-from-client',
      archivedAt: new Date(),
    };

    await expect(
      repository.update('org-auth', 'site-1', data),
    ).resolves.toBeNull();
    expect(site.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'site-1',
        organizationId: 'org-auth',
        archivedAt: null,
      },
      data: {
        name: 'Updated',
        address: undefined,
        city: undefined,
        postalCode: undefined,
        startDate: undefined,
        endDate: undefined,
        status: undefined,
        budget: undefined,
      },
    });
  });

  it('clears the optional end date when explicitly set to null', async () => {
    site.updateMany.mockResolvedValue({ count: 0 });

    await repository.update('org-auth', 'site-1', { endDate: null });

    expect(site.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'site-1',
        organizationId: 'org-auth',
        archivedAt: null,
      },
      data: {
        name: undefined,
        address: undefined,
        city: undefined,
        postalCode: undefined,
        startDate: undefined,
        endDate: null,
        status: undefined,
        budget: undefined,
      },
    });
  });

  it('archives within the organization without deleting related data', async () => {
    site.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.archive('org-auth', 'site-1', new Date('2026-12-01')),
    ).resolves.toBe(true);
    expect(site.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'site-1',
        organizationId: 'org-auth',
        archivedAt: null,
      },
      data: { archivedAt: new Date('2026-12-01') },
    });
  });
});
