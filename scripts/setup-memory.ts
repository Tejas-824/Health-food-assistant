import { checkpointer } from "../src/lib/memory";

// Creates the memory tables, needed only once per database
checkpointer.setup().then(() => console.log("Memory tables ready"));