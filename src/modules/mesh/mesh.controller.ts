import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { MeshService } from './mesh.service';
import { CreateMeshOrderDto } from './dto/create-mesh-order.dto';
import { UpdatePanelStockDto } from './dto/update-panel-stock.dto';

@ApiTags('Armature TS')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, SiteAccessGuard)
@RequireSiteAccess()
@Controller('sites/:siteId/mesh')
export class MeshController {
  constructor(private readonly service: MeshService) {}

  @Get()
  @Roles(
    UserRole.OWNER,
    UserRole.ADMIN_ORGANIZATION,
    UserRole.CHEF_PROJET,
    UserRole.CONDUCTEUR_TRAVAUX,
  )
  @ApiOperation({
    summary:
      'Suivi des treillis soudés : panneaux par type, plans, commandes et budget',
  })
  @ApiParam({ name: 'siteId', description: 'UUID du chantier' })
  @ApiResponse({ status: 200, description: 'Tableau de bord armature TS' })
  getDashboard(@Param('siteId', new ParseUUIDPipe()) siteId: string) {
    return this.service.getDashboard(siteId);
  }

  @Post('orders')
  @Roles(
    UserRole.OWNER,
    UserRole.ADMIN_ORGANIZATION,
    UserRole.CHEF_PROJET,
    UserRole.CONDUCTEUR_TRAVAUX,
  )
  @ApiOperation({ summary: 'Enregistrer une commande de panneaux' })
  @ApiParam({ name: 'siteId', description: 'UUID du chantier' })
  @ApiResponse({ status: 201, description: 'Commande enregistrée' })
  @ApiResponse({ status: 404, description: 'Type de panneau introuvable' })
  createOrder(
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
    @Body() dto: CreateMeshOrderDto,
    @Request() request: requestWithUser,
  ) {
    return this.service.createOrder(siteId, dto, request.user?.userId);
  }

  @Patch('panel-types/:panelTypeId/stock')
  @Roles(
    UserRole.OWNER,
    UserRole.ADMIN_ORGANIZATION,
    UserRole.CHEF_PROJET,
    UserRole.CONDUCTEUR_TRAVAUX,
  )
  @ApiOperation({ summary: 'Saisir le stock réel compté sur chantier' })
  @ApiParam({ name: 'siteId', description: 'UUID du chantier' })
  @ApiParam({ name: 'panelTypeId', description: 'UUID du type de panneau' })
  @ApiResponse({ status: 200, description: 'Stock mis à jour' })
  @ApiResponse({ status: 404, description: 'Type de panneau introuvable' })
  updatePanelStock(
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
    @Param('panelTypeId', new ParseUUIDPipe()) panelTypeId: string,
    @Body() dto: UpdatePanelStockDto,
  ) {
    return this.service.updatePanelStock(siteId, panelTypeId, dto);
  }
}
