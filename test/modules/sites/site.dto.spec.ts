import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateSiteDto } from '../../../src/modules/sites/dto/create-site.dto';
import { QuerySitesDto } from '../../../src/modules/sites/dto/query-sites.dto';
import { UpdateSiteDto } from '../../../src/modules/sites/dto/update-site.dto';

describe('site DTOs', () => {
  it('rejects organizationId from the create request', async () => {
    const dto = plainToInstance(CreateSiteDto, {
      name: 'Chantier test',
      address: '1 rue du test',
      city: 'Paris',
      postalCode: '75001',
      startDate: '2026-01-01',
      status: 'EN_COURS',
      budget: 1200,
      organizationId: 'org-from-client',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property)).toContain('organizationId');
  });

  it('rejects organizationId as a list filter', async () => {
    const dto = plainToInstance(QuerySitesDto, {
      organizationId: 'org-from-client',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property)).toContain('organizationId');
  });

  it('rejects organizationId from update requests', async () => {
    const dto = plainToInstance(UpdateSiteDto, {
      name: 'Site updated',
      organizationId: 'org-from-client',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property)).toContain('organizationId');
  });

  it('accepts clearing an optional site end date', async () => {
    const dto = plainToInstance(UpdateSiteDto, { endDate: null });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('transforms the explicit archived-sites query flag', async () => {
    const dto = plainToInstance(QuerySitesDto, { includeArchived: 'true' });

    expect(dto.includeArchived).toBe(true);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects invalid archived-sites query values', async () => {
    const dto = plainToInstance(QuerySitesDto, {
      includeArchived: 'sometimes',
    });

    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'includeArchived' }),
      ]),
    );
  });
});
