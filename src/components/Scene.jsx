// Fond fixe façon « visionOS » : un paysage en profondeur, qui bouge légèrement quand la souris bouge,
// pendant que les panneaux de verre restent flottants au même endroit.
// Pour mettre ta propre photo : dépose un fichier public/fond.jpg (il s'affiche par-dessus ce paysage).
import { useEffect, useRef, useState } from "react";

export default function Scene() {
  const [photo, setPhoto] = useState(true);
  const cible = useRef({ x: 0, y: 0 });
  const actuel = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    if (!window.matchMedia("(min-width: 768px) and (pointer: fine)").matches) return undefined;
    const root = document.documentElement;
    let raf;
    const onMove = (e) => {
      cible.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      cible.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const tick = () => {
      actuel.current.x += (cible.current.x - actuel.current.x) * 0.06;
      actuel.current.y += (cible.current.y - actuel.current.y) * 0.06;
      root.style.setProperty("--px", actuel.current.x.toFixed(4));
      root.style.setProperty("--py", actuel.current.y.toFixed(4));
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
      root.style.removeProperty("--px");
      root.style.removeProperty("--py");
    };
  }, []);

  return (
    <div className="scene" aria-hidden>
      <svg className="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7e9be0" />
            <stop offset=".35" stopColor="#b7a6e6" />
            <stop offset=".62" stopColor="#ffb89a" />
            <stop offset=".82" stopColor="#ffe0ae" />
          </linearGradient>
          <radialGradient id="soleil" cx=".62" cy=".66" r=".5">
            <stop offset="0" stopColor="#fff3d1" stopOpacity=".95" />
            <stop offset=".35" stopColor="#ffd29a" stopOpacity=".5" />
            <stop offset="1" stopColor="#ffd29a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9a3d6" /><stop offset="1" stopColor="#e3b9c4" /></linearGradient>
          <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a84c4" /><stop offset="1" stopColor="#c79fb8" /></linearGradient>
          <linearGradient id="m3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6e69b0" /><stop offset="1" stopColor="#9a82a8" /></linearGradient>
          <linearGradient id="m4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4d4a8c" /><stop offset="1" stopColor="#5f5a90" /></linearGradient>
          <filter id="flou1"><feGaussianBlur stdDeviation="2.5" /></filter>
          <filter id="flou2"><feGaussianBlur stdDeviation="1" /></filter>
        </defs>
        <g className="couche c0"><rect x="-300" y="-200" width="2200" height="1300" fill="url(#ciel)" /><rect x="-300" y="-200" width="2200" height="1300" fill="url(#soleil)" /></g>
        <g className="couche c1" filter="url(#flou1)" opacity=".85">
          <path d="M-100 560 L120 470 L260 520 L430 430 L610 540 L790 450 L980 560 L1180 460 L1400 540 L1700 450 L1700 900 L-100 900Z" fill="url(#m1)" />
        </g>
        <g className="couche c2" filter="url(#flou1)">
          <path d="M-100 640 L90 560 L300 620 L520 520 L720 630 L930 540 L1130 650 L1360 560 L1700 640 L1700 900 L-100 900Z" fill="url(#m2)" />
        </g>
        <g className="couche c3" filter="url(#flou2)">
          <path d="M-100 730 L160 660 L380 720 L610 650 L850 740 L1090 670 L1330 750 L1700 690 L1700 900 L-100 900Z" fill="url(#m3)" />
        </g>
        <g className="couche c4">
          <path d="M-100 820 L220 770 L520 830 L860 780 L1180 840 L1450 790 L1700 830 L1700 900 L-100 900Z" fill="url(#m4)" />
        </g>
      </svg>
      {photo && <img className="scene-photo" src="/fond.jpg" alt="" onError={() => setPhoto(false)} />}
      <div className="scene-voile" />
    </div>
  );
}
