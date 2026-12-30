"use client";

import { useRef, useState } from "react";
import { GOALS, type Goal, type Verdict } from "@/lib/health";
import type { Product } from "@/lib/db";

type Result =
  | { found: false; message?: string; others?: Product[] }
  | {
      found: true;
      product: Product;
      others: Product[];
      verdict: Verdict;
      reason: string;
      swap?: Product;
    };

// TypeScript doesn't fully know the browser's speech feature, so describe what we use
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

const isDrink = (product: Product) =>
  ["en:fruit-juices", "en:sodas", "en:beverages"].includes(product.category);

function summary(product: Product, goal: Goal, verdict: Verdict) {
  const name = GOALS[goal].name.toLowerCase();
  const value = product[GOALS[goal].field];

  if (value === null || verdict === "unknown") {
    return { title: `No ${name} information`, detail: "The label data is missing." };
  }

  const titles =
    goal === "high_protein"
      ? { good: "High in protein", okay: "Some protein", avoid: "Low in protein" }
      : { good: `Low in ${name}`, okay: `Moderate in ${name}`, avoid: `High in ${name}` };

  // Show drinks per glass, which is easier to picture than 100 ml
  const amount = Number((isDrink(product) ? value * 2.5 : value).toFixed(1));
  const portion = isDrink(product) ? "A 250 ml glass" : "Every 100 g";

  // One teaspoon of sugar is about 4 g
  const spoons = Math.round(amount / 4);
  const extra =
    goal === "low_sugar" && spoons > 0
      ? `, about ${spoons} ${spoons === 1 ? "teaspoon" : "teaspoons"}`
      : "";

  return { title: titles[verdict], detail: `${portion} has ${amount} g of ${name}${extra}.` };
}

// Read the answer aloud
function say(result: Result, goal: Goal) {
  let text = "That food is not on our shelf.";

  if (result.found) {
    const { title, detail } = summary(result.product, goal, result.verdict);
    text = `${result.product.name}. ${title}. ${detail}`;
  } else if (result.message) {
    text = result.message;
  }

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState<Goal>("low_sugar");
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState("");
  const [food, setFood] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const mic = useRef<Recognition | null>(null);
  // One conversation per page load
  const thread = useRef("");

  // "ask" uses AI, "check" is plain search
  async function check(q: string, g: Goal, route: "ask" | "check" = "check", aloud = false) {
    if (!q.trim()) return;
    setStatus("Checking the shelf...");
    setResult(null);

    try {
      thread.current ||= crypto.randomUUID();
      const res = await fetch(
        `/api/${route}?q=${encodeURIComponent(q)}&goal=${g}&thread=${thread.current}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (route === "ask") {
        setFood(data.food ?? "");
        if (data.goal) setGoal(data.goal);
      }
      setResult(data);
      setStatus("");
      if (aloud) say(data, data.goal ?? g);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not check that food.");
    }
  }

  function listen() {
    // Pressing the button again stops the mic
    if (listening) {
      mic.current?.stop();
      return;
    }

    const speech = window as SpeechWindow;
    const SpeechApi = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;

    if (!SpeechApi) {
      setVoiceNote("Voice isn't supported in this browser. Try Chrome or Edge.");
      return;
    }

    window.speechSynthesis.cancel();
    const recognition = new SpeechApi();
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;

    let heard = "";
    let error = "";
    // We decide when to stop: 7 seconds to start, 2 seconds of pause after words
    let timer = setTimeout(() => recognition.stop(), 7000);
    const limit = setTimeout(() => recognition.stop(), 15000);

    recognition.onresult = (e) => {
      heard = Array.from(e.results, (r) => r[0].transcript).join("").slice(0, 200);
      setQuery(heard);
      clearTimeout(timer);
      timer = setTimeout(() => recognition.stop(), 2000);
    };
    recognition.onerror = (e) => {
      error = e.error;
    };
    recognition.onend = () => {
      clearTimeout(timer);
      clearTimeout(limit);
      setListening(false);

      if (error === "not-allowed") {
        setVoiceNote("Mic is blocked. Allow it in your browser's address bar.");
      } else if (heard) {
        setVoiceNote("Mic off. Got your question.");
        check(heard, goal, "ask", true);
      } else if (error && error !== "no-speech") {
        setVoiceNote("Mic off. Voice didn't work, so please type your question.");
      } else {
        setVoiceNote("Mic off. I didn't hear anything. Press Speak to try again.");
      }
    };

    mic.current = recognition;
    setListening(true);
    setVoiceNote("Listening. Ask one question, then pause.");
    recognition.start();
  }

  // Used when the user clicks a suggested product
  function pick(product: Product) {
    const q = `${product.name} ${product.brand ?? ""}`;
    setFood(q);
    setQuery(q);
    check(q, goal);
  }

  return (
    <main>
      <section>
        <h1>Should it go in your basket?</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setVoiceNote("");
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
              aria-label="Food question"
              maxLength={200}
            />
            <button type="submit">Check food</button>
            <button type="button" onClick={listen} className={listening ? "mic on" : "mic"}>
              {listening ? "Stop" : "Speak"}
            </button>
          </div>
          <p className="voice" role="status">{voiceNote}</p>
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

              <div className={`verdict ${result.verdict}`}>
                <h3>{summary(result.product, goal, result.verdict).title}</h3>
                <p>{summary(result.product, goal, result.verdict).detail}</p>
                <p>{result.reason}</p>
              </div>

              <p className="note">Per 100 {isDrink(result.product) ? "ml" : "g"}</p>

              <dl>
                {(Object.keys(GOALS) as Goal[]).map((g) => (
                  <div key={g} className={g === goal ? "picked" : ""}>
                    <dt>{GOALS[g].name}</dt>
                    <dd>{result.product[GOALS[g].field] ?? "?"} g</dd>
                  </div>
                ))}
              </dl>

              {result.swap && (
                <div className="others">
                  <p>A better choice for this goal:</p>
                  <button onClick={() => pick(result.swap!)}>{result.swap.name}</button>
                </div>
              )}

              <p className="note">
                Sugar, salt and fat levels follow UK label guidance, not an Indian standard.
              </p>
            </>
          )}

          {result?.others && result.others.length > 0 && (
            <div className="others">
              <p>Did you mean:</p>
              {result.others.map((p) => (
                <button key={p.barcode} onClick={() => pick(p)}>
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}