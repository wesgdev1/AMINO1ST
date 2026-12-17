-- Sesiones del CRM emitidas antes de este momento dejan de ser válidas (cambio/reset de contraseña).
ALTER TABLE "User" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
