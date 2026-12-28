import { sql } from "../src/lib/db";

const CATEGORIES = [
  "en:breakfast-cereals",
  "en:biscuits",
  "en:yogurts",
  "en:crisps",
  "en:fruit-juices",
  "en:sodas",
  "en:instant-noodles",
];

const toNumber = (v: unknown) =>
  v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v);

async function main() {
  await sql`
    CREATE TABLE IF NOT EXISTS products (
      barcode TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT,
      category TEXT NOT NULL,
      sugars REAL,
      salt REAL,
      sat_fat REAL,
      protein REAL
    )
  `;

  for (const category of CATEGORIES) {
    const url =
      "https://world.openfoodfacts.org/api/v2/search" +
      `?categories_tags=${category}&countries_tags=en:india` +
      "&sort_by=unique_scans_n&page_size=30" +
      "&fields=code,product_name,brands,nutriments";

    const res = await fetch(url, {
      headers: { "User-Agent": "HealthFoodAssistant/0.1 (learning project)" },
    });

    if (!res.ok) {
      console.log(`Skipped ${category}: error ${res.status}`);
    } else {
      const { products } = await res.json();
      let saved = 0;

      for (const p of products) {
        if (!p.code || !p.product_name) continue;
        const n = p.nutriments ?? {};

        await sql`
          INSERT INTO products (barcode, name, brand, category, sugars, salt, sat_fat, protein)
          VALUES (${p.code}, ${p.product_name}, ${p.brands ?? null}, ${category},
            ${toNumber(n.sugars_100g)}, ${toNumber(n.salt_100g)},
            ${toNumber(n["saturated-fat_100g"])}, ${toNumber(n.proteins_100g)})
          ON CONFLICT (barcode) DO NOTHING
        `;
        saved++;
      }
      console.log(`${category}: ${saved} products. Example: ${products[0]?.product_name}`);
    }

    // Open Food Facts limits how fast we can search
    await new Promise((resolve) => setTimeout(resolve, 7000));
  }
}

main();