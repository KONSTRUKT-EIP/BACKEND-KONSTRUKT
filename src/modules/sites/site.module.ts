import { Module } from '@nestjs/common';
import { SiteController } from './site.controller';
import { SiteService } from './site.service';
import { PrismaModule } from '../../lib/prisma/prisma.module';
import { SiteAccessModule } from '../../shared/authorization/site-access.module';
import { SiteManagementService } from './application/site-management.service';
import { SITE_REPOSITORY } from './application/site.repository';
import { PrismaSiteRepository } from './infrastructure/prisma-site.repository';

@Module({
  imports: [PrismaModule, SiteAccessModule],
  controllers: [SiteController],
  providers: [
    SiteService,
    SiteManagementService,
    PrismaSiteRepository,
    {
      provide: SITE_REPOSITORY,
      useExisting: PrismaSiteRepository,
    },
  ],
  exports: [SiteService, SiteManagementService],
})
export class SiteModule {}
