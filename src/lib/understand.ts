import { ChatGroq } from "@langchain/groq";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";

// The exact shape the AI must return
const schema = z.object({
  food: z.string().describe("Product or brand name only. Empty if none is named"),
  goal: z.enum(["low_sugar", "low_salt", "low_sat_fat", "high_protein", "not_said"]),
});

const prompt = ChatPromptTemplate.fromMessages([
  ["system", "Extract the packaged food and health goal from the question. Do not answer it."],
  ["human", "{question}"],
]);

export async function understand(question: string) {
  const model = new ChatGroq({ model: "openai/gpt-oss-20b", temperature: 0 });

  // pipe: the filled prompt goes into the model
  const chain = prompt.pipe(model.withStructuredOutput(schema));
  return chain.invoke({ question });
}