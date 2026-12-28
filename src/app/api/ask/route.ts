import { understand } from "@/lib/understand";
import { findProducts } from "@/lib/search";
import { checkHealth, GOALS, type Goal } from "@/lib/health";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const question = params.get("q")?.trim();
  const selected = params.get("goal") as Goal;

  if (!question || !Object.hasOwn(GOALS, selected)) {
    return Response.json({ error: "Ask about a food." }, { status: 400 });
  }

  const { food, goal } = await understand(question);
  // If the question has no goal, use the selected tag
  const finalGoal = goal === "not_said" ? selected : goal;

  const matches = food ? await findProducts(food) : [];
  if (matches.length === 0) {
    return Response.json({ found: false, food, goal: finalGoal });
  }

  const [product, ...others] = matches;
  return Response.json({
    found: true, food, goal: finalGoal, product, others,
    ...checkHealth(product, finalGoal),
  });
}