import { run } from "@/lib/graph";
import { GOALS, type Goal } from "@/lib/health";

const reply = (message: string) => Response.json({ found: false, message });

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const question = params.get("q")?.trim();
  const selected = params.get("goal") as Goal;

  if (!question || question.length > 200 || !Object.hasOwn(GOALS, selected)) {
    return Response.json({ error: "Ask a food question under 200 characters." }, { status: 400 });
  }

  try {
    return Response.json(await run({ question, goal: selected }));
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Something went wrong. Try again shortly." }, { status: 500 });
  }
}