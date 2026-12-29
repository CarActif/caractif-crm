// Interface du pilotage financier (espace gérant). Rendue dans un shadow DOM pour que les styles
// généraux du CRM ne la modifient pas ; ses couleurs suivent le thème choisi (voir style.css).
import { COLS, K, splitK, creerMoteur } from "./moteur";
import css from "./style.css?raw";

const COQUILLE = `<div class="bar glass"><div class="tabs" role="group" aria-label="Rubriques du pilotage"></div><div class="outils"><span id="sv" role="status"></span><input class="chip" id="q" type="search" placeholder="Rechercher" aria-label="Rechercher une donnée" autocomplete="off"><button class="chip" id="scn" aria-label="Choisir un scénario"></button>
<button class="ic" id="un" aria-label="Annuler"><svg viewBox="0 0 24 24"><path d="M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/></svg></button><button class="ic" id="re" aria-label="Rétablir"><svg viewBox="0 0 24 24"><path d="M15 5l5 5-5 5M20 10H10a5 5 0 0 0 0 10h3"/></svg></button></div></div>
<div id="main"></div><aside id="insp" class="insp" aria-label="Détail de la cellule" hidden></aside><div id="tip" class="tip" hidden></div><div id="pop" class="pop" hidden></div>`;

/**
 * racine : shadow root. M : classeur assemblé. scenarios : liste chargée.
 * stockage : { charger, enregistrer, supprimer }. Renvoie la fonction de fermeture.
 */
