import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { dateKey } from "@/lib/progress";
import { useProgress } from "@/hooks/use-progress";

export default function HabitCalendar() {
  const { days } = useProgress();
  const played = new Set(days);
  const today = new Date();
  const [offset, setOffset] = useState(0);
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const todayKey = dateKey(today);

  return (
    <section className="card-soft p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-2xl">Your little daily habit</h2>
        <Sun className="mt-1 h-6 w-6 shrink-0" aria-hidden />
      </div>
      <p className="mt-1 text-muted-foreground">Every day you play is a good day.</p>

      <div className="mt-5 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => setOffset(offset - 1)} className="flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-reasoning">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </button>
        <h3 className="text-lg">{first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
        <button type="button" aria-label="Next month" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} className="flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-reasoning disabled:opacity-30">
          <ChevronRight className="h-6 w-6" aria-hidden />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="py-2 text-sm font-bold text-muted-foreground">
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const key = dateKey(new Date(first.getFullYear(), first.getMonth(), i + 1));
          const done = played.has(key);
          const isToday = key === todayKey;
          return (
            <span key={key} className="flex justify-center py-0.5">
              <span
                aria-label={`${i + 1}${done ? ", played" : ""}${isToday ? ", today" : ""}`}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full",
                  done && "bg-secondary font-bold text-secondary-foreground",
                  isToday && !done && "border-2 border-secondary font-bold text-secondary",
                  isToday && done && "ring-2 ring-secondary ring-offset-2 ring-offset-card",
                )}
              >
                {i + 1}
              </span>
            </span>
          );
        })}
      </div>

      <div className="mt-4 flex gap-6 border-t border-border pt-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <Check className="h-3 w-3" aria-hidden />
          </span>
          Day played
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 rounded-full border-2 border-secondary" /> Today
        </span>
      </div>
    </section>
  );
}
