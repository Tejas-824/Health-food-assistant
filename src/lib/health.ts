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

const DRINKS = ["en:fruit-juices", "en:sodas"];

export function checkHealth(product: Product, goal: Goal) {
  const { field, name } = GOALS[goal];
  const value = product[field];

  if (value === null) {
    return { verdict: "unknown" as Verdict, reason: `${name} is not listed for this product.` };
  }

  let verdict: Verdict;
  if (goal === "high_protein") {
    // Our own simple cut-offs for protein
    verdict = value >= 10 ? "good" : value >= 5 ? "okay" : "avoid";
  } else {
    const [low, high] = LIMITS[DRINKS.includes(product.category) ? "drink" : "food"][goal];
    verdict = value <= low ? "good" : value <= high ? "okay" : "avoid";
  }

  const unit = DRINKS.includes(product.category) ? "100 ml" : "100 g";
  return { verdict, reason: `${name}: ${value} g per ${unit}.` };
}