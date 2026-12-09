import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../lib/prisma/prisma.service';

export const SITE_PHOTO_MAX_SIZE = 5 * 1024 * 1024;
const SITE_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Nombre de photos gardées en mémoire (≈ 300 Ko max chacune après compression côté front)
const PHOTO_CACHE_SIZE = 50;

interface CachedPhoto {
  updatedAt: Date;
  mimeType: string;
  size: number;
  data: Uint8Array;
}

export interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@Injectable()
export class SiteService {
  // Le transfert d'une image depuis la base est lent : on garde les dernières photos servies
  private readonly photoCache = new Map<string, CachedPhoto>();

  constructor(private readonly prisma: PrismaService) {}

  // Vérification d'accès légère : une seule requête, sans charger les relations du chantier
  private async assertSiteInOrganization(
    id: string,
    organizationId?: string | null,
  ) {
    const site = organizationId
      ? await this.prisma.site.findFirst({
          where: { id, organizationId },
          select: { id: true },
        })
      : null;
    if (!site) throw new NotFoundException(`Site ${id} introuvable`);
  }

  async getPhoto(id: string, organizationId?: string | null) {
    // On ne lit d'abord que la date de mise à jour (rapide), avec le contrôle d'organisation
    const meta = organizationId
      ? await this.prisma.sitePhoto.findFirst({
          where: { siteId: id, site: { organizationId } },
          select: { updatedAt: true },
        })
      : null;
    if (!meta) throw new NotFoundException(`Aucune photo pour le site ${id}`);

    const cached = this.photoCache.get(id);
    if (cached && cached.updatedAt.getTime() === meta.updatedAt.getTime()) {
      return cached;
    }

    // Photo absente du cache ou modifiée : on récupère l'image elle-même
    const photo = await this.prisma.sitePhoto.findUnique({
      where: { siteId: id },
      select: { updatedAt: true, mimeType: true, size: true, data: true },
    });
    if (!photo) throw new NotFoundException(`Aucune photo pour le site ${id}`);

    this.photoCache.delete(id);
    this.photoCache.set(id, photo);
    if (this.photoCache.size > PHOTO_CACHE_SIZE) {
      // La Map garde l'ordre d'insertion : la première entrée est la plus ancienne
      const [oldest] = this.photoCache.keys();
      this.photoCache.delete(oldest);
    }
    return photo;
  }

  async setPhoto(
    id: string,
    file: UploadedPhoto | undefined,
    organizationId?: string | null,
  ) {
    await this.assertSiteInOrganization(id, organizationId);
    if (!file) throw new BadRequestException('Aucune image reçue');
    if (!SITE_PHOTO_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Format non supporté (JPEG, PNG ou WebP uniquement)',
      );
    }
    if (file.size > SITE_PHOTO_MAX_SIZE) {
      throw new BadRequestException('Image trop lourde (5 Mo maximum)');
    }

    const data = new Uint8Array(file.buffer);
    const photo = await this.prisma.sitePhoto.upsert({
      where: { siteId: id },
      update: { data, mimeType: file.mimetype, size: file.size },
      create: { siteId: id, data, mimeType: file.mimetype, size: file.size },
      select: { updatedAt: true },
    });
    return { updatedAt: photo.updatedAt };
  }

  async removePhoto(id: string, organizationId?: string | null) {
    await this.assertSiteInOrganization(id, organizationId);
    await this.prisma.sitePhoto.deleteMany({ where: { siteId: id } });
    this.photoCache.delete(id);
    return { message: 'Photo supprimée' };
  }
}
