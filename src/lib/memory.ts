import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { pool } from "./db";

export const checkpointer = new PostgresSaver(pool);