-- Add soft-archive timestamp to sites.
ALTER TABLE "Site" ADD COLUMN "archivedAt" TIMESTAMP(3);
