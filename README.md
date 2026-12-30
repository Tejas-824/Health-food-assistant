# Health Food Assistant

Ask whether a packaged food suits your goal: low sugar, low salt, low saturated fat or high protein.

## How it works

1. LangChain and a Groq model read the question.
2. LangGraph controls the steps: understand, find, check, swap.
3. Plain code decides the verdict, not the AI.

## Built with

Next.js, PostgreSQL (Neon), LangChain, LangGraph and Groq.

## Run locally

Create a `.env` file:

```
DATABASE_URL=your_postgres_url
GROQ_API_KEY=your_groq_key
```

Run this in your database:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TABLE IF NOT EXISTS rate_limits (
  ip TEXT, minute BIGINT, count INT NOT NULL,
  PRIMARY KEY (ip, minute)
);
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