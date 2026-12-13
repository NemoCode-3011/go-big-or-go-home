// Tries the AI setup suggestion against your local catalogue, straight from the terminal.
//   npm run ai:try -- "PS5 for two players, under 1.2 million naira"
//   npm run ai:try -- "1440p gaming PC, quiet, about 2.5 million" pc
import { pool } from "./db";
import { redis } from "./redis";
import { suggestSetup } from "../services/builderSuggest.service";

const request = process.argv[2] ?? "PS5 for two players who mostly play football games";
const base = process.argv[3] === "pc" ? "pc" : "console";

try {
  const result = await suggestSetup({ base, complete: false, request });
  console.log(`\n${result.title}\n${result.summary}`);
  console.log(`Budget read as: ${result.budgetKobo ? `₦${(result.budgetKobo / 100).toLocaleString()}` : 'none'}\n`);
  for (const pick of result.picks) {
    const { rows } = await pool.query<{ name: string }>(
      `SELECT p.name FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = $1`,
      [pick.variantId],
    );
    console.log(`${pick.slot.padEnd(12)} ${pick.quantity} x ${rows[0]?.name}\n${"".padEnd(12)} ${pick.reason}`);
  }
} catch (err) {
  console.error(err);
} finally {
  redis.disconnect();
  await pool.end();
}
