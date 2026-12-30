import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { understand } from "./understand";
import { findProducts } from "./search";
import { findSwap } from "./swap";
import { checkHealth, type Goal, type Verdict } from "./health";
import type { Product } from "./db";
import { checkpointer } from "./memory";
import { importProducts } from "./import-product";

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
  imported: Annotation<boolean>,
  importFailed: Annotation<boolean>,  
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

async function findStep({ food, importFailed }: S) {
  const matches = await findProducts(food);
  if (matches.length === 0) {
    const message = importFailed
      ? "Not saved yet, and Open Food Facts isn't responding. Try again in a few minutes."
      : undefined;
    return { result: { found: false, message } };
  }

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

async function importStep({ food }: S) {
  try {
    await importProducts(food);
    return { imported: true };
  } catch (error) {
    console.error("Import failed:", error);
    return { imported: true, importFailed: true };
  }
}

const graph = new StateGraph(State)
  .addNode("understand", understandStep)
  .addNode("importProduct", importStep)
  .addNode("findProduct", findStep)
  .addNode("checkHealth", healthStep)
  .addNode("suggestSwap", swapStep)
  // Clicks already know the food, so they skip the AI
  .addConditionalEdges(START, (s) => (s.question ? "understand" : "findProduct"), ["understand", "findProduct"])
  .addConditionalEdges("understand", (s) => (s.result ? END : "findProduct"), ["findProduct", END])
  .addConditionalEdges(
    "findProduct",
    (s) => {
      if (s.result?.found) return "checkHealth";
      // Import only for typed questions with no matches, and only once
      return s.question && !s.result?.others && !s.imported ? "importProduct" : END;
    },
    ["checkHealth", "importProduct", END],
  )
  .addEdge("importProduct", "findProduct")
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
    { ...input, question: input.question ?? "", result: null, imported: false, importFailed: false },
    { configurable: { thread_id: threadId } },
  );
  return { ...state.result, food: state.food ?? "", goal: state.goal };
}