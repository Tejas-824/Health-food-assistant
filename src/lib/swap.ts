import { sql, type Product } from "./db";
import { checkHealth, GOALS, type Goal } from "./health";

const RANK = { good: 0, okay: 1, avoid: 2, unknown: 3 };

export async function findSwap(product: Product, goal: Goal) {
  // "other" holds unrelated foods, so don't compare them
  if (product.category === "other") return undefined;  
  const rows = (await sql`
    SELECT * FROM products WHERE category = ${product.category}
  `) as Product[];

  const current = RANK[checkHealth(product, goal).verdict];
  const field = GOALS[goal].field;
  // More protein is better, but less of everything else is better
  const direction = goal === "high_protein" ? -1 : 1;

  return rows
    .filter((p) => RANK[checkHealth(p, goal).verdict] < current)
    .sort((a, b) => (a[field]! - b[field]!) * direction)[0];
}