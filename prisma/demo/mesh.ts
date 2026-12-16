import { PrismaClient } from '@prisma/client';

// Lot armature TS (treillis soudés) de démonstration, créé pour chaque chantier.

const PANEL_TYPES = ['PAF V', 'ST20', 'ST30', 'ST35'];

// [type de panneau, quantité, posés]
type ItemRow = [string, number, number?];

// [nom, référence, poids en T (null = à saisir), panneaux]
type PlanRow = [string, string, number | null, ItemRow[]];

const DEMO_PLANS: PlanRow[] = [
  [
    'Fondations Bât A',
    'Plan 120',
    1.01,
    [
      ['ST35', 10, 10],
      ['ST20', 10, 6],
    ],
  ],
  ['Fondations Bât B', 'Plan 121', 0.174, [['ST35', 3, 3]]],
  [
    'Fondations Bât B 121.B',
    'Plan 121',
    0.312,
    [
      ['ST20', 5, 5],
      ['ST35', 1, 1],
      ['ST35', 3, 3],
    ],
  ],
  [
    'Verticaux SS1 Bât A',
    'Plan 130',
    1.874,
    [
      ['ST20', 38],
      ['ST35', 10],
    ],
  ],
  [
    'Fondations Bât B (dalle) 007 et 006',
    'Plan 007 et 006',
    null,
    [['PAF V', 188]],
  ],
  ['Verticaux SS1 Bât B', 'Plan 134', 0.645, [['ST20', 18]]],
  [
    'Dalle portée Bât B',
    'Plan 125',
    3.327,
    [
      ['PAF V', 35],
      ['ST20', 26],
      ['ST35', 36],
    ],
  ],
];

const DEMO_ORDERS: {
  reference: string;
  orderedAt: string;
  weight: number;
  purchaseAmount: number;
  items: [string, number][];
}[] = [
  {
    reference: 'HG4783198',
    orderedAt: '2025-10-20',
    weight: 6.52,
    purchaseAmount: 4860.7,
    items: [
      ['PAF V', 200],
      ['ST20', 80],
      ['ST35', 30],
    ],
  },
];

export async function seedDemoMesh(prisma: PrismaClient, siteId: string) {
  await prisma.meshLot.create({
    data: {
      siteId,
      supplier: 'APC',
      purchaseUnitPrice: 664.39,
      subcontractor: 'ST',
      laborUnitPrice: 380,
      marketWeight: 383.06,
    },
  });

  const typeIds = new Map<string, string>();
  for (const [position, code] of PANEL_TYPES.entries()) {
    const type = await prisma.meshPanelType.create({
      data: { siteId, code, position },
    });
    typeIds.set(code, type.id);
  }
  const typeId = (code: string) => {
    const id = typeIds.get(code);
    if (!id) throw new Error(`Type de panneau inconnu : ${code}`);
    return id;
  };

  for (const [
    position,
    [name, reference, weight, items],
  ] of DEMO_PLANS.entries()) {
    await prisma.meshPlan.create({
      data: {
        siteId,
        name,
        reference,
        weight,
        position,
        items: {
          create: items.map(([code, quantity, posed = 0], itemPosition) => ({
            panelTypeId: typeId(code),
            quantity,
            posed,
            position: itemPosition,
          })),
        },
      },
    });
  }

  for (const order of DEMO_ORDERS) {
    await prisma.meshOrder.create({
      data: {
        siteId,
        reference: order.reference,
        orderedAt: new Date(`${order.orderedAt}T00:00:00.000Z`),
        weight: order.weight,
        purchaseAmount: order.purchaseAmount,
        items: {
          create: order.items.map(([code, quantity]) => ({
            panelTypeId: typeId(code),
            quantity,
          })),
        },
      },
    });
  }
}
