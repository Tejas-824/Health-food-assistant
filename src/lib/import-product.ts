import { sql } from "./db";

const CATEGORIES = [
  "en:breakfast-cereals", "en:biscuits", "en:yogurts", "en:crisps",
  "en:fruit-juices", "en:sodas", "en:instant-noodles",
];

const toNumber = (v: unknown) =>
  v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v);

export async function importProducts(food: string) {
  // Brand names are saved like "parle-g": lowercase, with hyphens
  const brand = food.toLowerCase().trim().replace(/\s+/g, "-");
  const url =
    "https://world.openfoodfacts.org/api/v2/search" +
    `?brands_tags=${encodeURIComponent(brand)}&countries_tags=en:india&page_size=10` +
    "&fields=code,product_name,product_name_en,brands,categories_tags,nutriments";

  const request = () =>
    fetch(url, {
      headers: { "User-Agent": "HealthFoodAssistant/0.1 (learning project)" },
      signal: AbortSignal.timeout(8000),
    });

  let res = await request();

  // 503 is often temporary, so wait a moment and try once more
  if (res.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    res = await request();
  }
  if (!res.ok) throw new Error(`Open Food Facts error ${res.status}`);

  const { products } = await res.json();

  for (const p of products) {
    const name = p.product_name_en || p.product_name;
    if (!p.code || !name) continue;

    const tags: string[] = p.categories_tags ?? [];
    const category =
      CATEGORIES.find((c) => tags.includes(c)) ??
      (tags.includes("en:beverages") ? "en:beverages" : "other");
    const n = p.nutriments ?? {};

    await sql`
      INSERT INTO products (barcode, name, brand, category, sugars, salt, sat_fat, protein)
      VALUES (${p.code}, ${name}, ${p.brands ?? null}, ${category},
        ${toNumber(n.sugars_100g)}, ${toNumber(n.salt_100g)},
        ${toNumber(n["saturated-fat_100g"])}, ${toNumber(n.proteins_100g)})
      ON CONFLICT (barcode) DO NOTHING
    `;
  }
}