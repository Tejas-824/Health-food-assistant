import { understand } from "@/lib/understand";
import { answer } from "@/lib/answer";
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
    const { intent, food, goal } = await understand(question);

    if (intent === "medical") return reply("I can't give medical advice. Please ask a doctor or dietitian.");
    if (intent === "other") return reply("I only check packaged foods.");
    if (goal === "unsupported") return reply("I can check sugar, salt, saturated fat or protein only.");
    if (!food.trim()) return reply("Name one packaged food.");

    const finalGoal = goal === "not_said" ? selected : goal;
    return Response.json({ ...(await answer(food, finalGoal)), food, goal: finalGoal });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Something went wrong. Try again shortly." }, { status: 500 });
  }
}