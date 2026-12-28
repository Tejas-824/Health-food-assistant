import { sql, type Product } from "./db";

export async function findProducts(query: string) {
  // Every word must appear in the name or brand
  const patterns = query.trim().split(/\s+/).map((word) => `%${word}%`);

  const rows = await sql`
    SELECT * FROM products
    WHERE (name || ' ' || COALESCE(brand, '')) ILIKE ALL(${patterns})
    ORDER BY LENGTH(name)
    LIMIT 5
  `;
  return rows as Product[];
}