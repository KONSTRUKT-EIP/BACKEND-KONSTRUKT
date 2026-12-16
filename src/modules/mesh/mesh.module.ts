import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/prisma/prisma.module';
import { SiteAccessModule } from '../../shared/authorization/site-access.module';
import { MeshController } from './mesh.controller';
import { MeshService } from './mesh.service';

@Module({
  imports: [PrismaModule, SiteAccessModule],
  controllers: [MeshController],
  providers: [MeshService],
})
export class MeshModule {}
