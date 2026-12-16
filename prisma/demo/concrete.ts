import { PrismaClient } from '@prisma/client';

// Suivi des coulages béton de démonstration, créé pour chaque chantier.
// Les données reprennent un fichier de suivi réel (situation au 05/11/2025).

// [nom, volume marché, prévu à date]
type StructureRow = [string, number, number?];

interface DemoZone {
  key: string;
  label: string;
  structures: StructureRow[];
}

// [date AAAA-MM-JJ, libellé du journal, ouvrage (nom), volume]
type PourRow = [string, string, string | null, number | null];

const DEMO_ZONES: DemoZone[] = [
  {
    key: 'infra',
    label: 'Infrastructure / Socle',
    structures: [
      ['Semelles/Longrines SS1', 190.21, 139.77],
      ['Dalle portée SS1', 224.49],
      ['Verticaux SS1', 144.35, 27.86],
      ['Poutres SS1', 107.99],
      ['PH SS1', 271.72],
      ['Semelle RDJ', 78.74, 57.86],
      ['Dalle portée RDJ', 74.74],
      ['Verticaux RDJ', 252.22],
      ['Poutres RDJ', 27.7],
      ['PH RDJ', 231.69],
      ['Verticaux RDC', 256.09],
      ['Poutres RDC', 64.27],
      ['PH RDC', 244.32],
    ],
  },
  {
    key: 'bat-a',
    label: 'Bâtiment A',
    structures: [
      ['Semelles Bât A', 168.4],
      ['Verticaux RDC Bât A', 142.35],
      ['Poutres RDC Bât A', 38.6],
      ['PH RDC Bât A', 176.9],
      ['Verticaux R+1 Bât A', 128.75],
      ['Poutres R+1 Bât A', 34.2],
      ['PH R+1 Bât A', 171.3],
      ['Verticaux R+2 Bât A', 124.1],
      ['Poutres R+2 Bât A', 33.85],
      ['PH R+2 Bât A', 168.45],
      ['Verticaux R+3 Bât A', 118.6],
      ['Poutres R+3 Bât A', 32.4],
      ['PH R+3 Bât A', 165.2],
      ['Verticaux R+4 Bât A', 96.3],
      ['Poutres R+4 Bât A', 28.15],
      ['PH R+4 Bât A', 142.8],
      ['Verticaux Attique Bât A', 54.2],
      ['Poutres Attique Bât A', 18.65],
      ['Toiture-terrasse Bât A', 80.98],
    ],
  },
  {
    key: 'bat-b',
    label: 'Bâtiment B',
    structures: [
      ['Semelles Bât B', 86.2],
      ['Verticaux RDC Bât B', 118.45],
      ['PH RDC Bât B', 142.3],
      ['Verticaux R+1 Bât B', 112.6],
      ['PH R+1 Bât B', 138.75],
      ['Verticaux R+2 Bât B', 74.9],
      ['Toiture-terrasse Bât B', 107.17],
    ],
  },
  {
    key: 'ext',
    label: 'Extérieur',
    structures: [['Massifs et longrines VRD', 22.52]],
  },
];

const DEMO_POURS: PourRow[] = [
  ['2025-10-09', 'Semelle SS1', 'Semelles/Longrines SS1', 41.5],
  ['2025-10-16', 'Semelles/Longrines SS1', 'Semelles/Longrines SS1', 16],
  ['2025-10-22', 'Podium béton', null, 1],
  ['2025-10-29', 'Semelle RDJ', 'Semelle RDJ', 15],
  ['2025-10-30', 'Semelles/Longrines SS1', 'Semelles/Longrines SS1', 23],
  ['2025-10-31', 'Semelles/Longrines SS1', 'Semelles/Longrines SS1', 16],
  ['2025-11-03', 'Semelles/Longrines SS1', 'Semelles/Longrines SS1', null],
  ['2025-11-04', 'Semelles/Longrines SS1', 'Semelles/Longrines SS1', null],
  ['2025-11-05', 'Semelles/Longrines SS1', 'Semelles/Longrines SS1', 13],
];

export async function seedDemoConcrete(prisma: PrismaClient, siteId: string) {
  const structureIds = new Map<string, string>();

  for (const [zonePosition, zone] of DEMO_ZONES.entries()) {
    const created = await prisma.concreteZone.create({
      data: { siteId, label: zone.label, position: zonePosition },
    });

    for (const [
      position,
      [name, market, planned = 0],
    ] of zone.structures.entries()) {
      const structure = await prisma.concreteStructure.create({
        data: {
          siteId,
          zoneId: created.id,
          name,
          marketVolume: market,
          plannedVolume: planned,
          position,
        },
      });
      structureIds.set(name, structure.id);
    }
  }

  await prisma.concretePour.createMany({
    data: DEMO_POURS.map(([date, label, structureName, volume]) => ({
      siteId,
      structureId: structureName
        ? (structureIds.get(structureName) ?? null)
        : null,
      label,
      date: new Date(`${date}T00:00:00.000Z`),
      volume,
    })),
  });
}
