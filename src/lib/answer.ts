import { findProducts } from "./search";
import { checkHealth, type Goal } from "./health";

// Both API routes use this, so they follow the same safety rule
export async function answer(food: string, goal: Goal) {
  const matches = await findProducts(food);
  if (matches.length === 0) return { found: false };

  const [product, ...others] = matches;
  if (!product.name_match) {
    return { found: false, message: "I only matched the brand. Pick a product:", others: matches };
  }
  return { found: true, product, others, ...checkHealth(product, goal) };
}