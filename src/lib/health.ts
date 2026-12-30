import type { Product } from "./db";

export const GOALS = {
  low_sugar: { label: "Low sugar", field: "sugars", name: "Sugar" },
  low_salt: { label: "Low salt", field: "salt", name: "Salt" },
  low_sat_fat: { label: "Low saturated fat", field: "sat_fat", name: "Saturated fat" },
  high_protein: { label: "High protein", field: "protein", name: "Protein" },
} as const;

export type Goal = keyof typeof GOALS;
export type Verdict = "good" | "okay" | "avoid" | "unknown";

// [low limit, high limit], based on UK traffic light labels
const LIMITS = {
  food: { low_sugar: [5, 22.5], low_salt: [0.3, 1.5], low_sat_fat: [1.5, 5] },
  drink: { low_sugar: [2.5, 11.25], low_salt: [0.3, 0.75], low_sat_fat: [0.75, 2.5] },
};

const DRINKS = ["en:fruit-juices", "en:sodas", "en:beverages"];

export function checkHealth(product: Product, goal: Goal) {
  const { field, name } = GOALS[goal];
  const value = product[field];

  if (value === null) {
    return { verdict: "unknown" as Verdict, reason: `${name} is not listed for this product.` };
  }

  const isDrink = DRINKS.includes(product.category);
  const unit = isDrink ? "100 ml" : "100 g";
  const has = `This has ${Number(value.toFixed(2))} g per ${unit}.`;

  if (goal === "high_protein") {
    const verdict: Verdict = value >= 10 ? "good" : value >= 5 ? "okay" : "avoid";
    return { verdict, reason: `${has} We count 10 g or more as high, and under 5 g as low.` };
  }

  const [low, high] = LIMITS[isDrink ? "drink" : "food"][goal];
  const verdict: Verdict = value <= low ? "good" : value <= high ? "okay" : "avoid";
  return { verdict, reason: `${has} Low is ${low} g or less, and high is over ${high} g.` };
}