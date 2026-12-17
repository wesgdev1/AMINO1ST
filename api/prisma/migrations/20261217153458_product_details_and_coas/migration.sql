-- Ficha técnica opcional del producto + certificados de análisis (COA) por lote.

ALTER TABLE "Product" ALTER COLUMN "form" DROP NOT NULL;
ALTER TABLE "Product"
  ADD COLUMN "sku" TEXT,
  ADD COLUMN "description" TEXT,
  ADD COLUMN "casNumber" TEXT,
  ADD COLUMN "formula" TEXT,
  ADD COLUMN "molecularWeight" TEXT,
  ADD COLUMN "storage" TEXT,
  ADD COLUMN "extraSpecs" JSONB NOT NULL DEFAULT '[]';

CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
CREATE INDEX "Product_active_sortOrder_idx" ON "Product"("active", "sortOrder");

CREATE TABLE "Coa" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "lot" TEXT NOT NULL,
    "lab" TEXT,
    "accession" TEXT,
    "method" TEXT,
    "panel" TEXT,
    "purity" TEXT,
    "language" TEXT,
    "receivedAt" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3),
    "results" JSONB NOT NULL DEFAULT '[]',
    "filePublicId" TEXT,
    "fileVersion" INTEGER,
    "pages" INTEGER,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Coa_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Coa_productId_published_idx" ON "Coa"("productId", "published");

ALTER TABLE "Coa" ADD CONSTRAINT "Coa_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
