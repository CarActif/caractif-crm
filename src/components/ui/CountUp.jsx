import { useEffect, useRef, useState } from "react";

const reduit = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Compteur animé : monte rapidement jusqu'à la vraie valeur. `format` reçoit le nombre en cours. */
export default function CountUp({ value, format = (n) => Math.round(n).toLocaleString("fr-FR"), duree = 700 }) {
  const cible = Number(value) || 0;
  const [n, setN] = useState(reduit() ? cible : 0);
  const depart = useRef(0);

  useEffect(() => {
    if (reduit()) { setN(cible); return undefined; }
    const de = depart.current;
    const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duree);
      const e = 1 - Math.pow(1 - p, 3);
      const v = de + (cible - de) * e;
      setN(v);
      depart.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
      else { setN(cible); depart.current = cible; }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cible, duree]);

  return <span className="tabular-nums">{format(n)}</span>;
}
