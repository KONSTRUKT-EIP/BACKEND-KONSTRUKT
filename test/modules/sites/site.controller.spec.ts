import {
  SITE_ACCESS_KEY,
  SITE_PERMISSION_KEY,
} from '../../../src/shared/authorization/site-access.decorator';
import { SiteAccessGuard } from '../../../src/shared/authorization/site-access.guard';
import { SiteAction } from '../../../src/shared/authorization/site-policies';
import { SiteController } from '../../../src/modules/sites/site.controller';
import { SiteManagementService } from '../../../src/modules/sites/application/site-management.service';
import { SiteService } from '../../../src/modules/sites/site.service';
import { CreateSiteDto } from '../../../src/modules/sites/dto/create-site.dto';

describe('SiteController', () => {
  const handlerOf = (name: string): unknown =>
    Object.getOwnPropertyDescriptor(SiteController.prototype, name)?.value;

  const handlers = ['archive', 'getPhoto', 'setPhoto', 'removePhoto'] as const;

  it('uses the authenticated organization when creating a site', async () => {
    const create = jest.fn();
    const management = { create } as unknown as SiteManagementService;
    const photos = {} as SiteService;
    const controller = new SiteController(photos, management);
    const dto = Object.assign(new CreateSiteDto(), {
      organizationId: 'org-supplied-by-client',
    });

    await controller.create(dto, {
      user: { userId: 'user-1', organizationId: 'org-from-auth' },
    });

    expect(create).toHaveBeenCalledWith(dto, 'org-from-auth');
  });

  it('uses the authenticated organization and archive query when listing sites', async () => {
    const findAll = jest.fn();
    const management = { findAll } as unknown as SiteManagementService;
    const controller = new SiteController({} as SiteService, management);

    await controller.findAll(
      { includeArchived: true },
      { user: { userId: 'user-1', organizationId: 'org-from-auth' } },
    );

    expect(findAll).toHaveBeenCalledWith('org-from-auth', true);
  });

  it('archives via the application use case', async () => {
    const archive = jest.fn();
    const management = { archive } as unknown as SiteManagementService;
    const controller = new SiteController({} as SiteService, management);

    await controller.archive('site-1', {
      user: { userId: 'user-1', organizationId: 'org-from-auth' },
    });

    expect(archive).toHaveBeenCalledWith('site-1', 'org-from-auth');
  });

  it.each(handlers)('restreint %s aux membres du chantier cible', (handler) => {
    const method = handlerOf(handler) as object;

    expect(Reflect.getMetadata(SITE_ACCESS_KEY, method)).toEqual({
      source: 'param',
      name: 'id',
      optional: false,
    });
    expect(Reflect.getMetadata('__guards__', method)).toContain(
      SiteAccessGuard,
    );
  });

  it('exige le droit de consultation pour lire la photo', () => {
    expect(
      Reflect.getMetadata(SITE_PERMISSION_KEY, handlerOf('getPhoto') as object),
    ).toBe(SiteAction.VIEW_SITE);
  });

  it('exige le droit de suppression pour archiver un chantier', () => {
    expect(
      Reflect.getMetadata(SITE_PERMISSION_KEY, handlerOf('archive') as object),
    ).toBe(SiteAction.DELETE_SITE);
  });
});
