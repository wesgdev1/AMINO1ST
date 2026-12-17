-- AMINO1ST: montos en centavos de USD (antes pesos COP) y métodos de pago de EE. UU.
-- Solo renombra columnas y valores del enum: no borra datos.

-- Montos: *Cop → *Cents
ALTER TABLE "Product" RENAME COLUMN "priceCop" TO "priceCents";
ALTER TABLE "Order" RENAME COLUMN "subtotalCop" TO "subtotalCents";
ALTER TABLE "Order" RENAME COLUMN "shippingCop" TO "shippingCents";
ALTER TABLE "Order" RENAME COLUMN "totalCop" TO "totalCents";
ALTER TABLE "Order" RENAME COLUMN "paidCop" TO "paidCents";
ALTER TABLE "OrderItem" RENAME COLUMN "unitPriceCop" TO "unitPriceCents";
ALTER TABLE "Payment" RENAME COLUMN "amountCop" TO "amountCents";

-- Métodos de pago
ALTER TYPE "PaymentMethod" RENAME VALUE 'TRANSFERENCIA' TO 'BANK_TRANSFER';
ALTER TYPE "PaymentMethod" RENAME VALUE 'NEQUI' TO 'ZELLE';
ALTER TYPE "PaymentMethod" RENAME VALUE 'DAVIPLATA' TO 'CASH_APP';
ALTER TYPE "PaymentMethod" RENAME VALUE 'EFECTIVO' TO 'CASH';
ALTER TYPE "PaymentMethod" RENAME VALUE 'OTRO' TO 'OTHER';
ALTER TYPE "PaymentMethod" ADD VALUE 'VENMO';
