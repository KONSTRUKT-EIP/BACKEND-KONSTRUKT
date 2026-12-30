import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service';
import { CreateMeshOrderDto } from './dto/create-mesh-order.dto';
import { UpdatePanelStockDto } from './dto/update-panel-stock.dto';

// Couverture d'une ligne de plan par les panneaux commandés
export type Coverage = 'ORDERED' | 'PARTIAL' | 'NOT_ORDERED';

const toNumber = (value: Prisma.Decimal | null) =>
  value === null ? null : Number(value);

const toDateKey = (value: Date) => value.toISOString().slice(0, 10);

const orderInclude = {
  items: { include: { panelType: { select: { code: true } } } },
} satisfies Prisma.MeshOrderInclude;

type OrderRecord = Prisma.MeshOrderGetPayload<{
  include: typeof orderInclude;
}>;

const toOrder = (order: OrderRecord) => ({
  id: order.id,
  reference: order.reference,
  orderedAt: toDateKey(order.orderedAt),
  weight: Number(order.weight),
  purchaseAmount: Number(order.purchaseAmount),
  items: order.items.map((item) => ({
    panelTypeId: item.panelTypeId,
    code: item.panelType.code,
    quantity: item.quantity,
  })),
});

@Injectable()
export class MeshService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(siteId: string) {
    const [lot, panelTypes, plans, orders] = await Promise.all([
      this.prisma.meshLot.findUnique({ where: { siteId } }),
      this.prisma.meshPanelType.findMany({
        where: { siteId },
        orderBy: [{ position: 'asc' }, { code: 'asc' }],
      }),
      this.prisma.meshPlan.findMany({
        where: { siteId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        include: { items: { orderBy: { position: 'asc' } } },
      }),
      this.prisma.meshOrder.findMany({
        where: { siteId },
        orderBy: [{ orderedAt: 'asc' }, { createdAt: 'asc' }],
        include: orderInclude,
      }),
    ]);

    const codeOf = new Map(panelTypes.map((type) => [type.id, type.code]));
    const sumBy = (
      rows: { panelTypeId: string; value: number }[],
    ): Map<string, number> => {
      const totals = new Map<string, number>();
      for (const row of rows) {
        totals.set(
          row.panelTypeId,
          (totals.get(row.panelTypeId) ?? 0) + row.value,
        );
      }
      return totals;
    };

    const planItems = plans.flatMap((plan) => plan.items);
    const need = sumBy(
      planItems.map((i) => ({ panelTypeId: i.panelTypeId, value: i.quantity })),
    );
    const consumed = sumBy(
      planItems.map((i) => ({ panelTypeId: i.panelTypeId, value: i.posed })),
    );
    const ordered = sumBy(
      orders.flatMap((o) =>
        o.items.map((i) => ({ panelTypeId: i.panelTypeId, value: i.quantity })),
      ),
    );

    // Les panneaux commandés couvrent les plans dans l'ordre de la liste
    const remaining = new Map(ordered);
    const planViews = plans.map((plan) => {
      const items = plan.items.map((item) => {
        const available = remaining.get(item.panelTypeId) ?? 0;
        const covered = Math.min(available, item.quantity);
        remaining.set(item.panelTypeId, available - covered);
        const coverage: Coverage =
          covered >= item.quantity
            ? 'ORDERED'
            : covered > 0
              ? 'PARTIAL'
              : 'NOT_ORDERED';
        return {
          id: item.id,
          panelTypeId: item.panelTypeId,
          code: codeOf.get(item.panelTypeId) ?? '?',
          quantity: item.quantity,
          posed: item.posed,
          coverage,
        };
      });
      const weight = toNumber(plan.weight);
      return {
        id: plan.id,
        name: plan.name,
        reference: plan.reference,
        weight,
        panels: items.reduce((sum, i) => sum + i.quantity, 0),
        posed: items.reduce((sum, i) => sum + i.posed, 0),
        // Plan entièrement couvert par les commandes
        ordered:
          items.length > 0 && items.every((i) => i.coverage === 'ORDERED'),
        // Poids à saisir ou panneaux commandés en partie seulement
        toComplete:
          weight === null || items.some((i) => i.coverage === 'PARTIAL'),
        items,
      };
    });

    return {
      lot: lot && {
        supplier: lot.supplier,
        purchaseUnitPrice: Number(lot.purchaseUnitPrice),
        subcontractor: lot.subcontractor,
        laborUnitPrice: Number(lot.laborUnitPrice),
        marketWeight: Number(lot.marketWeight),
      },
      panelTypes: panelTypes.map((type) => {
        const typeNeed = need.get(type.id) ?? 0;
        const typeConsumed = consumed.get(type.id) ?? 0;
        const typeOrdered = ordered.get(type.id) ?? 0;
        return {
          id: type.id,
          code: type.code,
          // Besoin des plans = consommé + stock théorique + à commander
          need: typeNeed,
          consumed: typeConsumed,
          ordered: typeOrdered,
          theoreticalStock: Math.max(0, typeOrdered - typeConsumed),
          toOrder: Math.max(0, typeNeed - typeOrdered),
          realStock: type.realStock,
        };
      }),
      plans: planViews,
      orders: orders.map(toOrder),
    };
  }

  async createOrder(siteId: string, dto: CreateMeshOrderDto, userId?: string) {
    const typeIds = [...new Set(dto.items.map((item) => item.panelTypeId))];
    if (typeIds.length !== dto.items.length) {
      throw new BadRequestException(
        'Chaque type de panneau ne doit apparaître qu’une fois',
      );
    }
    const count = await this.prisma.meshPanelType.count({
      where: { siteId, id: { in: typeIds } },
    });
    if (count !== typeIds.length) {
      throw new NotFoundException(
        'Type de panneau introuvable sur ce chantier',
      );
    }

    const order = await this.prisma.meshOrder.create({
      data: {
        siteId,
        reference: dto.reference.trim(),
        orderedAt: new Date(`${dto.orderedAt.slice(0, 10)}T00:00:00.000Z`),
        weight: dto.weight,
        purchaseAmount: dto.purchaseAmount,
        createdById: userId ?? null,
        items: {
          create: dto.items.map((item) => ({
            panelTypeId: item.panelTypeId,
            quantity: item.quantity,
          })),
        },
      },
      include: orderInclude,
    });

    return toOrder(order);
  }

  async updatePanelStock(
    siteId: string,
    panelTypeId: string,
    dto: UpdatePanelStockDto,
  ) {
    const { count } = await this.prisma.meshPanelType.updateMany({
      where: { id: panelTypeId, siteId },
      data: { realStock: dto.realStock ?? null },
    });
    if (count === 0) {
      throw new NotFoundException(
        'Type de panneau introuvable sur ce chantier',
      );
    }
    return { id: panelTypeId, realStock: dto.realStock ?? null };
  }
}
