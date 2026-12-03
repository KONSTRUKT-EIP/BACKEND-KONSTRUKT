import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service';
import { CreateConcretePourDto } from './dto/create-concrete-pour.dto';

// Durée affichée par défaut dans le graphique des coulages journaliers
const PERIOD_DAYS = 29;

const toNumber = (value: Prisma.Decimal | null) =>
  value === null ? null : Number(value);

// Les colonnes @db.Date sont renvoyées au format YYYY-MM-DD
const toDateKey = (value: Date) => value.toISOString().slice(0, 10);

const round2 = (value: number) => Math.round(value * 100) / 100;

type PourRecord = {
  id: string;
  date: Date;
  label: string;
  structureId: string | null;
  volume: Prisma.Decimal | null;
};

const toPour = (pour: PourRecord) => ({
  id: pour.id,
  date: toDateKey(pour.date),
  label: pour.label,
  structureId: pour.structureId,
  volume: toNumber(pour.volume),
});

@Injectable()
export class ConcreteService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(siteId: string) {
    const [zones, structures, pours] = await Promise.all([
      this.prisma.concreteZone.findMany({
        where: { siteId },
        orderBy: [{ position: 'asc' }, { label: 'asc' }],
        select: { id: true, label: true },
      }),
      this.prisma.concreteStructure.findMany({
        where: { siteId },
        orderBy: [{ position: 'asc' }, { name: 'asc' }],
        include: { pours: { select: { volume: true } } },
      }),
      this.prisma.concretePour.findMany({
        where: { siteId },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    // La situation est arrêtée au dernier coulage saisi, sinon à aujourd'hui
    const situationDate = pours.length
      ? pours[pours.length - 1].date
      : new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const periodStart = new Date(situationDate);
    periodStart.setUTCDate(periodStart.getUTCDate() - PERIOD_DAYS);

    return {
      situationDate: toDateKey(situationDate),
      periodStart: toDateKey(periodStart),
      zones,
      structures: structures.map((structure) => ({
        id: structure.id,
        zoneId: structure.zoneId,
        name: structure.name,
        market: Number(structure.marketVolume),
        plannedToDate: Number(structure.plannedVolume),
        // Coulé réel = somme des coulages saisis sur l'ouvrage
        poured: round2(
          structure.pours.reduce((sum, p) => sum + Number(p.volume ?? 0), 0),
        ),
      })),
      pours: pours.map(toPour),
    };
  }

  async createPour(
    siteId: string,
    dto: CreateConcretePourDto,
    userId?: string,
  ) {
    let label = dto.label?.trim();

    if (dto.structureId) {
      const structure = await this.prisma.concreteStructure.findFirst({
        where: { id: dto.structureId, siteId },
        select: { name: true },
      });
      if (!structure) {
        throw new NotFoundException('Ouvrage introuvable sur ce chantier');
      }
      label = label || structure.name;
    }

    if (!label) {
      throw new BadRequestException(
        'Indiquez un ouvrage ou un libellé pour le coulage',
      );
    }

    const pour = await this.prisma.concretePour.create({
      data: {
        siteId,
        structureId: dto.structureId ?? null,
        label,
        date: new Date(`${dto.date.slice(0, 10)}T00:00:00.000Z`),
        volume: dto.volume ?? null,
        createdById: userId ?? null,
      },
    });

    return toPour(pour);
  }

  async deletePour(siteId: string, pourId: string) {
    const { count } = await this.prisma.concretePour.deleteMany({
      where: { id: pourId, siteId },
    });
    if (count === 0) {
      throw new NotFoundException('Coulage introuvable sur ce chantier');
    }
    return { deleted: true };
  }
}
