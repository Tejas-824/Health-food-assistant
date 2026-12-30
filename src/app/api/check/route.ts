import { run } from "@/lib/graph";
import { GOALS, type Goal } from "@/lib/health";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim();
  const goal = params.get("goal") as Goal;
  const thread = params.get("thread") || crypto.randomUUID();  

  if (!query || query.length > 200 || !Object.hasOwn(GOALS, goal)) {
    return Response.json({ error: "Type a food and pick a goal." }, { status: 400 });
  }

  try {
    return Response.json(await run({ food: query, goal }, thread));
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Search failed. Try again shortly." }, { status: 500 });
  }
}