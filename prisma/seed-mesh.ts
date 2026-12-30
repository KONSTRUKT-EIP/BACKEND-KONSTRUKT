import { PrismaClient } from '@prisma/client';
import { seedDemoMesh } from './demo/mesh';

// Ajoute le lot armature TS de démonstration aux chantiers qui n'en ont pas encore.
// Contrairement à seed.ts, ce script n'efface aucune donnée existante.
const prisma = new PrismaClient();

async function main() {
  const sites = await prisma.site.findMany({
    where: { meshLot: null },
    select: { id: true, name: true },
  });

  if (sites.length === 0) {
    console.log(
      'Tous les chantiers ont déjà un lot armature TS, rien à faire.',
    );
    return;
  }

  for (const site of sites) {
    await seedDemoMesh(prisma, site.id);
    console.log(`Lot armature TS de démo ajouté : ${site.name}`);
  }
}

main()
  .catch((error) => {
    console.error('Seed de l’armature TS échoué :', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
