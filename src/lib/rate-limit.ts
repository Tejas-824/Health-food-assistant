import { sql } from "./db";

const LIMIT = 10;

export async function isLimited(request: Request) {
  // Vercel sets this header; on your PC it may show a local address
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const minute = Math.floor(Date.now() / 60000);

  // Remove counts older than an hour
  await sql`DELETE FROM rate_limits WHERE minute < ${minute - 60}`;

  const rows = await sql`
    INSERT INTO rate_limits (ip, minute, count) VALUES (${ip}, ${minute}, 1)
    ON CONFLICT (ip, minute) DO UPDATE SET count = rate_limits.count + 1
    RETURNING count
  `;
  return rows[0].count > LIMIT;
}