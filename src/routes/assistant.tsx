import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResultCard } from "@/components/kagah/ResultCards";
import { askAssistant } from "@/lib/api/travel.functions";
import type { AgentCard } from "@/services/types";

export const Route = createFileRoute("/assistant")({
  head: () => ({ meta: [
    { title: "AI travel assistant — Kagah" },
    { name: "description", content: "Chat with Kagah's travel assistant about UK attractions, food, transport and budgets." },
    { property: "og:title", content: "AI travel assistant — Kagah" },
    { property: "og:description", content: "Chat about UK trips and get structured results." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Assistant,
});

type Msg = { role: "user" | "assistant"; text: string; cards?: AgentCard[] };
const SUGGEST = ["Things to do in Edinburgh", "Where to eat in Bath", "Hotels in York", "Weekend in Cardiff for £400"];

function Assistant() {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", text: "Hi, I'm Kagah. Ask me about places, food, transport or budgets in the UK. (Travel tools with live search where available. AI routing is used only when configured.)" }]);
  const [engine,setEngine]=useState<"rules-live"|"rules-mock"|"llm"|null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setMsgs((m) => [...m, { role: "user", text }]); setInput(""); setBusy(true);
    try { const r = await askAssistant({ data: { message: text } }); setEngine(r.engine); setMsgs((m) => [...m, { role: "assistant", text: r.text, cards: r.cards }]); }
    catch { setMsgs((m) => [...m, { role: "assistant", text: "Sorry, something went wrong. Please try again." }]); }
    finally { setBusy(false); }
  };
  const latest = [...msgs].reverse().find((m) => m.role === "assistant")?.cards ?? [];
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_380px]">
      <section className="flex h-[75vh] flex-col rounded-2xl border border-border bg-card shadow-card">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {msgs.map((m, i) => (
            <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${m.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted"}`}>{m.text}</div>
          ))}
          {busy && <div className="w-16 animate-pulse rounded-2xl bg-muted px-4 py-2 text-sm">…</div>}
        </div>
        <div className="flex flex-wrap gap-2 px-4">{SUGGEST.map((s) => <button key={s} onClick={() => void send(s)} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-secondary">{s}</button>)}</div>
        <form className="flex gap-2 p-4" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about a UK trip…" />
          <Button type="submit" variant="hero" disabled={busy}>Send</Button>
        </form>
      </section>
      <aside className="space-y-3">
        <h2 className="text-2xl font-bold">Results</h2>{engine && <p className="text-xs text-muted-foreground">{engine==="llm"?"AI-selected travel tools":"Built-in travel tools (rules-based)"}</p>}
        {latest.length ? latest.map((c, i) => <ResultCard key={i} card={c} />) : <p className="text-sm text-muted-foreground">Structured results will appear here.</p>}
      </aside>
    </div>
  );
}
