import { sql, type Product } from "./db";

export async function findProducts(query: string) {
  const patterns = query
    .slice(0, 100)
    .split(/[\s-]+/)
    .filter((word) => word.length > 1)
    .slice(0, 8)
    // Treat % _ \ as normal letters, not search symbols
    .map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`);

  if (patterns.length === 0) return [];

  const rows = await sql`
    SELECT *, name ILIKE ANY(${patterns}) AS name_match FROM products
    WHERE (name || ' ' || COALESCE(brand, '')) ILIKE ALL(${patterns})
    ORDER BY name ILIKE ALL(${patterns}) DESC, name_match DESC, LENGTH(name)
    LIMIT 5
  `;
  type Match = Product & { name_match: boolean };
  if (rows.length > 0) return rows as Match[];

  // No exact match, so look for similar spellings. The user must pick one.
  const close = await sql`
    SELECT *, false AS name_match FROM products
    WHERE word_similarity(${query.slice(0, 100)}, name || ' ' || COALESCE(brand, '')) > 0.5
    ORDER BY word_similarity(${query.slice(0, 100)}, name || ' ' || COALESCE(brand, '')) DESC
    LIMIT 5
  `;
  return close as Match[];
}