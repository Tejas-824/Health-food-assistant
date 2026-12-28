"use client";

import { useState } from "react";
import { GOALS, type Goal, type Verdict } from "@/lib/health";
import type { Product } from "@/lib/db";

type Result =
  | { found: false; message?: string; others?: Product[] }
  | { found: true; product: Product; others: Product[]; verdict: Verdict; reason: string };

const STAMPS: Record<Verdict, string> = {
  good: "Good pick",
  okay: "Now and then",
  avoid: "Put it back",
  unknown: "Can't tell",
};

export default function Home() {
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState<Goal>("low_sugar");
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState("");
  const [food, setFood] = useState("");

// "ask" uses AI, "check" is plain search
  async function check(q: string, g: Goal, route: "ask" | "check" = "check") {
    if (!q.trim()) return;
    setStatus("Checking the shelf...");
    setResult(null);

    try {
      const res = await fetch(`/api/${route}?q=${encodeURIComponent(q)}&goal=${g}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (route === "ask") {
        setFood(data.food ?? "");
        if (data.goal) setGoal(data.goal);
      }
      setResult(data);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not check that food.");
    }
  }

  return (
    <main>
      <section>
        <h1>Should it go in your basket?</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            check(query, goal, "ask");
          }}
        >
          <div className="goals">
            {(Object.keys(GOALS) as Goal[]).map((g) => (
              <button
                type="button"
                key={g}
                aria-pressed={goal === g}
                onClick={() => {
                  setGoal(g);
                  check(food, g);
                }}
              >
                {GOALS[g].label}
              </button>
            ))}
          </div>

          <div className="search">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Is Coke Zero low in sugar?"
              aria-label="Food name"
            />
            <button type="submit">Check food</button>
          </div>
        </form>
      </section>

      <div className="slot" aria-live="polite">
        <div className="receipt">
          {status && <p>{status}</p>}
          {!status && !result && <p>Pick a goal and name a food. Your slip prints here.</p>}

          {result && !result.found && (
            <p>{result.message ?? "That food is not on our shelf. Try a shorter name or the brand."}</p>
          )}

          {result?.found && (
            <>
              <h2>{result.product.name}</h2>
              <p>{result.product.brand}</p>

              <dl>
                {(Object.keys(GOALS) as Goal[]).map((g) => (
                  <div key={g} className={g === goal ? "picked" : ""}>
                    <dt>{GOALS[g].name}</dt>
                    <dd>{result.product[GOALS[g].field] ?? "?"} g</dd>
                  </div>
                ))}
              </dl>

              <p className={`stamp ${result.verdict}`}>{STAMPS[result.verdict]}</p>
              <p>{result.reason}</p>

          {result?.others && result.others.length > 0 && (
            <div className="others">
              <p>Did you mean:</p>
              {result.others.map((p) => (
                <button
                  key={p.barcode}
                  onClick={() => {
                    const q = `${p.name} ${p.brand ?? ""}`;
                    setFood(q);
                    setQuery(q);
                    check(q, goal);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}