export function monterPilotage({ racine: R, M, scenarios, stockage, vueInitiale, surVue, enHaut }) {
  R.innerHTML = "<style>" + css + '</style><div class="pil">' + COQUILLE + "</div>";
  const ctl = new AbortController(),
    signal = ctl.signal;
  let fini = false;
  const ecoute = (n, f, o) => R.addEventListener(n, f, { ...(o || {}), signal });
  const { tokenize, untok, parse, base, engine } = creerMoteur(M);
  document.addEventListener(
    "click",
    (e) => {
      if (e.target !== R.host) shut();
    },
    { signal },
  );
  /* ---------- graphiques ---------- */
  const C$ = (r) => n("Charges société!B" + r),
    chl = (r) => String(E.val("Charges société!A" + r)).trim();
  const sum = (a) => a.reduce((s, x) => s + x, 0),
    cut = (s, l = 46) => (s.length > l ? s.slice(0, l - 1) + "…" : s);
  const posts = () =>
    E.order("Salariés admin ou cadres")
      .filter((r) => r > 1 && r !== 17 && E.raw(K("Salariés admin ou cadres", "H", r)) !== undefined)
      .map((r) => ({
        n: String(E.val(K("Salariés admin ou cadres", "A", r))),
        v: n(K("Salariés admin ou cadres", "H", r)),
        key: K("Salariés admin ou cadres", "H", r),
      }));
  const GR = [
    ["cdi", "Commerciaux CDI", 1, [3, 4, 5, 6]],
    ["ind", "Indépendants", 2, [2]],
    ["ann", "Annonces", 3, [7, 8, 9]],
    ["gar", "Garanties Opteven", 4, [10, 11]],
    ["adm", "Équipe et cadres", 5, [13, 14]],
    ["dir", "Dirigeant", 6, [27, 22, 23]],
  ];
  function groups() {
    const line = (r) =>
      r === 13
        ? posts()
        : r === 27
          ? [
              { n: "Ma rémunération nette", v: n("Rémunération gérant!B2"), key: "Rémunération gérant!B2" },
              { n: "Cotisations sociales", v: n("Rémunération gérant!B4"), key: "Rémunération gérant!B4" },
            ]
          : [{ n: chl(r), v: C$(r), key: "Charges société!B" + r }];
    const used = GR.flatMap((g) => g[3]),
      rest = E.order("Charges société").filter((r) => r > 1 && (r < 29 || r > 1000) && !used.includes(r));
    const mk = (id, nm, c, rs) => {
      let sub = rs.flatMap(line);
      const v = sum(rs.map(C$)),
        d = v - sum(sub.map((x) => x.v));
      if (Math.abs(d) > 0.5) sub.push({ n: "Écart avec la ligne de charges", v: d, key: "Charges société!B" + rs[0] });
      return { id, n: nm, c, v, key: "Charges société!B" + rs[0], sub: sub.filter((x) => Math.abs(x.v) >= 0.5) };
    };
    return [...GR.map((g) => mk(...g)), mk("aut", "Autres charges", 7, rest)];
  }
  const NET = (v, key, nm) => ({ id: "net", n: nm || "Résultat net final", c: v < 0 ? "bad" : "ok", v, key });
  const SH = {
    bord: {
      t: "Où part ton chiffre d’affaires",
      c: "C.A HT",
      f: () => [
        ...groups(),
        { id: "is", n: "Impôt sur les sociétés", c: 8, v: C$(31), key: "Charges société!C31" },
        { id: "div", n: "Dividendes", c: 9, v: C$(34), key: "Charges société!B34" },
        NET(C$(35), "Charges société!B35"),
      ],
    },
    equipe: {
      t: "Ce que coûte l’équipe",
      c: "Coût équipe",
      f: () => groups().filter((g) => ["cdi", "ind", "adm", "dir"].includes(g.id)),
    },
    treso: {
      t: "Où part l’argent encaissé (TTC)",
      c: "Encaissé TTC",
      f: () => [
        {
          id: "ch",
          n: "Charges payées TTC",
          c: 1,
          v: n("TRESO TVA!B28"),
          key: "TRESO TVA!B28",
          sub: E.order("TRESO TVA")
            .filter((r) => r > 1 && (r < 28 || r > 1000))
            .map((r) => ({ n: String(E.val("TRESO TVA!A" + r)).trim(), v: n("TRESO TVA!B" + r), key: "TRESO TVA!B" + r }))
            .filter((x) => Math.abs(x.v) >= 0.5),
        },
        { id: "tva", n: "TVA à reverser", c: 2, v: n("TRESO TVA!B31"), key: "TRESO TVA!B31" },
        { id: "is", n: "Impôt sur les sociétés", c: 8, v: n("TRESO TVA!B33"), key: "TRESO TVA!B33" },
        { id: "div", n: "Dividendes", c: 9, v: n("TRESO TVA!B35"), key: "TRESO TVA!B35" },
        NET(n("TRESO TVA!B36"), "TRESO TVA!B36", "Trésorerie finale"),
      ],
    },
    gerant: {
      t: "Où part ton argent",
      c: "Revenus perso",
      f: () => [
        { id: "ir", n: "Impôt sur le revenu", c: 8, v: n("Dépenses!B2"), key: "Dépenses!B2" },
        { id: "ft", n: "Flat tax", c: 9, v: n("Dépenses!B3"), key: "Dépenses!B3" },
        {
          id: "dep",
          n: "Dépenses du quotidien",
          c: 2,
          v: sum(
            E.order("Dépenses")
              .filter((r) => r > 3 && (r < 14 || r > 1000))
              .map((r) => n("Dépenses!B" + r)),
          ),
          key: "Dépenses!B4",
          sub: E.order("Dépenses")
            .filter((r) => r > 3 && (r < 14 || r > 1000))
            .map((r) => ({ n: String(E.val("Dépenses!A" + r)), v: n("Dépenses!B" + r), key: "Dépenses!B" + r }))
            .filter((x) => x.v >= 0.5),
        },
        NET(n("Dépenses!B14"), "Dépenses!B14", "Économie"),
      ],
    },
  };
  const ui = { drill: {}, hov: null, open: new Set(), lev: 0, mode: "tot" };
  /* met à jour sur place si la structure n’a pas bougé, pour que les barres glissent */
  function keyed(box, l, html, upd) {
    const sig = l.map((x) => x.id).join("|");
    if (box.dataset.sig !== sig) {
      box.innerHTML = l.map(html).join("");
      box.dataset.sig = sig;
    }
    [...box.children].forEach((el, i) => upd(el, l[i]));
  }
  const shareCard = (id) =>
    `<section class="card glass viz share" data-sh="${id}"><header><h3>${SH[id].t}</h3><button class="add" data-back hidden>Tout revoir</button></header><div class="sb"><div class="dn"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="88" class="trk"/><g transform="rotate(-90 110 110)"></g></svg><div class="ct"><span></span><b></b><small></small></div></div><div class="lg"></div></div><p class="nt" hidden></p></section>`;
  function paintShare(box) {
    const id = box.dataset.sh,
      d = SH[id],
      all = d.f();
    let dr = all.find((x) => x.id === ui.drill[id]);
    if (dr && !(dr.sub && dr.sub.length > 1)) dr = null;
    const src = dr
      ? dr.sub.map((x, i, a) => ({ ...x, id: dr.id + "~" + x.key, c: dr.c, o: 1 - (0.72 * i) / Math.max(1, a.length - 1) }))
      : all;
    const parts = src.filter((x) => x.v >= 0.5),
      tot = sum(parts.map((x) => x.v)),
      neg = all.find((x) => x.c === "bad");
    if (dr) parts.sort((a, b) => b.v - a.v).forEach((x, i, a) => (x.o = 1 - (0.72 * i) / Math.max(1, a.length - 1)));
    $("h3", box).textContent = dr ? dr.n : d.t;
    $("[data-back]", box).hidden = !dr;
    let acc = 0;
    const g = $("g", box);
    if (g.dataset.sig !== parts.map((x) => x.id).join("|")) {
      g.innerHTML = parts.map((x) => `<circle cx="110" cy="110" r="88" pathLength="100" data-p="${esc(x.id)}"/>`).join("");
      g.dataset.sig = parts.map((x) => x.id).join("|");
    }
    const gap = parts.length > 1 ? 0.5 : 0;
    [...g.children].forEach((el, i) => {
      const p = (parts[i].v / tot) * 100;
      el.style.stroke = `var(--s${parts[i].c})`;
      el.style.strokeOpacity = parts[i].o || 1;
      el.style.strokeDasharray = `${Math.max(0.25, p - gap)} 100`;
      el.style.strokeDashoffset = -acc;
      acc += p;
    });
    keyed(
      $(".lg", box),
      parts,
      (x) => `<button data-p="${esc(x.id)}" data-key="${esc(x.key)}"><i></i><span></span><em></em><b></b><u><s></s></u></button>`,
      (el, x) => {
        const p = (x.v / tot) * 100;
        $("i", el).style.cssText = $("s", el).style.cssText = `background:var(--s${x.c});opacity:${x.o || 1}`;
        $("s", el).style.width = p + "%";
        $("span", el).textContent = cut(x.n) + (x.sub && x.sub.length > 1 ? "\u00a0›" : "");
        $("em", el).textContent = nf(0, 1).format(p) + " %";
        $("b", el).textContent = eur0(x.v * per);
      },
    );
    const h = parts.find((x) => ui.hov === id + "/" + x.id),
      ct = $(".ct", box);
    $("span", ct).textContent = h ? cut(h.n, 30) : dr ? "Total" : neg ? "Charges" : d.c;
    $("b", ct).textContent = eur0((h ? h.v : tot) * per);
    $("small", ct).textContent = h ? nf(0, 1).format((h.v / tot) * 100) + " % du total" : per === 1 ? "par mois" : "par an";
    $$("[data-p]", box).forEach((el) => {
      el.classList.toggle("dim", !!h && el.dataset.p !== h.id);
      el.classList.toggle("hot", !!h && el.dataset.p === h.id);
    });
    const nt = $(".nt", box);
    nt.hidden = !neg || !!dr;
    if (neg) nt.textContent = `Il manque ${eur0(-neg.v * per)} ${per === 1 ? "par mois" : "par an"} pour être à l’équilibre.`;
  }

  /* cascade */
  function paintWf() {
    const box = $("#wf");
    let x = n("Revenus!B7");
    const l = [{ id: "ca", n: "C.A HT", a: 0, b: x, v: x, c: "ca", s: 1, key: "Revenus!B7" }];
    const add = (g) => {
      if (Math.abs(g.v) < 0.5) return;
      const can = g.sub && g.sub.length > 1;
      l.push({ id: g.id + (can ? "+" : ""), n: g.n, a: x - g.v, b: x, v: -g.v, c: g.c, key: g.key, can, gid: g.id });
      if (can && ui.open.has(g.id)) {
        let y = x;
        for (const s of g.sub) {
          l.push({ id: g.id + "~" + s.key, n: s.n, a: y - s.v, b: y, v: -s.v, c: g.c, key: s.key, ch: 1 });
          y -= s.v;
        }
      }
      x -= g.v;
    };
    groups().forEach(add);
    add({ id: "is", n: "Impôt sur les sociétés", c: 8, v: C$(31), key: "Charges société!C31" });
    add({ id: "div", n: "Dividendes", c: 9, v: C$(34), key: "Charges société!B34" });
    const r = C$(35);
    l.push({ id: "net", n: "Résultat net final", a: 0, b: r, v: r, c: r < 0 ? "bad" : "ok", s: 1, key: "Charges société!B35" });
    if (l.some((s) => isNaN(s.a) || isNaN(s.b))) {
      box.dataset.sig = "";
      box.innerHTML = '<p class="err">Une formule est en erreur : regarde l’onglet Contrôles.</p>';
      return;
    }
    const lo = Math.min(0, ...l.flatMap((s) => [s.a, s.b])),
      hi = Math.max(1, ...l.flatMap((s) => [s.a, s.b])),
      w = hi - lo,
      ca = l[0].v;
    keyed(
      box,
      l,
      (s) =>
        `<button class="${s.s ? "s" : ""} ${s.ch ? "ch" : ""}" ${s.can ? `data-w="${s.gid}"` : `data-go="${esc(s.key)}"`}><span></span><i><em></em><u></u></i><b></b></button>`,
      (el, s) => {
        const a = Math.min(s.a, s.b),
          b = Math.max(s.a, s.b);
        $("span", el).textContent = (s.can ? (ui.open.has(s.gid) ? "▾ " : "▸ ") : "") + cut(s.n);
        if (s.can) el.setAttribute("aria-expanded", ui.open.has(s.gid));
        $("em", el).style.left = (-lo / w) * 100 + "%";
        const u = $("u", el);
        u.style.cssText = `left:${((a - lo) / w) * 100}%;width:${((b - a) / w) * 100}%;background:var(--s${s.c})`;
        const B = $("b", el);
        B.textContent = eur0(s.v * per);
        B.className = s.id === "net" ? (s.v < 0 ? "neg" : "pos") : "";
        el.dataset.tip = `${s.n}\n${eur0(Math.abs(s.v) * per)}${ca > 0 && s.id !== "ca" ? "\n" + nf(0, 1).format((Math.abs(s.v) / ca) * 100) + " % du C.A HT" : ""}${s.s ? "" : "\nReste après : " + eur0(s.a * per)}`;
      },
    );
  }

  /* simulateur : résultat selon un réglage */
  const UN = [
    "commerciaux CDI",
    "ventes par CDI",
    "indépendants",
    "ventes par indépendant",
    "€ de prix net vendeur",
    "€ de rémunération",
    "€ de forfait",
  ];
  const U1 = ["commercial CDI", "vente par CDI", "indépendant", "vente par indépendant"];
  let rq = 0,
    cv = {},
    cvG = null,
    drag = false;
  function curve() {
    const [k, , mx, st] = LV[ui.lev],
      cur = n(k) || 0,
      RG = [10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 5000, 10000, 20000, 40000, 80000];
    if (!drag || cv.k !== k)
      cv.max = ui.lev === 4 ? Math.max(mx, cur) : RG.find((m) => m >= Math.max(cur * 1.6, ui.lev === 5 ? 5000 : 10)) || cur * 2;
    const c = { ...S.cells };
    delete c[k];
    if (!drag && ui.lev !== 4) {
      const f = (v) => engine({ cells: { ...c, [k]: v }, rows: S.rows }).val("Charges société!B35") >= 0,
        z = f(0);
      while (f(cv.max) === z) {
        const nx = RG.find((m) => m > cv.max);
        if (!nx || nx > mx) break;
        if (f(mx) === z) break;
        cv.max = nx;
      }
    }
    const sig = k + cv.max + JSON.stringify([c, S.rows]);
    if (cv.sig !== sig) {
      const cnt = ui.lev === 4 ? 150 : 60,
        sp = Math.max(st, Math.ceil(cv.max / cnt / st) * st),
        at = (v) => {
          const r = engine({ cells: { ...c, [k]: v }, rows: S.rows }).val("Charges société!B35");
          return typeof r === "number" ? r : NaN;
        };
      const pts = [];
      for (let v = 0; v <= cv.max + 1e-9; v += sp) pts.push([v, at(v)]);
      let eq = null;
      for (let i = 1; i < pts.length; i++)
        if (pts[i - 1][1] < 0 !== pts[i][1] < 0) {
          const up = pts[i][1] >= 0;
          let v = pts[i - 1][0];
          while (v < pts[i][0] && at(v + st) >= 0 !== up) v += st;
          eq = { v: up ? v + st : v, up };
          break;
        }
      Object.assign(cv, { sig, k, st, pts, eq, at });
    }
    return cur;
  }
  const nice = (lo, hi) => {
    const r = hi - lo || 1,
      p = 10 ** Math.floor(Math.log10(r / 4)),
      s = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => r / x <= 5),
      o = [];
    for (let v = Math.floor(lo / s) * s; v < hi + s * 0.999; v += s) o.push(+v.toPrecision(10));
    return o;
  };
  const kE = (v) =>
    Math.abs(v) >= 1e6
      ? nf(0, 1).format(v / 1e6) + " M€"
      : Math.abs(v) >= 1e3
        ? nf(0, 1).format(v / 1e3) + " k€"
        : N0.format(v) + " €";
  function axes(W, H, L, R, T, B, ys, xs, X, Y, fx) {
    return (
      ys
        .map(
          (v) =>
            `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="${v === 0 ? "z" : "gr"}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${kE(v)}</text>`,
        )
        .join("") + xs.map((v) => `<text x="${X(v)}" y="${H - B + 20}" text-anchor="middle">${fx(v)}</text>`).join("")
    );
  }
  function paintCurve() {
    const sv = $("#cv");
    if (!sv) return;
    const cur = curve(),
      W = sv.clientWidth,
      H = sv.clientHeight,
      L = 62,
      R = 22,
      T = 22,
      B = 30;
    if (!W) return;
    const p = cv.pts.map((q) => [q[0], q[1] * per]).filter((q) => !isNaN(q[1]));
    if (!p.length) {
      sv.innerHTML = "";
      return;
    }
    const now = C$(35) * per,
      vals = p.map((q) => q[1]).concat(0),
      ys = nice(Math.min(...vals), Math.max(...vals)),
      y0 = ys[0],
      y1 = ys.at(-1);
    const X = (v) => L + (v / cv.max) * (W - L - R),
      Y = (v) => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
    const xs = nice(0, cv.max)
      .filter((v) => v <= cv.max && Number.isInteger(v / cv.st))
      .filter((v, i, a) => W > 520 || a.length < 5 || i % 2 === 0);
    const pl = p.map((q, i) => (i ? "L" : "M") + X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1)).join(""),
      ar = pl + `L${X(p.at(-1)[0])} ${Y(0)}L${X(p[0][0])} ${Y(0)}z`,
      z = Y(0);
    const cx = X(Math.min(cur, cv.max)),
      cy = isNaN(now) ? z : Math.max(T, Math.min(H - B, Y(now)));
    sv.innerHTML = `<defs><clipPath id="up"><rect x="0" y="0" width="${W}" height="${z}"/></clipPath><clipPath id="dn"><rect x="0" y="${z}" width="${W}" height="${Math.max(0, H - z)}"/></clipPath></defs>${axes(W, H, L, R, T, B, ys, xs, X, Y, (v) => (ui.lev > 3 ? kE(v) : NX.format(v)))}
 <g clip-path="url(#up)"><path d="${ar}" class="af" style="fill:var(--sok)"/><path d="${pl}" class="li" style="stroke:var(--sok)"/></g><g clip-path="url(#dn)"><path d="${ar}" class="af" style="fill:var(--sbad)"/><path d="${pl}" class="li" style="stroke:var(--sbad)"/></g>
 ${cv.eq ? `<circle cx="${X(cv.eq.v)}" cy="${z}" r="5" class="eq"/>` : ""}<line id="xh" y1="${T}" y2="${H - B}" class="xh" visibility="hidden"/>
 <line x1="${cx}" x2="${cx}" y1="${T}" y2="${H - B}" class="cu"/><circle cx="${cx}" cy="${cy}" r="11" class="hd" style="fill:${now < 0 ? "var(--sbad)" : "var(--sok)"}"/>`;
    cvG = { L, W, R };
    const fv = (v) => uv(v);
    sv.setAttribute("aria-valuemin", 0);
    sv.setAttribute("aria-valuemax", cv.max);
    sv.setAttribute("aria-valuenow", cur);
    sv.setAttribute("aria-valuetext", `${fv(cur)}, résultat ${eur0(now)}`);
    $("#cn").innerHTML = `<span>${esc(fv(cur))}</span><b class="${now < 0 ? "neg" : "pos"}">${eur0(now)}</b>`;
    const allNeg = p.every((q) => q[1] < 0);
    $("#ce").textContent = cv.eq
      ? cv.eq.up
        ? `Équilibre atteint à partir de ${fv(cv.eq.v)}.`
        : `Le résultat reste positif jusqu’à ${fv(cv.eq.v)}.`
      : allNeg
        ? "Toujours négatif sur cette plage : ce réglage seul ne suffit pas."
        : "Toujours positif sur cette plage.";
    $$("[data-lev]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.lev === ui.lev));
  }
  const uv = (v) => (ui.lev > 3 ? N0 : NX).format(v) + " " + ((v < 2 && U1[ui.lev]) || UN[ui.lev]);
  const cvAt = (e) => {
    const r = $("#cv").getBoundingClientRect(),
      v = ((e.clientX - r.left - cvG.L) / (cvG.W - cvG.L - cvG.R)) * cv.max;
    return Math.max(0, Math.min(cv.max, Math.round(v / cv.st) * cv.st));
  };
  const cvSet = (v) => {
    const k = LV[ui.lev][0];
    if (v !== E.raw(k)) setCells({ [k]: v }, "cv" + k);
  };

  /* CDI / indépendants */
  function paintCh() {
    const box = $("#ch");
    if (!box) return;
    const vC = n("Paramètres ventes CDI!B3"),
      vI = n("Paramètres INDÉ!B3"),
      nC = n("Suivi ventes CDI!A2"),
      nI = n("INDEPENDANTS!A2"),
      vt = vC + vI || 1,
      cC = n("Suivi ventes CDI!C2"),
      cI = n("INDEPENDANTS!C2"),
      ft = n("Forfait INDÉ!B7"),
      xt = n("Revenus!B7") - cC - cI - ft,
      fx = isOn(FIX[5]);
    const mk = (id, nm, ca, pay, v, q) => {
      const d = ui.mode === "tot" ? 1 / per : ui.mode === "per" ? q / per : v,
        a = q * n("Coûts unitaires!B2") + ((C$(8) + C$(9)) * v) / vt,
        g = ((C$(10) + C$(11) + C$(12)) * v) / vt;
      return {
        id,
        n: nm,
        none: !q || !v,
        ca: ca / d,
        s: [
          ["Versé aux commerciaux", pay / d, id === "c" ? 1 : 2],
          ["Annonces", a / d, 3],
          ["Garanties et lavage", g / d, 4],
        ],
        r: (ca - pay - a - g) / d,
      };
    };
    const l = [
      mk("c", "Commerciaux CDI", cC + (fx ? (xt * vC) / vt : xt), C$(3) + C$(4) + C$(5) + C$(6), vC, nC),
      mk("i", "Indépendants", cI + ft + (fx ? (xt * vI) / vt : 0), C$(2), vI, nI),
    ];
    const mx = Math.max(1, ...l.filter((x) => !x.none).flatMap((x) => [x.ca, sum(x.s.map((y) => y[1]))]));
    keyed(
      box,
      l,
      () => `<div class="chn"><div class="hd2"><span></span><b></b></div><div class="tr"></div><p></p></div>`,
      (el, x) => {
        $(".hd2 span", el).textContent = x.n;
        const b = $(".hd2 b", el);
        if (x.none) {
          b.textContent = "";
          $(".tr", el).innerHTML = "";
          $(".tr", el).dataset.sig = "";
          $("p", el).textContent = "Aucune vente sur ce canal dans ce scénario.";
          return;
        }
        b.textContent = (x.r < 0 ? "Perd " : "Rapporte ") + eur0(Math.abs(x.r));
        b.className = x.r < 0 ? "neg" : "pos";
        const seg = [...x.s, ...(x.r > 0 ? [["Reste pour la société", x.r, "ok"]] : [])]
          .filter((s) => s[1] > 0.005)
          .map((s) => ({ id: s[0], v: s[1], c: s[2] }));
        keyed(
          $(".tr", el),
          [...seg, ...(x.r < 0 ? [{ id: "C.A", tick: 1 }] : [])],
          (s) => (s.tick ? "<em></em>" : "<button></button>"),
          (e2, s) => {
            if (s.tick) {
              e2.style.left = (x.ca / mx) * 100 + "%";
              return;
            }
            e2.style.width = `calc(${(s.v / mx) * 100}% - 2px)`;
            e2.style.background = `var(--s${s.c})`;
            e2.setAttribute("aria-label", `${s.id} : ${eur0(s.v)}`);
            e2.dataset.tip = `${s.id}\n${eur0(s.v)}\n${nf(0, 1).format((s.v / x.ca) * 100)} % du C.A du canal`;
          },
        );
        $("p", el).textContent =
          `C.A HT apporté : ${eur0(x.ca)}${x.r < 0 ? ". Le trait marque ce C.A : les coûts le dépassent." : ""}`;
      },
    );
    $$("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === ui.mode));
  }

  /* scénarios */
  function paintSc() {
    const box = $("#scs");
    if (!box) return;
    const ev = (d) => {
      const v = engine({ cells: d.cells || {}, rows: d.rows || [] }).val("Charges société!B35");
      return typeof v === "number" ? v * per : 0;
    };
    const l = [
      { id: "", n: "Fichier Numbers d’origine", v: ev({}) },
      ...Object.values({ ...docs, [S.id]: S })
        .sort((a, b) => (a.at || 0) - (b.at || 0))
        .map((d) => ({ id: d.id, n: d.name, v: ev(d), on: d.id === S.id })),
    ];
    const lo = Math.min(0, ...l.map((x) => x.v)),
      hi = Math.max(0, ...l.map((x) => x.v)),
      w = hi - lo || 1;
    keyed(
      box,
      l,
      (x) =>
        `<button ${x.id && !x.on ? `data-open="${esc(x.id)}"` : "disabled"}><span></span><b></b><i><em></em><u></u></i></button>`,
      (el, x) => {
        if (x.id) {
          if (x.on) {
            el.disabled = true;
            delete el.dataset.open;
          } else {
            el.disabled = false;
            el.dataset.open = x.id;
          }
        }
        $("span", el).textContent = x.n + (x.on ? " (ouvert)" : "");
        const b = $("b", el);
        b.textContent = eur0(x.v);
        b.className = x.v < 0 ? "neg" : "pos";
        $("em", el).style.left = (-lo / w) * 100 + "%";
        $("u", el).style.cssText =
          `left:${((Math.min(0, x.v) - lo) / w) * 100}%;width:${(Math.abs(x.v) / w) * 100}%;background:var(--s${x.v < 0 ? "bad" : "ok"})`;
      },
    );
  }

  /* barèmes comparés */
  const bar1 = (t, ca) => {
    let s = 0;
    for (let r = 2; r <= 7; r++) {
      const a = n(K(t, "A", r)),
        b = E.val(K(t, "B", r));
      s += Math.max(0, (typeof b === "number" ? Math.min(ca, b) : ca) - a) * n(K(t, "C", r));
    }
    return s;
  };
  const BT = ["Barème commerciaux CDI", "Barème INDÉPENDANTS"];
  let bmG = null;
  function paintBm(hx) {
    const sv = $("#bm");
    if (!sv) return;
    const W = sv.clientWidth,
      H = sv.clientHeight,
      L = 62,
      R = 14,
      T = 16,
      B = 30;
    if (!W) return;
    const mx = Math.max(20000, ...BT.map((t) => Math.ceil((n(t + "!D9") * 1.2) / 5000) * 5000)),
      st = mx / 100;
    const ser = BT.map((t, i) => ({
        c: i + 1,
        p: Array.from({ length: 101 }, (_, j) => [j * st, bar1(t, j * st)]),
        cur: n(t + "!D9"),
      })),
      ys = nice(0, Math.max(1, ...ser.flatMap((s) => s.p.map((q) => q[1])))),
      y1 = ys.at(-1),
      X = (v) => L + (v / mx) * (W - L - R),
      Y = (v) => T + ((y1 - v) / y1) * (H - T - B);
    sv.innerHTML =
      axes(
        W,
        H,
        L,
        R,
        T,
        B,
        ys,
        nice(0, mx)
          .filter((v) => v <= mx)
          .filter((v, i, a) => W > 520 || a.length < 5 || i % 2 === 0),
        X,
        Y,
        kE,
      ) +
      ser
        .map(
          (s) =>
            `<path d="${s.p.map((q, i) => (i ? "L" : "M") + X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1)).join("")}" class="li" style="stroke:var(--s${s.c})"/>`,
        )
        .join("") +
      (hx === undefined ? "" : `<line x1="${X(hx)}" x2="${X(hx)}" y1="${T}" y2="${H - B}" class="xh"/>`) +
      ser
        .map((s, i) => {
          const v = hx ?? s.cur;
          return `<circle cx="${X(v)}" cy="${Y(bar1(BT[i], v))}" r="6" style="fill:var(--s${s.c})" class="dt"/>`;
        })
        .join("");
    bmG = { L, R, W, mx };
    $("#bl").innerHTML = ser
      .map((s, i) => {
        const v = hx ?? s.cur,
          m = bar1(BT[i], v);
        return `<div><i style="background:var(--s${s.c})"></i><span>${i ? "Indépendant" : "Commercial CDI"}</span><b>${eur0(m)}</b><small>pour ${eur0(v)} de C.A HT, soit ${v ? NP.format((m / v) * 100) : 0} %</small></div>`;
      })
      .join("");
  }
  const bmCard = () =>
    `<div class="row" style="grid-template-columns:minmax(0,1fr)"><section class="card glass viz"><header><h3>Commission brute selon le C.A HT du mois</h3></header><div class="bml" id="bl"></div><svg id="bm" class="plot" role="img" aria-label="Courbe des commissions CDI et indépendants selon le chiffre d’affaires" style="height:260px"></svg></section></div>`;

  const vizCards =
    () => `<div class="row vz2">${shareCard("bord")}<section class="card glass viz"><header><h3>Du chiffre d’affaires au résultat</h3></header><div class="wf" id="wf"></div></section></div>
<div class="row" style="grid-template-columns:minmax(0,1fr)"><section class="card glass viz"><header><h3>Et si je change…</h3><div class="cn" id="cn"></div></header><div class="lvs" role="group" aria-label="Réglage à faire varier">${["Commerciaux CDI", "Ventes par CDI", "Indépendants", "Ventes par indépendant", "Prix du véhicule", "Ma rémunération", "Forfait indépendant"].map((t, i) => `<button data-lev="${i}">${t}</button>`).join("")}</div><svg id="cv" class="plot" tabindex="0" role="slider" aria-label="Résultat net selon le réglage choisi" style="height:320px"></svg><p id="ce" class="eqt"></p><p class="hint">Fais glisser le point pour changer le réglage.</p></section></div>
<div class="row vz2"><section class="card glass viz"><header><h3>CDI ou indépendants : ce que chacun rapporte</h3></header><div class="seg" role="group" aria-label="Base de comparaison"><button data-mode="tot">Total</button><button data-mode="per">Par personne</button><button data-mode="ven">Par vente</button></div><div id="ch"></div><div class="lgd">${[
      [1, "Versé aux CDI"],
      [2, "Versé aux indépendants"],
      [3, "Annonces"],
      [4, "Garanties et lavage"],
      ["ok", "Reste pour la société"],
    ]
      .map(([c, t]) => `<span><i style="background:var(--s${c})"></i>${t}</span>`)
      .join("")}</div></section>
<section class="card glass viz"><header><h3>Résultat net de tes scénarios</h3><button class="add" data-do="dup">+ Scénario</button></header><div id="scs"></div></section></div>`;
  function viz() {
    $$("[data-sh]").forEach(paintShare);
    if ($("#wf")) paintWf();
    paintCurve();
    paintCh();
    paintSc();
    paintBm();
  }
  const tip = (t, e) => {
    const p = $("#tip");
    if (!t) {
      p.hidden = true;
      return;
    }
    p.textContent = t;
    p.hidden = false;
    const w = p.offsetWidth,
      h = p.offsetHeight;
    p.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - w - 8)) + "px";
    p.style.top = (e.clientY - h - 14 < 8 ? e.clientY + 18 : e.clientY - h - 14) + "px";
  };
  ecoute("pointerover", (e) => {
    const p = e.target.closest("[data-p]"),
      b = p && p.closest("[data-sh]"),
      h = p ? b.dataset.sh + "/" + p.dataset.p : null;
    if (h !== ui.hov) {
      const old = ui.hov;
      ui.hov = h;
      $$("[data-sh]").forEach((x) => (b === x || (old && old.startsWith(x.dataset.sh + "/"))) && paintShare(x));
    }
  });
  ecoute("pointermove", (e) => {
    if (drag) {
      const v = cvAt(e);
      cancelAnimationFrame(rq);
      rq = requestAnimationFrame(() => drag && !fini && cvSet(v));
      tip("");
      return;
    }
    const c = e.target.closest("#cv");
    if (c && cvG) {
      const v = cvAt(e),
        r = cv.at(v) * per,
        x = $("#xh"),
        px = cvG.L + (v / cv.max) * (cvG.W - cvG.L - cvG.R);
      x.setAttribute("x1", px);
      x.setAttribute("x2", px);
      x.setAttribute("visibility", "visible");
      tip(`${uv(v)}\nRésultat net : ${eur0(r)}`, e);
      return;
    }
    const x = $("#xh");
    if (x) x.setAttribute("visibility", "hidden");
    const b = e.target.closest("#bm");
    if (b && bmG) {
      const r = b.getBoundingClientRect(),
        v = ((e.clientX - r.left - bmG.L) / (bmG.W - bmG.L - bmG.R)) * bmG.mx;
      paintBm(Math.max(0, Math.min(bmG.mx, Math.round(v / 100) * 100)));
      bmG.h = 1;
    } else if (bmG && bmG.h) paintBm();
    const t = e.target.closest("[data-tip]");
    tip(t && t.dataset.tip, e);
  });
  ecoute("pointerdown", (e) => {
    const c = e.target.closest("#cv");
    if (c && cvG && cvG) {
      drag = true;
      c.setPointerCapture(e.pointerId);
      cvSet(cvAt(e));
    }
  });
  const endDrag = (e) => {
    tip("");
    if (drag) {
      cancelAnimationFrame(rq);
      if (e.type === "pointerup") cvSet(cvAt(e));
      drag = false;
      paintCurve();
    }
  };
  ecoute("pointerup", endDrag);
  ecoute("pointercancel", endDrag);
  window.addEventListener("scroll", () => tip(""), { passive: true, capture: true, signal });
  ecoute("keydown", (e) => {
    if (e.target.id === "cv" && /^Arrow/.test(e.key)) {
      e.preventDefault();
      const s = (/Right|Up/.test(e.key) ? 1 : -1) * cv.st * (e.shiftKey ? 10 : 1);
      cvSet(Math.max(0, (n(LV[ui.lev][0]) || 0) + s));
    }
  });
  const vizRO = new ResizeObserver(() => {
    paintCurve();
    paintBm();
  });
  function vizClick(q) {
    let b;
    if ((b = q("[data-back]"))) {
      delete ui.drill[b.closest("[data-sh]").dataset.sh];
      ui.hov = null;
      paintShare(b.closest("[data-sh]"));
      return true;
    }
    if ((b = q("[data-p]"))) {
      const box = b.closest("[data-sh]"),
        id = box.dataset.sh;
      if (ui.drill[id]) {
        const k = b.dataset.key || $(`.lg [data-p="${CSS.escape(b.dataset.p)}"]`, box).dataset.key;
        go(k);
        return true;
      }
      const x = SH[id].f().find((x) => x.id === b.dataset.p);
      ui.hov = null;
      if (x.sub && x.sub.length > 1) {
        ui.drill[id] = x.id;
        paintShare(box);
      } else go(x.sub && x.sub[0] ? x.sub[0].key : x.key);
      return true;
    }
    if ((b = q("[data-w]"))) {
      const g = b.dataset.w;
      ui.open.has(g) ? ui.open.delete(g) : ui.open.add(g);
      paintWf();
      $(`[data-w="${g}"]`).focus();
      return true;
    }
    if ((b = q("[data-lev]"))) {
      ui.lev = +b.dataset.lev;
      paintCurve();
      return true;
    }
    if ((b = q("[data-mode]"))) {
      ui.mode = b.dataset.mode;
      paintCh();
      return true;
    }
  }
  const $ = (s, r = R) => r.querySelector(s),
    $$ = (s, r = R) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const nf = (a, b = a) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: a, maximumFractionDigits: b });
  const N2 = nf(2),
    N0 = nf(0),
    NX = nf(0, 4),
    NP = nf(0, 2);
  const eur = (v) => N2.format(Math.abs(v) < 0.005 ? 0 : v) + " €",
    eur0 = (v) => N0.format(Math.abs(v) < 0.5 ? 0 : v) + " €";
  const ADD = {
    "Charges société": {
      tpl: 28,
      after: 28,
      init: { A: "Nouvelle charge", B: 0, D: 1.2 },
      mir: { t: "TRESO TVA", tpl: 27, after: 27 },
    },
    Remboursement: { tpl: 3, after: 3, init: { A: "Nouveau frais", B: 0, C: 0 } },
    Dépenses: { tpl: 13, after: 13, init: { A: "Nouvelle dépense", B: 0 } },
    "Salariés admin ou cadres": {
      tpl: 16,
      sec: { 2: 4, 5: 7, 8: 10, 11: 13, 14: 16 },
      init: { A: "Nouveau poste", B: 0, F: 0, G: 0 },
    },
    Lavage: { tpl: 19, after: 19, init: { A: "Nouveau produit", B: 0 } },
    "Barème commission": { tpl: 9, after: 9, init: { A: 150001, B: 200000 } },
    "Tarifs Opteven": { tpl: 19, after: 19, init: { B: "Excellence", C: 1, D: 0, E: 0, F: 12, G: 0, H: 0 } },
    "Options Opteven": { tpl: 40, after: 40, init: { B: "Excellence", C: "Nouvelle option", D: 12, E: 0 } },
    "Coefficients véhicule": { tpl: 5, after: 5, init: { A: "Nouveau type", B: 1 } },
  };
  const V = {
    bord: { n: "Bord", h: "Tableau de bord" },
    ventes: {
      n: "Ventes",
      h: "Ventes",
      l: [
        ["1fr 1fr", ["Paramètres ventes CDI"], ["Paramètres INDÉ"]],
        ["1fr", ["Forfait INDÉ"]],
        ["1fr", ["Suivi ventes CDI", "INDEPENDANTS", "Suivi ventes TTC"]],
        ["1fr 1fr", ["Exemple vente", "Financement"], ["Commission vente"]],
        ["1fr 1fr", ["Barème commerciaux CDI"], ["Barème INDÉPENDANTS"]],
        ["1fr", ["Barème commission"]],
      ],
    },
    equipe: {
      n: "Équipe",
      h: "Équipe et salaires",
      l: [
        ["1fr", ["Commerciaux", "Salariés admin ou cadres"]],
        ["1fr 1fr", ["Voiture societe 2P"], ["Voiture societe Cadre"]],
      ],
    },
    societe: {
      n: "Société",
      h: "Société",
      l: [
        [
          "1.55fr 1fr",
          ["Charges société"],
          ["Revenus", "IS et dividendes", "Coûts unitaires", "Calculs intermédiaires", "Lancement"],
        ],
      ],
    },
    treso: { n: "Tréso", h: "Trésorerie et TVA", l: [["1fr", ["TRESO TVA"]]] },
    garanties: {
      n: "Garanties",
      h: "Garanties Opteven",
      l: [
        ["1fr 1fr", ["Paramètres garanties"], ["Coûts Opteven retenus"]],
        ["1fr", ["Garanties mois type", "Coefficients véhicule", "Tarifs Opteven", "Options Opteven"]],
      ],
    },
    lavage: { n: "Lavage", h: "Lavage", l: [["1fr", ["Lavage"]]] },
    gerant: {
      n: "Gérant",
      h: "Gérant et budget perso",
      l: [["1fr 1fr", ["Rémunération gérant", "Barème IR", "Remboursement"], ["Revenus perso", "Dépenses", "Net"]]],
    },
    controles: { n: "Contrôles", h: "Contrôles" },
  };
  const viewOf = (t) => Object.keys(V).find((v) => (V[v].l || []).some((r) => r.slice(1).flat().includes(t)));
  const CDI = "Paramètres ventes CDI::B3",
    ALL = "(Paramètres ventes CDI::B3+Paramètres INDÉ::B3)";
  const FIX = [
    {
      h: "TVA à reverser : les indépendants manquent dans TRESO TVA",
      p: "Le tableau TRESO TVA démarre à la ligne « Salaires fixes » : la ligne « Salaires indépendants » n’y est pas reprise. La TVA à reverser est donc gonflée du montant versé aux indépendants. Le contrôle affiche quand même OK, car l’erreur s’annule plus bas : la trésorerie finale est juste.",
      m: "TRESO TVA!B31",
      c: { "TRESO TVA!B28": "=SOMME(B2:B27)+Charges société::B2×Charges société::D2" },
    },
    {
      h: "Coût d’un commercial : commissions garanties comptées en trop",
      p: "« TOT BRUT » ajoute une commission de chaque extension (6, 12 et 24 mois), même quand aucune n’est vendue. La commission réelle sur garanties est déjà dans « COMM BRUT ». Une fois corrigé, le total réseau retombe exactement sur la somme des lignes commerciaux de Charges société.",
      m: "Commerciaux!J5",
      c: { "Commerciaux!E4": "=C4+D4" },
    },
    {
      h: "Salaire net d’un commercial : le nombre de commerciaux est ajouté",
      p: "La formule du salaire net se termine par « + nombre de commerciaux ». Le montant affiché est donc trop élevé d’autant d’euros.",
      m: "Commerciaux!K4",
      c: { "Commerciaux!K4": "=E4-(E4×0,22)" },
    },
    {
      h: "C.A moyen d’un indépendant : la cellule affiche sa commission",
      p: "Dans INDEPENDANTS, « C.A MOYEN HT » pointe sur la commission du barème au lieu du chiffre d’affaires.",
      m: "INDEPENDANTS!B3",
      c: { "INDEPENDANTS!B3": "=Barème INDÉPENDANTS::D9" },
    },
    {
      h: "Commission totale d’un indépendant : montant figé",
      p: "Dans Barème INDÉPENDANTS, la « Commission brute totale » est un nombre saisi à la main. Elle ne bouge pas si tu changes les ventes ou le barème.",
      m: "Barème INDÉPENDANTS!D11",
      c: { "Barème INDÉPENDANTS!D11": "=D8" },
    },
    {
      h: "Garanties, financement et lavage : ventes des indépendants absentes des recettes",
      p: "Les coûts Opteven et lavage comptent toutes les ventes, mais les recettes ne comptent que celles des CDI. Sans effet sur le résultat tant que les parts d’extensions, de financement et de lavage sont à 0 %. Dès que tu les montes, le résultat sera sous-évalué.",
      m: "Garanties mois type!K8",
      c: {
        "Revenus!B3": `=${ALL}×Garanties mois type::E9×(1+Paramètres ventes CDI::B1)`,
        "Revenus!B4": `=${ALL}×Financement::B2×Financement::B3`,
        "Revenus!B5": `=${ALL}×Lavage::B2×Lavage::B3`,
        ...Object.fromEntries([2, 3, 4, 5, 6].map((r) => ["Garanties mois type!C" + r, `=${ALL}×B${r}`])),
        ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => ["Lavage!C" + (i + 6), `=${ALL}×B2`])),
      },
    },
    {
      h: "Voitures des cadres : l’assurance n’est pas comptée",
      p: "Pour les commerciaux, le véhicule compte la mensualité et l’assurance. Pour les cadres, seule la mensualité est reprise.",
      m: "Salariés admin ou cadres!H17",
      c: {
        "Salariés admin ou cadres!F9": "=Voiture societe Cadre::B3+Voiture societe Cadre::B4",
        "Salariés admin ou cadres!F10": "=Voiture societe Cadre::B3+Voiture societe Cadre::B4",
      },
    },
  ];
  const LAW = [
    {
      h: "IS : le taux de 15 % est réservé aux sociétés jusqu’à 10 M€ de CA",
      p: "Au-delà de 10 M€ de chiffre d’affaires HT, tout le bénéfice est imposé à 25 %.",
      u: "https://entreprendre.service-public.gouv.fr/vosdroits/F23575?lang=fr",
      s: "service-public.gouv.fr",
      m: "Charges société!C31",
      c: {
        "Charges société!C31":
          "=SI(C30≤0;0;SI(Revenus::C7>10000000;C30×IS et dividendes::B4;MIN(C30;IS et dividendes::B2)×IS et dividendes::B3+MAX(C30-IS et dividendes::B2;0)×IS et dividendes::B4))",
      },
    },
    {
      h: "Impôt sur le revenu : l’abattement de 10 % est plafonné",
      p: "La déduction forfaitaire est limitée à 14 555 € pour les revenus 2025. Le fichier l’applique sans plafond.",
      u: "https://www.legifiscal.fr/actualites-fiscales/4427-revenus-2025-deduction-forfaitaire-traitements-salaires.html",
      s: "legifiscal.fr",
      m: "Rémunération gérant!B11",
      c: { "Rémunération gérant!B7": "=B2×12-MIN(B2×12×B6;14555)" },
    },
    {
      h: "Flat tax sur les dividendes : 31,4 % depuis le 1er janvier 2026",
      p: "Le fichier utilise 30 %. Sans effet tant que la part de dividendes est à 0 %.",
      u: "https://entreprendre.service-public.gouv.fr/actualites/A18796?lang=fr",
      s: "service-public.gouv.fr",
      m: "Dépenses!D3",
      c: { "Dépenses!D3": 0.314 },
    },
  ];

  let S = { id: "main", name: "MIX V1", cells: {}, rows: [] },
    E = engine(S),
    view = "bord",
    per = 1,
    undo = [],
    redo = [],
    sel = null;
  let ver = 0,
    saved = 0,
    saving = false,
    docs = Object.fromEntries(scenarios.map((d) => [d.id, d])),
    lastKey = "",
    lastT = 0;
  const ls = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch (e) {}
    },
  };

  /* libellés et formats */
  const lab = (k) => {
    const { t, c, r } = splitK(k);
    const h = M[t].h && c !== "A" ? base(K(t, c, 1)) : "";
    let a = c === "A" ? "" : E.val(K(t, "A", r));
    if (t === "Tarifs Opteven" || t === "Options Opteven") a = String(a).replace(/\|/g, " · ");
    return [t, a instanceof Error ? "" : a, h].filter(Boolean);
  };
  const kind = (k) => {
    const { t, c, r } = splitK(k);
    let x = M[t].cells[c + r];
    if (!x && ADD[t]) x = M[t].cells[c + ADD[t].tpl];
    if (!x && t === "TRESO TVA") x = M[t].cells[c + 27];
    return (x && x.k) || "n";
  };
  const fmt = (k, v) => {
    if (v instanceof Error) return v.message;
    if (v === true) return "VRAI";
    if (v === false) return "FAUX";
    if (typeof v !== "number") return String(v ?? "").replace(/\|/g, " · ");
    const f = kind(k);
    return f === "e" ? eur(v) : f === "i" ? eur0(v) : f === "p" ? NP.format(v * 100) + " %" : NX.format(v);
  };
  const rawTxt = (k, v) =>
    typeof v !== "number" ? String(v ?? "") : String(kind(k) === "p" ? +(v * 100).toFixed(8) : v).replace(".", ",");
  const pnum = (k, s) => {
    const x = s.replace(/[\s\u202f\u00a0€%]/g, "").replace(",", ".");
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(x)) return null;
    return kind(k) === "p" ? +(x / 100).toPrecision(12) : +x;
  };
  const same = (k, v) => {
    const b = base(k);
    return b !== undefined && b === v;
  };

  /* modifications */
  function snap(key) {
    const n = Date.now();
    if (key && key === lastKey && n - lastT < 1500) {
      lastT = n;
      return;
    }
    lastKey = key || "";
    lastT = n;
    undo.push(clone({ cells: S.cells, rows: S.rows }));
    if (undo.length > 120) undo.shift();
    redo = [];
  }
  function setCells(o, key) {
    snap(key);
    for (const k in o) {
      if (o[k] === undefined || same(k, o[k])) delete S.cells[k];
      else S.cells[k] = o[k];
    }
    changed();
  }
  function changed(full) {
    E = engine(S);
    ver++;
    bar();
    if (full) draw();
    else paint();
    queue();
  }
  function step(a, b) {
    if (!a.length) return;
    b.push(clone({ cells: S.cells, rows: S.rows }));
    Object.assign(S, a.pop());
    lastKey = "";
    changed(true);
  }
  function cloneRow(t, tpl, id, map, init) {
    for (let i = 0; i < M[t].c; i++) {
      const c = COLS[i],
        b = base(K(t, c, tpl));
      let v = init && c in init ? init[c] : b;
      if (typeof v === "string" && v[0] === "=")
        v = "=" + untok(tokenize(v.slice(1)).map((x) => (x.k === "r" && map[x.t || t] === x.r ? { ...x, r: id } : x)));
      if (v !== undefined) S.cells[K(t, c, id)] = v;
    }
  }
  function addRow(t, after) {
    const a = ADD[t];
    snap();
    const id = Math.max(1000, ...S.rows.map((x) => x.id)) + 1,
      map = { [t]: a.tpl };
    if (a.mir) map[a.mir.t] = a.mir.tpl;
    S.rows.push({ t, id, after: after || a.after });
    cloneRow(t, a.tpl, id, map, a.init);
    if (a.mir) {
      S.rows.push({ t: a.mir.t, id, after: a.mir.after });
      cloneRow(a.mir.t, a.mir.tpl, id, map);
    }
    changed(true);
    const el = $(`input[data-k="${CSS.escape(K(t, "A", id))}"]`) || $(`[data-k="${CSS.escape(K(t, "B", id))}"]`);
    if (el) {
      el.focus();
      el.select && el.select();
    }
  }
  function delRow(id) {
    snap();
    S.rows = S.rows.filter((x) => x.id !== id);
    for (const k in S.cells) if (splitK(k).r === id) delete S.cells[k];
    changed(true);
  }

  /* rendu */
  const CH = {
    "Paramètres garanties!B2": () => uniq("Tarifs Opteven", "B"),
    "Paramètres garanties!B3": () => [1, 2],
    "Paramètres garanties!B4": () => uniq("Coefficients véhicule", "B"),
    "Paramètres garanties!B5": () => [
      ...new Set(
        E.order("Options Opteven")
          .slice(1)
          .filter((r) => E.val(K("Options Opteven", "B", r)) === "Classique")
          .map((r) => E.val(K("Options Opteven", "C", r))),
      ),
    ],
    "Commission vente!B2": () => [2, 3, 4, 5, 6].map((r) => E.val("Garanties mois type!A" + r)),
    "Commission vente!B7": () => [0, 1],
  };
  const uniq = (t, c) => [
    ...new Set(
      E.order(t)
        .slice(1)
        .map((r) => E.val(K(t, c, r))),
    ),
  ];
  function cell(t, c, r, first) {
    const k = K(t, c, r),
      raw = E.raw(k);
    if (raw === undefined || raw === null) return "";
    const added = r > M[t].r,
      d = `data-k="${esc(k)}"`,
      id = "c-" + k.replace(/[^\w]/g, (ch) => ch.charCodeAt(0));
    const nm = esc(lab(k).join(", "));
    if (CH[k]) {
      const o = CH[k]();
      if (!o.includes(raw)) o.push(raw);
      return `<select id="${id}" ${d} aria-label="${nm}">${o.map((x, i) => `<option value="${i}"${x === raw ? " selected" : ""}>${esc(k.endsWith("vente!B7") ? (x ? "Oui" : "Non") : typeof x === "number" ? NX.format(x) : x)}</option>`).join("")}</select>`;
    }
    const isF = typeof raw === "string" && raw[0] === "=";
    const rm =
      first && added && t !== "TRESO TVA"
        ? `<button class="rs rm" data-rm="${r}" aria-label="Supprimer cette ligne">×</button>`
        : "";
    if (typeof raw === "number" || (added && !isF))
      return `<span class="in"><button class="rs" data-rs="${esc(k)}" title="Revenir à la valeur du fichier" aria-label="Revenir à la valeur du fichier" hidden>↺</button><input id="${id}" ${typeof raw === "number" ? 'inputmode="decimal"' : 'class="t"'} autocomplete="off" ${d} aria-label="${nm}">${rm}</span>`;
    return (
      `<button id="${id}" class="v${first ? " l" : ""}${!first && typeof E.val(k) === "string" ? " w" : ""}" ${d}></button>` + rm
    );
  }
  function table(t) {
    const m = M[t],
      cs = [...COLS].slice(0, m.c),
      o = E.order(t),
      hd = m.h ? cs.map((c) => base(K(t, c, 1)) || "") : null,
      a = ADD[t];
    const rows = o
      .slice(m.h)
      .map((r) => {
        const has = cs.map((c) => E.raw(K(t, c, r)) !== undefined);
        const sec = t === "Salariés admin ou cadres" && a.sec[r];
        return `<tr class="${m.tot.includes(r) && !sec ? "tot" : ""}${sec ? "sec" : ""}">${cs.map((c, i) => (sec && i === m.c - 1 ? `<td><button class="add" data-add="${esc(t)}" data-after="${sec}">+ Poste</button></td>` : `<td class="${has[i] ? "" : "e"}" data-l="${esc(hd && i ? hd[i] : "")}">${cell(t, c, r, !i)}</td>`)).join("")}</tr>`;
      })
      .join("");
    return `<section class="card glass" data-t="${esc(t)}"><header><h3>${esc(t)}</h3>${a && a.after ? `<button class="add" data-add="${esc(t)}">+ Ligne</button>` : ""}</header><div class="sc"><table class="${m.c > 3 ? "stk" : ""} ${m.c === 4 ? "c4" : m.c > 4 ? "cw" : ""}">${hd ? `<thead><tr>${hd.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows}</tbody></table></div></section>`;
  }
  const LV = [
    ["Suivi ventes CDI!A2", "Commerciaux CDI", 200, 1],
    ["Paramètres ventes CDI!B2", "Ventes par CDI et par mois", 20, 1],
    ["INDEPENDANTS!A2", "Indépendants", 200, 1],
    ["Paramètres INDÉ!B2", "Ventes par indépendant et par mois", 20, 1],
    ["Exemple vente!B2", "Prix net vendeur moyen", 150000, 500],
    ["Rémunération gérant!B2", "Ma rémunération nette par mois", 40000, 100],
    ["Forfait INDÉ!B1", "Forfait par indépendant et par mois HT", 500, 10],
  ];
  const KP = [
    ["Revenus!B7", "C.A HT", 1],
    ["Charges société!B29", "Total des charges", 1],
    ["Charges société!B30", "Résultat avant IS", 1],
    ["TRESO TVA!B31", "TVA à reverser", 1],
    ["Rémunération gérant!B12", "Mon net après impôt", 1],
    ["Net!B4", "Épargne totale (perso + pro)", 1],
  ];
  const LN = {
    cdi: [
      ["Paramètres ventes CDI!B5", "C.A HT apporté"],
      ["Barème commerciaux CDI!D11", "Commission brute"],
      ["Commerciaux!K4", "Salaire net"],
      ["Commerciaux!J4", "Coût total pour la société"],
    ],
    ind: [
      ["Paramètres INDÉ!B5", "C.A HT apporté"],
      ["Barème INDÉPENDANTS!D8", "Commission versée"],
      ["Forfait INDÉ!B1", "Forfait mensuel HT"],
      ["Forfait INDÉ!B3", "Forfait remboursé"],
      ["Forfait INDÉ!B10", "Il touche, forfait déduit"],
    ],
  };
  function bord() {
    const ln = (l) =>
      l.map(([k, n]) => `<button class="ln" data-go="${esc(k)}"><span>${n}</span><b data-o="${esc(k)}"></b></button>`).join("");
    return `<div class="hero"><section class="big glass"><div class="seg" role="group" aria-label="Période"><button data-per="1">Par mois</button><button data-per="12">Par an</button></div><div><p>Résultat net final</p><div class="n" id="net"></div></div><p id="sub"></p></section>
 <section class="lev glass"><h2>Réglages principaux</h2>${LV.map(([k, n, mx, st], i) => `<div class="lv"><label for="lv${i}">${n}</label><span class="in"><input inputmode="decimal" autocomplete="off" data-k="${esc(k)}" id="ln${i}" aria-label="${n}, valeur exacte"></span><input type="range" id="lv${i}" data-r="${esc(k)}" min="0" max="${mx}" step="${st}"></div>`).join("")}</section></div>
 <div class="kp">${KP.map(([k, n]) => `<button class="glass" data-go="${esc(k)}"><span>${n}</span><b data-o="${esc(k)}" data-m></b></button>`).join("")}</div>
 ${vizCards()}
 <div class="row" style="grid-template-columns:repeat(3,minmax(0,1fr))"><section class="card glass"><header><h3>Un commercial CDI, par mois</h3></header>${ln(LN.cdi)}</section><section class="card glass"><header><h3>Un indépendant, par mois</h3></header>${ln(LN.ind)}</section><section class="card glass"><header><h3>Contrôles</h3></header><div id="ckm"></div></section></div>`;
  }
  const n = (k) => {
    const v = E.val(k);
    return typeof v === "number" ? v : NaN;
  };
  const errs = () => {
    const o = [];
    for (const t in M)
      for (const r of E.order(t))
        for (let i = 0; i < M[t].c; i++) {
          const k = K(t, COLS[i], r),
            v = E.val(k);
          if (v instanceof Error) o.push(k);
        }
    return o;
  };
  const RES = new Set(
    ["Charges société!", 30, 32, 33, 35, "TRESO TVA!", 30, 32, 34, 36, "Net!", 2, 3, 4, "Dépenses!", 14].reduce(
      ([o, t], x) => (typeof x === "string" ? [o, x] : [[...o, t + "B" + x, t + "C" + x], t]),
      [[], ""],
    )[0],
  );
  const CK = ["TRESO TVA!B37", "Coûts Opteven retenus!B7"];
  const isOn = (f) => Object.keys(f.c).every((k) => S.cells[k] === f.c[k]);
  function controles() {
    const L = (l, a) =>
      l
        .map(
          (f, i) =>
            `<div class="ck"><div><h4>${f.h}</h4><p>${f.p}${f.u ? ` <a href="${f.u}" target="_blank" rel="noopener" style="color:var(--acc)">Source : ${f.s}</a>` : ""}</p></div><button class="sw" role="switch" data-fix="${a}${i}" aria-label="Corriger : ${esc(f.h)}"></button><div class="fx" data-fx="${a}${i}"></div></div>`,
        )
        .join("");
    return `<div class="row" style="grid-template-columns:1fr"><section class="card glass"><header><h3>Contrôles du fichier</h3></header><div id="ckm"></div></section>
 <section class="card glass"><header><h3>Formules à corriger</h3></header><p>L’application reprend tes formules telles quelles. Active un interrupteur pour appliquer la correction dans ce scénario ; désactive-le pour revenir au fichier.</p>${L(FIX, "f")}</section>
 <section class="card glass"><header><h3>Règles fiscales à vérifier</h3></header><p>Vérifié en décembre 2026. À valider avec ton expert-comptable.</p>${L(LAW, "l")}</section></div>`;
  }
  function draw() {
    const v = V[view];
    vizRO.disconnect();
    $("#main").innerHTML =
      (view === "ventes"
        ? bmCard()
        : SH[view] && view !== "bord"
          ? `<div class="row" style="grid-template-columns:minmax(0,1fr)">${shareCard(view)}</div>`
          : "") +
      (view === "bord"
        ? bord()
        : view === "controles"
          ? controles()
          : v.l
              .map(
                ([g, ...c]) =>
                  `<div class="row" style="grid-template-columns:${g.replace(/([\d.]+fr)/g, "minmax(0,$1)")}">${c.map((x) => `<div class="col">${x.map(table).join("")}</div>`).join("")}</div>`,
              )
              .join(""));
    ["#cv", "#bm"].forEach((x) => $(x) && vizRO.observe($(x)));
    $$(".tabs button").forEach((a) =>
      a.dataset.v === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"),
    );
    paint();
  }
  function paint() {
    for (const el of $$("#main [data-k]")) {
      const k = el.dataset.k,
        v = E.val(k);
      if (el.tagName === "SELECT") continue;
      if (el.tagName === "INPUT") {
        if (el !== R.activeElement) el.value = typeof v === "number" ? fmt(k, v) : (v ?? "");
        el.classList.toggle("neg", v < 0);
        const b = el.previousElementSibling;
        if (b && b.dataset.rs) b.hidden = !(k in S.cells) || base(k) === undefined;
      } else {
        el.textContent = fmt(k, v);
        el.classList.toggle("neg", v < 0);
        el.classList.toggle("pos", v >= 0 && RES.has(k));
        el.classList.toggle("err", v instanceof Error);
      }
    }
    for (const el of $$("#main [data-o]")) {
      const v = n(el.dataset.o) * ("m" in el.dataset ? per : 1);
      el.textContent = isNaN(v) ? "Erreur" : eur0(v);
      el.classList.toggle("neg", v < 0);
      el.classList.toggle("pos", v >= 0 && RES.has(el.dataset.o));
    }
    for (const el of $$("#main [data-r]")) {
      const v = n(el.dataset.r) || 0;
      const mx = LV.find((x) => x[0] === el.dataset.r)[2];
      if (el !== R.activeElement) {
        el.max = Math.max(mx, v);
        el.value = v;
      }
      el.style.setProperty("--p", (v / el.max) * 100 + "%");
    }
    if ($("#net")) {
      const v = n("Charges société!B35") * per;
      $("#net").textContent = isNaN(v) ? "Erreur" : eur0(v);
      $("#net").className = "n " + (v < 0 ? "neg" : "pos");
      $(".big").classList.toggle("neg-bg", v < 0);
      $(".big").classList.toggle("pos-bg", v >= 0);
      $("#sub").textContent =
        `${NX.format(n("Paramètres ventes CDI!B3") + n("Paramètres INDÉ!B3"))} ventes par mois, dont ${NX.format(n("Paramètres ventes CDI!B3"))} par les CDI et ${NX.format(n("Paramètres INDÉ!B3"))} par les indépendants.`;
      $$("[data-per]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.per === per));
    }
    if ($("#ckm")) {
      const er = errs();
      $("#ckm").innerHTML =
        CK.map((k) => {
          const v = E.val(k);
          return `<button class="ln" data-go="${esc(k)}"><span>${k[0] === "T" ? "Trésorerie finale = résultat net final" : "Durées et parts de garanties"}</span><b class="${v === "OK" ? "" : "neg"}">${esc(fmt(k, v))}</b></button>`;
        }).join("") +
        (er.length
          ? `<button class="ln" data-go="${esc(er[0])}"><span>Cellules en erreur</span><b class="neg">${er.length}</b></button>`
          : "") +
        (view === "bord"
          ? `<button class="ln" data-v="controles" style="color:var(--acc)"><span>${[...FIX, ...LAW].filter((f) => !isOn(f)).length} points à vérifier dans les formules</span><b>›</b></button>`
          : "");
    }
    for (const el of $$("[data-fx]")) {
      const f = (el.dataset.fx[0] === "f" ? FIX : LAW)[el.dataset.fx[1]],
        on = isOn(f),
        c0 = { ...S.cells };
      for (const k in f.c) delete c0[k];
      const a = engine({ cells: c0, rows: S.rows }).val(f.m),
        b = engine({ cells: { ...c0, ...f.c }, rows: S.rows }).val(f.m);
      el.textContent = `${lab(f.m).slice(1).join(", ")} : ${fmt(f.m, a)} sans la correction, ${fmt(f.m, b)} avec`;
      $(`[data-fix="${el.dataset.fx}"]`).setAttribute("aria-checked", on);
    }
    viz();
    if (sel) inspect(sel, true);
  }
  function bar() {
    $("#un").disabled = !undo.length;
    $("#re").disabled = !redo.length;
    $("#scn").textContent = S.name;
    const s = $("#sv");
    s.className = "";
    s.textContent = saved < ver ? "Enregistrement…" : "Enregistré";
  }

  /* fiche cellule */
  function inspect(k, soft) {
    sel = k;
    const p = $("#insp"),
      v = E.val(k),
      raw = E.raw(k),
      isF = typeof raw === "string" && raw[0] === "=",
      l = lab(k);
    if (soft && p.contains(R.activeElement) && R.activeElement.tagName === "TEXTAREA") {
      const q = $(".big2", p);
      if (q) q.textContent = fmt(k, v);
      return;
    }
    const mod = k in S.cells && base(k) !== undefined,
      b = base(k);
    const prec = E.refs(k)
      .map((a) => {
        const f = a[0],
          m = a.length > 1;
        return `<button class="ln" data-go="${esc(f)}"><span>${esc(lab(f).join(" › "))}${m ? ` <small>et ${a.length - 1} autres cellules</small>` : ""}</span><b>${m ? "" : esc(fmt(f, E.val(f)))}</b></button>`;
      })
      .join("");
    p.innerHTML = `<button class="ic x" data-x aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div style="padding-right:48px"><small>${esc(l[0])}</small><h3>${esc(l.slice(1).join(" › ") || l[0])}</h3></div>
 ${splitK(k).c === "A" && !isF ? "" : `<div class="big2">${esc(fmt(k, v))}</div>`}
 <label for="fx"><small>${isF ? "Formule" : "Texte"}${mod ? " (modifiée)" : ""}</small></label><textarea class="fi" id="fx" spellcheck="false">${esc(typeof raw === "number" ? rawTxt(k, raw) : raw)}</textarea><div id="fe" class="err" role="alert" hidden></div>
 ${isF ? "<small>Tu peux modifier la formule, ou taper un nombre pour forcer la valeur.</small>" : ""}
 <div class="bt"><button class="btn" data-ap>Appliquer</button>${mod ? `<button class="btn sec" data-orig>Revenir au fichier</button>` : ""}</div>
 ${prec ? `<div class="pr"><small>Calculée à partir de</small>${prec}</div>` : ""}`;
    p.hidden = false;
  }
  function apply() {
    const k = sel,
      s = $("#fx").value.trim();
    let v = s;
    const fe = (m) => {
      $("#fe").hidden = false;
      $("#fe").textContent = m;
    };
    if (s[0] === "=") {
      try {
        parse(s);
        const t = splitK(k).t;
        for (const x of tokenize(s.slice(1)))
          if (x.k === "r") {
            const T = x.t || t;
            if (COLS.indexOf(x.c) >= M[T].c || !E.order(T).includes(x.r)) throw Error(`${T}::${x.c}${x.r} n’existe pas`);
          }
        const old = E.raw(k) === s;
        if (!old) {
          const x = engine({ cells: { ...S.cells, [k]: s }, rows: S.rows }).val(k);
          if (x instanceof Error) throw x;
        }
      } catch (e) {
        return fe(e.message);
      }
    } else {
      const x = pnum(k, s);
      if (x !== null) v = x;
      else if (typeof E.val(k) === "number") return fe("Tape un nombre, ou une formule qui commence par =");
    }
    setCells({ [k]: v });
    draw();
    inspect(k);
  }
  function go(k) {
    const { t } = splitK(k),
      v = viewOf(t);
    if (v !== view) {
      view = v;
      surVue(v);
      draw();
    }
    const el = $(`#main [data-k="${CSS.escape(k)}"]`) || $(`[data-t="${CSS.escape(t)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    const f = el.closest("tr") || el;
    f.classList.remove("flash");
    void f.offsetWidth;
    f.classList.add("flash");
    if (sel && el.tagName === "BUTTON") inspect(k);
    else if (sel) {
      sel = null;
      $("#insp").hidden = true;
    }
  }

  /* menus */
  function pop(at, html) {
    const p = $("#pop");
    p.innerHTML = html;
    p.hidden = false;
    const r = at.getBoundingClientRect();
    p.style.top = r.bottom + 8 + "px";
    p.style.left = Math.max(16, Math.min(r.left, innerWidth - p.offsetWidth - 16)) + "px";
  }
  const shut = () => {
    $("#pop").hidden = true;
  };
  function menu(mode) {
    const l = Object.values(docs);
    if (!docs[S.id]) l.unshift(S);
    l.sort((a, b) => (a.at || 0) - (b.at || 0));
    pop(
      $("#scn"),
      mode
        ? mode
        : l
            .map(
              (d) =>
                `<button class="it" data-open="${esc(d.id)}"><b class="${d.id === S.id ? "on" : ""}">${esc(d.name)}</b>${d.id === S.id ? "<small>Ouvert</small>" : ""}</button>`,
            )
            .join("") +
            `<hr><button class="it" data-do="dup">Dupliquer ce scénario</button><button class="it" data-do="ren">Renommer</button><button class="it" data-do="raz">Remettre les valeurs du fichier</button>${l.length > 1 ? '<button class="it neg" data-do="del">Supprimer ce scénario</button>' : ""}`,
    );
  }
  const ask = (q, a, t, c) =>
    menu(
      `<div style="padding:10px 12px">${q}</div><form data-form="${a}">${t === undefined ? "" : `<input class="fi" id="nm" aria-label="Nom du scénario" maxlength="60" value="${esc(t)}">`}<button class="btn">${c}</button></form>`,
    );
  function load(d) {
    S = clone({ id: d.id, name: d.name, at: d.at || 0, cells: d.cells || {}, rows: d.rows || [] });
    undo = [];
    redo = [];
    lastKey = "";
    ls.set("caractif.pilotage.scenario", S.id);
    E = engine(S);
    saved = ver;
    bar();
    draw();
  }
  async function act(a, name) {
    await flush();
    if (a === "dup") {
      S = clone(S);
      S.id = "s" + Date.now().toString(36);
      S.at = Date.now();
      S.name = name || S.name + " (copie)";
      undo = [];
      redo = [];
      ls.set("caractif.pilotage.scenario", S.id);
      changed(true);
    }
    if (a === "ren") {
      S.name = name || S.name;
      changed();
    }
    if (a === "raz") {
      snap();
      S.cells = {};
      S.rows = [];
      changed(true);
    }
    if (a === "del") {
      const id = S.id;
      try {
        await stockage.supprimer(id);
      } catch (e) {
        shut();
        const s = $("#sv");
        s.className = "bad";
        s.textContent = "Suppression impossible";
        return;
      }
      delete docs[id];
      load(Object.values(docs)[0] || { id: "main", name: "MIX V1" });
    }
    shut();
  }

  /* enregistrement */
  let tm;
  const queue = () => {
    clearTimeout(tm);
    tm = setTimeout(flush, 700);
  };
  const pack = () => clone({ name: S.name, at: S.at || 0, cells: S.cells, rows: S.rows });
  async function flush() {
    clearTimeout(tm);
    if (saved >= ver) return;
    if (saving) return saving;
    const v = ver,
      id = S.id,
      b = pack();
    docs[id] = { ...b, id };
    saving = (async () => {
      try {
        await stockage.enregistrer({ ...b, id });
        if (id === S.id) saved = Math.max(saved, v);
        bar();
      } catch (e) {
        const s = $("#sv");
        s.className = "bad";
        s.textContent = "Non enregistré : réessayer";
      }
    })();
    await saving;
    saving = false;
    if (saved >= v && saved < ver) queue();
  }
  /* événements */
  $(".tabs").innerHTML = Object.entries(V)
    .map(([k, v]) => `<button data-v="${k}">${v.n}</button>`)
    .join("");
  const allerVue = (v) => {
    view = V[v] ? v : "bord";
    sel = null;
    $("#insp").hidden = true;
    surVue(view);
    draw();
    enHaut();
    $(".tabs [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  };
  ecoute("click", (e) => {
    const q = (s) => e.target.closest(s);
    let b;
    if (!q("#pop") && !q("#scn") && !q("#q")) shut();
    if (vizClick(q)) return;
    if ((b = q("[data-v]"))) return allerVue(b.dataset.v);
    if ((b = q("[data-go]"))) {
      shut();
      return go(b.dataset.go);
    }
    if ((b = q("[data-per]"))) {
      per = +b.dataset.per;
      return paint();
    }
    if ((b = q("[data-add]"))) return addRow(b.dataset.add, +b.dataset.after || 0);
    if ((b = q("[data-rm]"))) return delRow(+b.dataset.rm);
    if ((b = q("[data-rs]"))) {
      const k = b.dataset.rs;
      setCells({ [k]: undefined });
      return;
    }
    if ((b = q("[data-fix]"))) {
      const f = (b.dataset.fix[0] === "f" ? FIX : LAW)[b.dataset.fix[1]],
        on = isOn(f);
      return setCells(on ? Object.fromEntries(Object.keys(f.c).map((k) => [k, undefined])) : f.c);
    }
    if (q("[data-x]")) {
      sel = null;
      $("#insp").hidden = true;
      return;
    }
    if (q("[data-ap]")) return apply();
    if (q("[data-orig]")) {
      const k = sel;
      setCells({ [k]: undefined });
      draw();
      return inspect(k);
    }
    if ((b = q("[data-open]"))) {
      const id = b.dataset.open;
      shut();
      if (id !== S.id) flush().then(() => docs[id] && load(docs[id]));
      return;
    }
    if ((b = q("[data-do]"))) {
      const a = b.dataset.do;
      return a === "dup"
        ? ask("Nom du nouveau scénario", "dup", S.name + " (copie)", "Créer")
        : a === "ren"
          ? ask("Nouveau nom", "ren", S.name, "Renommer")
          : a === "raz"
            ? ask("Effacer tes modifications de ce scénario et revenir au fichier Numbers ?", "raz", undefined, "Remettre à zéro")
            : ask("Supprimer définitivement « " + esc(S.name) + " » ?", "del", undefined, "Supprimer");
    }
    if (q("#scn")) return $("#pop").hidden ? menu() : shut();
    if (q("#un")) return step(undo, redo);
    if (q("#re")) return step(redo, undo);
    if (q("#sv.bad")) return flush();
    if ((b = q("#main button[data-k]"))) inspect(b.dataset.k);
  });
  ecoute("submit", (e) => {
    e.preventDefault();
    const f = e.target.dataset.form;
    if (f) act(f, $("#nm")?.value.trim());
  });
  ecoute("focusin", (e) => {
    const t = e.target;
    if (t.matches("#main input[data-k]")) {
      t.value = rawTxt(t.dataset.k, E.raw(t.dataset.k));
      t.select();
    }
  });
  ecoute("focusout", (e) => {
    if (e.target.matches("#main input[data-k]")) setTimeout(() => paint());
  });
  ecoute("input", (e) => {
    const t = e.target;
    if (t.id === "q") return find(t.value);
    if (t.dataset.r) return setCells({ [t.dataset.r]: +t.value }, t.dataset.r);
    if (t.matches("#main input[data-k]")) {
      const k = t.dataset.k;
      if (typeof E.raw(k) === "number") {
        const v = pnum(k, t.value);
        if (v !== null && v !== E.raw(k)) setCells({ [k]: v }, k);
      } else if (t.value[0] !== "=") setCells({ [k]: t.value }, k);
    }
  });
  ecoute("change", (e) => {
    const t = e.target;
    if (t.tagName === "SELECT" && t.dataset.k) {
      const o = CH[t.dataset.k]();
      const r = E.raw(t.dataset.k);
      if (!o.includes(r)) o.push(r);
      setCells({ [t.dataset.k]: o[t.value] });
    }
  });
  ecoute("keydown", (e) => {
    const t = e.target;
    if (e.key === "Escape") {
      shut();
      sel = null;
      $("#insp").hidden = true;
    }
    if (e.key === "Enter" && t.matches("#main input[data-k]")) {
      const l = $$("#main input[data-k]");
      const x = l[l.indexOf(t) + 1];
      x ? x.focus() : t.blur();
    }
    if (e.key === "Enter" && t.id === "q") {
      const b = $("#pop [data-go]");
      if (b && !$("#pop").hidden) {
        t.blur();
        b.click();
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && t.tagName !== "TEXTAREA") {
      e.preventDefault();
      t.blur && t.blur();
      e.shiftKey ? step(redo, undo) : step(undo, redo);
    }
  });
  const norm = (s) =>
    String(s)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  function find(s) {
    s = norm(s.trim());
    if (s.length < 2) return shut();
    const w = s.split(/\s+/),
      o = [];
    for (const t in M)
      for (const r of E.order(t)) {
        const a = E.val(K(t, "A", r));
        if (typeof a !== "string" || (M[t].h && r === 1)) continue;
        const x = norm(t + " " + a);
        if (w.every((y) => x.includes(y))) o.push([t, a, r]);
      }
    pop(
      $("#q"),
      o
        .slice(0, 30)
        .map(([t, a, r]) => {
          const c = ["B", "C", "D", "H"].find((c) => typeof E.val(K(t, c, r)) === "number");
          return `<button class="it" data-go="${esc(K(t, c || "A", r))}">${esc(a.replace(/\|/g, " · "))}<small>${esc(t)}${c ? " · " + esc(fmt(K(t, c, r), E.val(K(t, c, r)))) : ""}</small></button>`;
        })
        .join("") || '<div style="padding:12px">Aucun résultat</div>',
    );
  }
  document.addEventListener(
    "visibilitychange",
    async () => {
      if (document.hidden) return flush();
      // Retour sur l'onglet : on reprend ce qui a pu être modifié depuis un autre appareil.
      if (saved < ver || saving) return;
      try {
        const l = await stockage.charger();
        if (saved < ver || saving || fini) return;
        docs = Object.fromEntries(l.map((d) => [d.id, d]));
        const d = docs[S.id];
        if (
          d &&
          JSON.stringify([d.cells, d.rows, d.name]) !== JSON.stringify([S.cells, S.rows, S.name]) &&
          !$("#main").contains(R.activeElement)
        )
          load(d);
        else if (view === "bord") paintSc();
      } catch (e) {
        /* hors ligne : on garde l'affichage */
      }
    },
    { signal },
  );

  {
    const d = docs[ls.get("caractif.pilotage.scenario")] || docs.main || Object.values(docs)[0];
    if (V[vueInitiale]) view = vueInitiale;
    if (d) load(d);
    else {
      bar();
      draw();
    }
  }
  return function fermer() {
    fini = true;
    flush();
    clearTimeout(tm);
    ctl.abort();
    vizRO.disconnect();
    R.innerHTML = "";
  };
}
