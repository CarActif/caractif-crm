// Moteur de calcul du pilotage : lit les formules du classeur (syntaxe Numbers en français) et les évalue.
// Ce fichier ne contient aucun montant : ils viennent de Supabase (table pilotage_modele, gérant uniquement).
export const COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const K = (t, c, r) => t + "!" + c + r;
export const splitK = (k) => {
  const i = k.lastIndexOf("!");
  return { t: k.slice(0, i), c: k[i + 1], r: +k.slice(i + 2) };
};

/** Assemble la structure du classeur et les valeurs de départ. */
export function assembler(structure, valeurs) {
  const M = JSON.parse(JSON.stringify(structure));
  for (const t in M)
    for (const a in M[t].cells) {
      const c = M[t].cells[a];
      if (c.n) c.v = valeurs[t + "!" + a] ?? 0;
    }
  return M;
}

export function creerMoteur(M) {
  const NAMES = Object.keys(M).sort((a, b) => b.length - a.length);
  function tokenize(f) {
    const t = [];
    let i = 0;
    while (i < f.length) {
      const s = f.slice(i),
        c = f[i];
      let m;
      if (/\s/.test(c)) {
        i++;
        continue;
      }
      if (c === '"') {
        const j = f.indexOf('"', i + 1);
        if (j < 0) throw Error("Guillemet non fermé");
        t.push({ k: "s", v: f.slice(i + 1, j) });
        i = j + 1;
        continue;
      }
      const n = NAMES.find((n) => s.startsWith(n + "::"));
      if (n) {
        m = /^\$?([A-Z])\$?(\d+)/.exec(s.slice(n.length + 2));
        if (!m) throw Error("Cellule attendue après " + n + "::");
        t.push({ k: "r", t: n, c: m[1], r: +m[2] });
        i += n.length + 2 + m[0].length;
        continue;
      }
      if ((m = /^\$?([A-Z])\$?(\d+)(?![A-Z0-9(])/.exec(s))) {
        t.push({ k: "r", t: null, c: m[1], r: +m[2] });
        i += m[0].length;
        continue;
      }
      if ((m = /^\d+(?:[.,]\d+)?/.exec(s))) {
        t.push({ k: "n", v: +m[0].replace(",", ".") });
        i += m[0].length;
        continue;
      }
      if ((m = /^[A-ZÀ-ÖØ-Ü][A-ZÀ-ÖØ-Ü.]*(?=\s*\()/i.exec(s))) {
        t.push({ k: "f", v: m[0].toUpperCase() });
        i += m[0].length;
        continue;
      }
      if ((m = /^(<=|>=|<>|[≤≥≠<>=+\-−*\/×÷^&%();:])/.exec(s))) {
        t.push({ k: "o", v: { "<=": "≤", ">=": "≥", "<>": "≠", "−": "-", "*": "×", "/": "÷" }[m[0]] || m[0] });
        i += m[0].length;
        continue;
      }
      throw Error(
        "« " + s.slice(0, 12) + " » n’est pas reconnu" + (c === "," ? " : sépare les arguments par un point-virgule" : ""),
      );
    }
    return t;
  }
  const untok = (ts) =>
    ts
      .map((x) =>
        x.k === "s"
          ? '"' + x.v + '"'
          : x.k === "r"
            ? (x.t ? x.t + "::" : "") + x.c + x.r
            : x.k === "n"
              ? String(x.v).replace(".", ",")
              : x.v,
      )
      .join("");
  function parse(src) {
    const t = tokenize(src.replace(/^=/, ""));
    let p = 0;
    const is = (v) => t[p] && t[p].k === "o" && t[p].v === v,
      eat = (v) => {
        if (!is(v)) throw Error("« " + v + " » attendu");
        p++;
      };
    const lv = [["≤", "≥", "≠", "<", ">", "="], ["&"], ["+", "-"], ["×", "÷"], ["^"]];
    const bin = (l) => {
      if (l === lv.length) return un();
      let a = bin(l + 1);
      while (t[p] && t[p].k === "o" && lv[l].includes(t[p].v)) {
        const o = t[p++].v;
        a = { o, a, b: bin(l + 1) };
      }
      return a;
    };
    const un = () => {
      if (is("-")) {
        p++;
        return { neg: un() };
      }
      if (is("+")) {
        p++;
        return un();
      }
      let a = atom();
      while (is("%")) {
        p++;
        a = { o: "÷", a, b: { n: 100 } };
      }
      return a;
    };
    const atom = () => {
      const x = t[p++];
      if (!x) throw Error("Formule incomplète");
      if (x.k === "n") return { n: x.v };
      if (x.k === "s") return { s: x.v };
      if (x.k === "r") {
        if (is(":")) {
          p++;
          const y = t[p++];
          if (!y || y.k !== "r") throw Error("Plage incomplète");
          return { g: [x, y] };
        }
        return { r: x };
      }
      if (x.k === "f") {
        eat("(");
        const a = [];
        if (!is(")")) {
          a.push(bin(0));
          while (is(";")) {
            p++;
            a.push(bin(0));
          }
        }
        eat(")");
        return { f: x.v, a };
      }
      if (x.v === "(") {
        const a = bin(0);
        eat(")");
        return a;
      }
      throw Error("« " + x.v + " » inattendu");
    };
    const a = bin(0);
    if (p < t.length) throw Error("Fin de formule inattendue");
    return a;
  }
  const AST = new Map(),
    ast = (f) => {
      let a = AST.get(f);
      if (!a) {
        a = parse(f);
        AST.set(f, a);
      }
      return a;
    };
  const base = (k) => {
    const { t, c, r } = splitK(k),
      x = M[t] && M[t].cells[c + r];
    return x ? x.f || x.v : undefined;
  };
  /* st = {cells:{clé:valeur}, rows:[{t,id,after}]} */
  function engine(st) {
    const memo = new Map(),
      busy = new Set();
    const raw = (k) => (k in st.cells ? st.cells[k] : base(k));
    const order = (t) => {
      const o = [];
      // ordre : ligne ajoutée après coup mais affichée au bon endroit, sans changer les numéros existants
      for (const r of M[t].ordre || Array.from({ length: M[t].r }, (_, i) => i + 1)) {
        o.push(r);
        for (const x of st.rows) if (x.t === t && x.after === r) o.push(x.id);
      }
      return o;
    };
    const get = (k) => {
      if (memo.has(k)) {
        const v = memo.get(k);
        if (v instanceof Error) throw v;
        return v;
      }
      const v = raw(k);
      if (typeof v !== "string" || v[0] !== "=") return v;
      if (busy.has(k)) throw Error("Boucle : la cellule dépend d’elle-même");
      busy.add(k);
      try {
        const x = ev(ast(v), splitK(k).t);
        memo.set(k, x);
        return x;
      } catch (e) {
        memo.set(k, e);
        throw e;
      } finally {
        busy.delete(k);
      }
    };
    const cells = (g, T) => {
      const [a, b] = g,
        t = a.t || T,
        out = [],
        lo = Math.min(a.r, b.r),
        hi = Math.max(a.r, b.r);
      const c1 = COLS.indexOf(a.c),
        c2 = COLS.indexOf(b.c);
      const rs =
        a.r > M[t].r || b.r > M[t].r
          ? order(t).slice(order(t).indexOf(a.r), order(t).indexOf(b.r) + 1)
          : order(t).filter((r) => {
              const x = r <= M[t].r ? r : st.rows.find((y) => y.t === t && y.id === r).after;
              return x >= lo && x <= hi;
            });
      for (const r of rs) for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) out.push(K(t, COLS[c], r));
      return out;
    };
    const num = (v) => {
      if (v === undefined || v === null || v === "") return 0;
      if (typeof v === "boolean") return +v;
      if (typeof v === "number") return v;
      throw Error("Texte « " + v + " » dans un calcul");
    };
    const str = (v) =>
      v === undefined || v === null ? "" : typeof v === "number" ? String(+v.toPrecision(15)).replace(".", ",") : String(v);
    const eq = (a, b) =>
      typeof a === "string" && typeof b === "string" ? a.toLowerCase() === b.toLowerCase() : (a ?? 0) === (b ?? 0);
    function ev(n, T) {
      const E = (x) => ev(x, T),
        R = (x) => (x.g ? cells(x.g, T).map(get) : x.r ? [get(K(x.r.t || T, x.r.c, x.r.r))] : null);
      const nums = (a) => a.flatMap((x) => (R(x) ? R(x).filter((v) => typeof v === "number") : [num(E(x))]));
      if ("n" in n) return n.n;
      if ("s" in n) return n.s;
      if (n.r) return get(K(n.r.t || T, n.r.c, n.r.r));
      if (n.g) throw Error("Plage utilisée hors d’une fonction");
      if (n.neg) return -num(E(n.neg));
      if (n.o) {
        const a = E(n.a),
          b = E(n.b);
        switch (n.o) {
          case "+":
            return num(a) + num(b);
          case "-":
            return num(a) - num(b);
          case "×":
            return num(a) * num(b);
          case "÷":
            if (num(b) === 0) throw Error("Division par zéro");
            return num(a) / num(b);
          case "^":
            return num(a) ** num(b);
          case "&":
            return str(a) + str(b);
          case "=":
            return eq(a, b);
          case "≠":
            return !eq(a, b);
          case "<":
            return num(a) < num(b);
          case ">":
            return num(a) > num(b);
          case "≤":
            return num(a) <= num(b);
          case "≥":
            return num(a) >= num(b);
        }
      }
      const a = n.a;
      switch (n.f) {
        case "SOMME":
          return nums(a).reduce((x, y) => x + y, 0);
        case "MAX":
          return Math.max(...nums(a));
        case "MIN":
          return Math.min(...nums(a));
        case "MOYENNE": {
          const v = nums(a);
          if (!v.length) throw Error("Division par zéro");
          return v.reduce((x, y) => x + y, 0) / v.length;
        }
        case "ABS":
          return Math.abs(num(E(a[0])));
        case "ARRONDI": {
          const p = 10 ** (a[1] ? num(E(a[1])) : 0);
          return Math.round(num(E(a[0])) * p) / p;
        }
        case "SI":
          return E(a[0]) ? (a[1] ? E(a[1]) : true) : a[2] ? E(a[2]) : false;
        case "ET":
          return a.every((x) => !!E(x));
        case "OU":
          return a.some((x) => !!E(x));
        case "SOMME.SI": {
          const r = R(a[0]),
            c = E(a[1]),
            s = a[2] ? R(a[2]) : r;
          return r.reduce((t, v, i) => t + (eq(v, c) && typeof s[i] === "number" ? s[i] : 0), 0);
        }
        case "SOMMEPROD": {
          const l = a.map(R);
          return l[0].reduce((t, _, i) => t + l.reduce((p, x) => p * (typeof x[i] === "number" ? x[i] : 0), 1), 0);
        }
        case "EQUIV": {
          const v = num(E(a[0])),
            l = R(a[1]),
            m = a[2] ? num(E(a[2])) : 1;
          let b = -1;
          l.forEach((x, i) => {
            if (typeof x === "number" && (m === 0 ? x === v : x <= v && (b < 0 || x >= l[b]))) b = i;
          });
          if (b < 0) throw Error("Valeur absente du barème");
          return b + 1;
        }
        case "INDEX": {
          const l = R(a[0]),
            i = num(E(a[1]));
          if (i < 1 || i > l.length) throw Error("Ligne hors du tableau");
          return l[i - 1];
        }
      }
      throw Error("Fonction " + n.f + " non prise en charge");
    }
    const refs = (k) => {
      const v = raw(k),
        o = [];
      if (typeof v !== "string" || v[0] !== "=") return o;
      const T = splitK(k).t;
      const w = (n) => {
        if (!n || typeof n !== "object") return;
        if (n.r) o.push([K(n.r.t || T, n.r.c, n.r.r)]);
        else if (n.g) o.push(cells(n.g, T));
        else {
          [n.a, n.b, n.neg].flat().forEach(w);
        }
      };
      try {
        w(ast(v));
      } catch (e) {}
      return o;
    };
    return {
      raw,
      get,
      order,
      refs,
      val: (k) => {
        try {
          return get(k);
        } catch (e) {
          return e;
        }
      },
    };
  }

  return { tokenize, untok, parse, base, engine };
}
