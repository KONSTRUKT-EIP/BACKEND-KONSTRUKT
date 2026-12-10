import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { requestWithUser } from '../auth/jwt.strategy';
import { UserRole } from '../../shared/types/roles.enum';
import { RequireSiteAccess } from '../../shared/authorization/site-access.decorator';
import { SiteAccessGuard } from '../../shared/authorization/site-access.guard';
import { ConcreteService } from './concrete.service';
import { CreateConcretePourDto } from './dto/create-concrete-pour.dto';

@ApiTags('Concrete')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, SiteAccessGuard)
@RequireSiteAccess()
@Controller('sites/:siteId/concrete')
export class ConcreteController {
  constructor(private readonly service: ConcreteService) {}

  @Get()
  @Roles(
    UserRole.OWNER,
    UserRole.ADMIN_ORGANIZATION,
    UserRole.CHEF_PROJET,
    UserRole.CONDUCTEUR_TRAVAUX,
  )
  @ApiOperation({
    summary:
      'Suivi des coulages béton : zones, ouvrages (marché, prévu, coulé) et journal',
  })
  @ApiParam({ name: 'siteId', description: 'UUID du chantier' })
  @ApiResponse({ status: 200, description: 'Tableau de bord béton' })
  getDashboard(@Param('siteId', new ParseUUIDPipe()) siteId: string) {
    return this.service.getDashboard(siteId);
  }

  @Post('pours')
  @Roles(
    UserRole.OWNER,
    UserRole.ADMIN_ORGANIZATION,
    UserRole.CHEF_PROJET,
    UserRole.CONDUCTEUR_TRAVAUX,
  )
  @ApiOperation({ summary: 'Saisir un coulage dans le journal' })
  @ApiParam({ name: 'siteId', description: 'UUID du chantier' })
  @ApiResponse({ status: 201, description: 'Coulage enregistré' })
  @ApiResponse({ status: 404, description: 'Ouvrage introuvable' })
  createPour(
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
    @Body() dto: CreateConcretePourDto,
    @Request() request: requestWithUser,
  ) {
    return this.service.createPour(siteId, dto, request.user?.userId);
  }

  @Delete('pours/:pourId')
  @Roles(
    UserRole.OWNER,
    UserRole.ADMIN_ORGANIZATION,
    UserRole.CHEF_PROJET,
    UserRole.CONDUCTEUR_TRAVAUX,
  )
  @ApiOperation({ summary: 'Supprimer un coulage du journal' })
  @ApiParam({ name: 'siteId', description: 'UUID du chantier' })
  @ApiParam({ name: 'pourId', description: 'UUID du coulage' })
  @ApiResponse({ status: 200, description: 'Coulage supprimé' })
  @ApiResponse({ status: 404, description: 'Coulage introuvable' })
  deletePour(
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
    @Param('pourId', new ParseUUIDPipe()) pourId: string,
  ) {
    return this.service.deletePour(siteId, pourId);
  }
}
