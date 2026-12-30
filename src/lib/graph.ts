import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { understand } from "./understand";
import { findProducts } from "./search";
import { findSwap } from "./swap";
import { checkHealth, type Goal, type Verdict } from "./health";
import type { Product } from "./db";
import { checkpointer } from "./memory";

type Result = {
  found: boolean;
  message?: string;
  product?: Product;
  others?: Product[];
  verdict?: Verdict;
  reason?: string;
  swap?: Product;
};

// State is the shared notebook every step reads and writes
const State = Annotation.Root({
  question: Annotation<string>,
  food: Annotation<string>,
  goal: Annotation<Goal>,
  result: Annotation<Result | null>,
});

type S = typeof State.State;

const stop = (message: string) => ({ result: { found: false, message } });

async function understandStep({ question, food: lastFood, goal: selected }: S) {
  const { intent, food, goal } = await understand(question, lastFood ?? "");

  if (intent === "medical") return stop("I can't give medical advice. Please ask a doctor or dietitian.");
  if (intent === "other") return stop("I only check packaged foods.");
  if (goal === "unsupported") return stop("I can check sugar, salt, saturated fat or protein only.");

  // A follow-up reuses the remembered food
  const name = food.trim() || lastFood;
  if (!name) return stop("Name one packaged food.");

  return { food: name, goal: goal === "not_said" ? selected : goal };
}

async function findStep({ food }: S) {
  const matches = await findProducts(food);
  if (matches.length === 0) return { result: { found: false } };

  const [product, ...others] = matches;
  if (!product.name_match) {
    return { result: { found: false, message: "No exact match. Pick a product:", others: matches } };
  }

  // Hide other entries that have the same name
  const different = others.filter((p) => p.name.toLowerCase() !== product.name.toLowerCase());
  return { result: { found: true, product, others: different } };
}

function healthStep({ result, goal }: S) {
  return { result: { ...result!, ...checkHealth(result!.product!, goal) } };
}

async function swapStep({ result, goal }: S) {
  return { result: { ...result!, swap: await findSwap(result!.product!, goal) } };
}

const graph = new StateGraph(State)
  .addNode("understand", understandStep)
  .addNode("findProduct", findStep)
  .addNode("checkHealth", healthStep)
  .addNode("suggestSwap", swapStep)
  // Clicks already know the food, so they skip the AI
  .addConditionalEdges(START, (s) => (s.question ? "understand" : "findProduct"), ["understand", "findProduct"])
  .addConditionalEdges("understand", (s) => (s.result ? END : "findProduct"), ["findProduct", END])
  .addConditionalEdges("findProduct", (s) => (s.result?.found ? "checkHealth" : END), ["checkHealth", END])
  .addConditionalEdges(
    "checkHealth",
    (s) => (s.result?.verdict === "okay" || s.result?.verdict === "avoid" ? "suggestSwap" : END),
    ["suggestSwap", END],
  )
  .addEdge("suggestSwap", END)
  .compile({ checkpointer });

export async function run(
  input: { question?: string; food?: string; goal: Goal },
  threadId: string,
) {
  const state = await graph.invoke(
    // Memory keeps old values, so reset what belongs to one turn
    { ...input, question: input.question ?? "", result: null },
    { configurable: { thread_id: threadId } },
  );
  return { ...state.result, food: state.food ?? "", goal: state.goal };
}