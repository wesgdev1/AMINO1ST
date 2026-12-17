// Restablece la contraseña de un usuario del CRM desde la terminal del servidor.
// Solo cambia passwordHash (y reactiva la cuenta): no toca ningún otro dato de la base.
//
//   Local:   npm run admin:password -- admin@amino1st.com
//   Docker:  docker compose exec app node scripts/reset-password.js admin@amino1st.com
//
// La contraseña se pide oculta por teclado (no queda en el historial de la terminal).
// Sin terminal interactiva se puede pasar en la variable NEW_PASSWORD.
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ask = (question, hidden = false) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Oculta lo que se escribe (solo muestra la pregunta).
      rl._writeToOutput = (s) => {
        if (s.includes(question)) process.stdout.write(s);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
  });

const email = (process.argv[2] ?? (await ask('User email: '))).trim().toLowerCase();
const user = await prisma.user.findUnique({ where: { email } });
if (!user) {
  console.error(`✖ No CRM user with email ${email}`);
  const users = await prisma.user.findMany({ select: { email: true, role: true } });
  console.error(`  Existing users: ${users.map((u) => `${u.email} (${u.role})`).join(', ') || 'none'}`);
  process.exit(1);
}

let password = process.env.NEW_PASSWORD;
if (!password) {
  password = await ask('New password (min. 10 characters): ', true);
  const again = await ask('Repeat the new password: ', true);
  if (password !== again) {
    console.error('✖ Passwords do not match. Nothing was changed.');
    process.exit(1);
  }
}
if (!password || password.length < 10) {
  console.error('✖ The password must have at least 10 characters. Nothing was changed.');
  process.exit(1);
}

await prisma.user.update({
  where: { id: user.id },
  data: { passwordHash: await bcrypt.hash(password, 12), active: true, passwordChangedAt: new Date() },
});
console.log(`✔ Password updated for ${user.email} (${user.role}). The account is active and its open sessions were closed.`);
await prisma.$disconnect();
