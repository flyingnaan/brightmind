import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const STEPS = [
  { title: "Pick a game", text: "A little logic, a memory challenge, everyday numbers, or a spot-the-difference. Choose whatever takes your fancy.", tint: "bg-reasoning" },
  { title: "Play at your level", text: "Start with something simple. Your next game gently adjusts to you. Easier or harder is always your choice.", tint: "bg-memory" },
  { title: "Get a hint if stuck", text: "Tap “Help Me” for a gentle nudge. Want to see one step? Tap “Show me”. There’s no wrong way to learn.", tint: "bg-numbers" },
];

export default function HowItWorks() {
  return (
    <>
      <p className="eyebrow text-secondary">Simple by design</p>
      <h1 className="mt-4 text-4xl tracking-tighter sm:text-5xl">A brighter day in three little steps</h1>
      <p className="mt-3 text-xl text-muted-foreground">No experience needed. No time limits. Just you and a little play.</p>
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <section key={s.title} className="card-soft p-7">
            <span className={`flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-bold ${s.tint}`}>{i + 1}</span>
            <h2 className="mt-5 text-2xl">{s.title}</h2>
            <p className="mt-2 text-lg leading-relaxed text-muted-foreground">{s.text}</p>
          </section>
        ))}
      </div>
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {[
          { title: "Who this is for", text: "Older adults who want calm, untimed games." },
          { title: "What this is not", text: "Not a medical tool. It does not prevent, detect or treat dementia or memory loss." },
          { title: "Your data", text: "Progress stays in this browser. The AI coach receives only game results, never your name." },
        ].map(({ title, text }) => (
          <section key={title} className="card-soft p-7">
            <h2 className="text-2xl">{title}</h2>
            <p className="mt-2 text-lg leading-relaxed text-muted-foreground">{text}</p>
          </section>
        ))}
      </div>
      <section className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-hero-line bg-hero p-8">
        <div>
          <h2 className="text-3xl">Make it a moment for yourself.</h2>
          <p className="mt-2 text-lg text-muted-foreground">Every day played counts. A day off is just a day off.</p>
        </div>
        <Link to="/games" className="btn-play">
          Let’s play <ArrowRight className="h-6 w-6" aria-hidden />
        </Link>
      </section>
    </>
  );
}
