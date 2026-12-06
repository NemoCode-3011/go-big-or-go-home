// Makes an existing account the shop owner.
//   npm run make-owner -- you@example.com
// You run this once, for yourself. Everyone else is added from the Team page.
import { pool } from './db';
import { logAdminAction } from '../models/audit.model';

const email = process.argv[2]?.trim().toLowerCase();

async function main() {
  if (!email) {
    console.error('Usage: npm run make-owner -- you@example.com');
    process.exitCode = 1;
    return;
  }

  const { rows } = await pool.query<{ id: number; role: string }>(
    `UPDATE users SET role = 'owner' WHERE email = $1 RETURNING id, role`,
    [email],
  );
  if (!rows[0]) {
    console.error(`No account found for ${email}. Sign up on the site first, then run this again.`);
    process.exitCode = 1;
    return;
  }

  await logAdminAction({ userId: null, action: 'team.owner_set_by_command', entityType: 'user', entityId: rows[0].id, details: { email } });
  console.log(`✅ ${email} is now the owner.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());