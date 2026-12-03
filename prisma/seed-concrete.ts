import { PrismaClient } from '@prisma/client';
import { seedDemoConcrete } from './demo/concrete';

// Ajoute le suivi béton de démonstration aux chantiers qui n'en ont pas encore.
// Contrairement à seed.ts, ce script n'efface aucune donnée existante.
const prisma = new PrismaClient();

async function main() {
  const sites = await prisma.site.findMany({
    where: { concreteZones: { none: {} } },
    select: { id: true, name: true },
  });

  if (sites.length === 0) {
    console.log('Tous les chantiers ont déjà un suivi béton, rien à faire.');
    return;
  }

  for (const site of sites) {
    await seedDemoConcrete(prisma, site.id);
    console.log(`Suivi béton de démo ajouté : ${site.name}`);
  }
}

main()
  .catch((error) => {
    console.error('Seed du béton échoué :', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
