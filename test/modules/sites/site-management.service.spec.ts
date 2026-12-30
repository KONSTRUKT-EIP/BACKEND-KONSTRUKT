import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SiteManagementService } from '../../../src/modules/sites/application/site-management.service';
import type { SiteRepository } from '../../../src/modules/sites/application/site.repository';

describe('SiteManagementService', () => {
  let service: SiteManagementService;
  let repository: jest.Mocked<SiteRepository>;

  beforeEach(() => {
    repository = {
      findAll: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      archive: jest.fn(),
    };
    service = new SiteManagementService(repository);
  });

  it('lists only the authenticated organization and excludes archived sites by default', async () => {
    repository.findAll.mockResolvedValue([
      {
        id: 'site-1',
        organizationId: 'org-auth',
        name: 'Site',
        address: '1 rue',
        city: 'Paris',
        postalCode: '75001',
        startDate: new Date('2026-01-01'),
        endDate: null,
        status: 'EN_COURS',
        budget: 1000,
        createdAt: new Date(),
        updatedAt: new Date(),
        archivedAt: null,
        zones: [{ tasks: [{ status: 'EN_COURS', progress: [] }] }],
      },
    ]);

    const sites = await service.findAll('org-auth');

    expect(repository.findAll.mock.calls).toContainEqual(['org-auth', false]);
    expect(sites[0]).toMatchObject({
      organizationId: 'org-auth',
      progressPct: 0,
    });
    expect(sites[0]).not.toHaveProperty('zones');
  });

  it('supports explicitly including archived sites', async () => {
    repository.findAll.mockResolvedValue([]);

    await service.findAll('org-auth', true);

    expect(repository.findAll.mock.calls).toContainEqual(['org-auth', true]);
  });

  it('does not query any organization when authentication has no organization', async () => {
    await expect(service.findAll(null)).resolves.toEqual([]);
    expect(repository.findAll.mock.calls).toHaveLength(0);
  });

  it('uses only the authenticated organization when creating', async () => {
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

    await service.create(data, 'org-from-auth');

    expect(repository.create.mock.calls).toContainEqual([
      'org-from-auth',
      data,
    ]);
  });

  it('requires an authenticated organization to create a site', async () => {
    await expect(
      service.create(
        {
          name: 'Site',
          address: '1 rue',
          city: 'Paris',
          postalCode: '75001',
          startDate: '2026-01-01',
          status: 'EN_COURS',
          budget: 1000,
        },
        null,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(repository.create.mock.calls).toHaveLength(0);
  });

  it('hides sites from other organizations on read and update', async () => {
    repository.findById.mockResolvedValue(null);
    repository.update.mockResolvedValue(null);

    await expect(service.findOne('site-1', 'org-auth')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.update('site-1', { name: 'Updated' }, 'org-auth'),
    ).rejects.toThrow(NotFoundException);
    expect(repository.findById.mock.calls).toContainEqual([
      'org-auth',
      'site-1',
    ]);
    expect(repository.update.mock.calls).toContainEqual([
      'org-auth',
      'site-1',
      { name: 'Updated' },
    ]);
  });

  it('archives using the authenticated organization and treats repeated archive as success', async () => {
    repository.archive.mockResolvedValue(true);

    await expect(service.archive('site-1', 'org-auth')).resolves.toEqual({
      message: 'Site archivé',
    });
    expect(repository.archive.mock.calls).toEqual([
      ['org-auth', 'site-1', expect.any(Date)],
    ]);
  });

  it('does not reveal a site from another organization when archiving', async () => {
    repository.archive.mockResolvedValue(false);

    await expect(service.archive('site-1', 'org-auth')).rejects.toThrow(
      NotFoundException,
    );
  });
});
