# Health Food Assistant

Ask whether a packaged food suits your goal: low sugar, low salt, low saturated fat or high protein.

## How it works

1. LangChain and a Groq model read the question.
2. LangGraph controls the steps: understand, find, check, swap.
3. A missing food is imported from Open Food Facts, then searched again.
4. Chat memory handles follow-ups like "what about salt?".
5. Plain code decides the verdict, not the AI.

Voice input works in Chrome or Edge.

## Built with

Next.js, PostgreSQL (Neon), LangChain, LangGraph and Groq.

## Run locally

Create a `.env` file:

```
DATABASE_URL=your_postgres_url
GROQ_API_KEY=your_groq_key
```

Then:

```
npm install
npx tsx --env-file=.env scripts/seed.ts
npm run dev
```

## Limits

- Data comes from Open Food Facts and may be missing or wrong.
- Sugar, salt and fat levels follow UK label guidance. Protein levels are our own.
- This is a learning project, not medical advice.