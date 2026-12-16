import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/prisma/prisma.module';
import { SiteAccessModule } from '../../shared/authorization/site-access.module';
import { ConcreteController } from './concrete.controller';
import { ConcreteService } from './concrete.service';

@Module({
  imports: [PrismaModule, SiteAccessModule],
  controllers: [ConcreteController],
  providers: [ConcreteService],
})
export class ConcreteModule {}
