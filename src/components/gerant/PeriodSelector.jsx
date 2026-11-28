import { useEffect, useMemo, useState } from "react";
import { toLocalISODate as toISO } from "@/lib/gerant/dateIso";

function startOf(granularity, ref) {
  const d = new Date(ref);
  if (granularity === "jour") return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (granularity === "semaine") {
    const day = (d.getDay() + 6) % 7; // lundi = 0
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  }
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function endOf(granularity, start) {
  const d = new Date(start);
  if (granularity === "jour") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  if (granularity === "semaine") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
  return new Date(d.getFullYear(), d.getMonth() + 1, 1);
}

const OPTIONS = [
  { key: "jour", label: "Jour" },
  { key: "semaine", label: "Semaine" },
  { key: "mois", label: "Mois" },
];

/** Sélecteur jour/semaine/mois — expose { start, end } en ISO (end exclusive). */
export default function PeriodSelector({ onChange, initial = "mois" }) {
  const [granularity, setGranularity] = useState(initial);
  const [ref, setRef] = useState(new Date());

  const { start, end, startDate } = useMemo(() => {
    const s = startOf(granularity, ref);
    const e = endOf(granularity, s);
    return { start: toISO(s), end: toISO(e), startDate: s };
  }, [granularity, ref]);

  useEffect(() => { onChange?.({ start, end, granularity }); }, [start, end, granularity]); // eslint-disable-line react-hooks/exhaustive-deps

  const shift = (dir) => {
    const s = startOf(granularity, ref);
    const days = granularity === "jour" ? 1 : granularity === "semaine" ? 7 : 0;
    if (granularity === "mois") {
      setRef(new Date(s.getFullYear(), s.getMonth() + dir, 1));
    } else {
      setRef(new Date(s.getFullYear(), s.getMonth(), s.getDate() + dir * days));
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-xl border border-white/50 bg-white/40 p-1">
        {OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setGranularity(opt.key)}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              granularity === opt.key
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-white/60"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => shift(-1)} className="glass-btn-secondary px-3 py-1.5 text-sm">‹</button>
        <span className="text-sm glass-muted min-w-[9rem] text-center">
          {startDate.toLocaleDateString("fr-FR", { day: granularity === "mois" ? undefined : "2-digit", month: "long", year: "numeric" })}
        </span>
        <button type="button" onClick={() => shift(1)} className="glass-btn-secondary px-3 py-1.5 text-sm">›</button>
      </div>
    </div>
  );
}
