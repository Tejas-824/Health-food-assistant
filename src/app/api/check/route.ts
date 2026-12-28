import { findProducts } from "@/lib/search";
import { checkHealth, GOALS, type Goal } from "@/lib/health";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim();
  const goal = params.get("goal") as Goal;

  if (!query || !Object.hasOwn(GOALS, goal)) {
    return Response.json({ error: "Type a food and pick a goal." }, { status: 400 });
  }

  const matches = await findProducts(query);
  if (matches.length === 0) return Response.json({ found: false });

  const [product, ...others] = matches;
  return Response.json({ found: true, product, others, ...checkHealth(product, goal) });
}