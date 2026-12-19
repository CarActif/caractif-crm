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
    // La boucle ne tourne que pendant le mouvement : au repos, plus aucun calcul.
    const tick = () => {
      actuel.current.x += (cible.current.x - actuel.current.x) * 0.06;
      actuel.current.y += (cible.current.y - actuel.current.y) * 0.06;
      root.style.setProperty("--px", actuel.current.x.toFixed(4));
      root.style.setProperty("--py", actuel.current.y.toFixed(4));
      const reste = Math.abs(cible.current.x - actuel.current.x) + Math.abs(cible.current.y - actuel.current.y);
      raf = reste > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const onMove2 = (e) => { onMove(e); if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("pointermove", onMove2, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove2);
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
            <stop offset="0" stopColor="#0b1030" />
            <stop offset=".4" stopColor="#2a2563" />
            <stop offset=".58" stopColor="#7a3f86" />
            <stop offset=".68" stopColor="#e8707a" />
            <stop offset=".74" stopColor="#ffb36b" />
          </linearGradient>
          <radialGradient id="lueur" cx=".5" cy=".7" r=".42">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity=".85" />
            <stop offset=".4" stopColor="#ff9a6b" stopOpacity=".35" />
            <stop offset="1" stopColor="#ff9a6b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="route" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a2f5c" />
            <stop offset=".25" stopColor="#1a1838" />
            <stop offset="1" stopColor="#07091c" />
          </linearGradient>
          <linearGradient id="colline" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2f66" /><stop offset="1" stopColor="#1d1a45" /></linearGradient>
          <linearGradient id="ville" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#241f55" /><stop offset="1" stopColor="#140f36" /></linearGradient>
          <linearGradient id="blanc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".95" /></linearGradient>
          <linearGradient id="rouge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff3b3b" stopOpacity="0" /><stop offset="1" stopColor="#ff3b3b" stopOpacity=".95" /></linearGradient>
          <filter id="flou1"><feGaussianBlur stdDeviation="2" /></filter>
          <filter id="flou3"><feGaussianBlur stdDeviation="6" /></filter>
          <filter id="flou8"><feGaussianBlur stdDeviation="14" /></filter>
        </defs>
        <g className="couche c0">
          <rect x="-300" y="-200" width="2200" height="1300" fill="url(#ciel)" />
          <rect x="-300" y="-200" width="2200" height="1300" fill="url(#lueur)" />
          {[[120,90],[310,160],[520,70],[760,130],[980,60],[1210,150],[1420,80],[1530,200],[60,240],[660,230],[1110,250]].map(([x,y],i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 1.8} fill="#fff" opacity={0.5 + (i % 4) * 0.12} />)}
        </g>
        <g className="couche c1" filter="url(#flou1)">
          <path d="M-100 640 L150 580 L330 620 L560 560 L800 610 L1040 570 L1290 625 L1520 575 L1700 620 L1700 900 L-100 900Z" fill="url(#colline)" />
        </g>
        <g className="couche c2">
          <path d="M-50 650 L-50 600 L40 600 L40 560 L90 560 L90 610 L170 610 L170 575 L215 575 L215 620 L300 620 L300 590 L360 590 L360 640 L1240 640 L1240 595 L1300 595 L1300 570 L1360 570 L1360 615 L1440 615 L1440 585 L1500 585 L1500 630 L1700 630 L1700 700 L-50 700Z" fill="url(#ville)" />
          {[[60,585],[195,600],[330,612],[1275,600],[1385,598],[1470,606]].map(([x,y],i) => <rect key={i} x={x} y={y} width="6" height="4" fill="#ffd48a" opacity=".8" />)}
        </g>
        <g className="couche c3">
          <path d="M690 655 L910 655 L1900 900 L-300 900Z" fill="url(#route)" />
          <path d="M690 655 L-300 900 M910 655 L1900 900" stroke="#ffb36b" strokeOpacity=".55" strokeWidth="2" fill="none" />
          {[0,1,2,3,4,5].map((i) => { const t = (i + 1) / 7; const y = 655 + 245 * t * t * 1.4; const w = 3 + 22 * t * t * 1.4; const h = 8 + 70 * t * t * 1.4; return <rect key={i} x={800 - w / 2} y={y} width={w} height={h} fill="#ffe3b8" opacity={0.35 + t * 0.4} />; })}
        </g>
        <g className="couche c4" filter="url(#flou3)">
          <path d="M770 660 L520 900 L700 900 L790 660Z" fill="url(#blanc)" opacity=".75" />
          <path d="M840 660 L1010 900 L1190 900 L870 660Z" fill="url(#rouge)" opacity=".85" />
          <path d="M800 662 L680 900 L760 900 L810 662Z" fill="url(#blanc)" opacity=".55" />
        </g>
        <g className="couche c4" filter="url(#flou8)" opacity=".7"><ellipse cx="800" cy="660" rx="120" ry="26" fill="#ffc48a" /></g>
      </svg>
      {photo && <img className="scene-photo" src="/fond.jpg" alt="" onError={() => setPhoto(false)} />}
      <div className="scene-voile" />
    </div>
  );
}
