import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Lets the seed script exit when it finishes
  allowExitOnIdle: true,
});

// Neon closes idle connections; log it instead of crashing
pool.on("error", (err) => console.log("Idle database connection closed:", err.message));

// Run queries as sql`...`, with values passed safely
export async function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  const text = strings.reduce((query, part, i) => `${query}$${i}${part}`);
  const { rows } = await pool.query(text, values);
  return rows;
}

export type Product = {
  barcode: string;
  name: string;
  brand: string | null;
  category: string;
  // All nutrition values are per 100 g or 100 ml
  sugars: number | null;
  salt: number | null;
  sat_fat: number | null;
  protein: number | null;
};