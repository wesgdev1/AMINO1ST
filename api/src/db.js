import { PrismaClient } from '@prisma/client';

// Los hashes de contraseña nunca salen en las consultas salvo que se pidan explícitamente
// con `omit: { passwordHash: false }` (solo en login / registro / sesión).
export const prisma = new PrismaClient({
  omit: {
    user: { passwordHash: true },
    customer: { passwordHash: true },
  },
});
