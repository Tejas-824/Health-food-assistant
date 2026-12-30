import { run } from "@/lib/graph";
import { GOALS, type Goal } from "@/lib/health";
import { isLimited } from "@/lib/rate-limit";

const reply = (message: string) => Response.json({ found: false, message });

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const question = params.get("q")?.trim();
  const selected = params.get("goal") as Goal;

  if (!question || question.length > 200 || !Object.hasOwn(GOALS, selected)) {
    return Response.json({ error: "Ask a food question under 200 characters." }, { status: 400 });
  }

  try {
    if (await isLimited(request)) {
      return Response.json({ error: "Too many questions. Wait a minute." }, { status: 429 });
    }    
    return Response.json(await run({ question, goal: selected }));
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Something went wrong. Try again shortly." }, { status: 500 });
  }
}