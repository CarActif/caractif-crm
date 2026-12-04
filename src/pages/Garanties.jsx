import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useParametres } from "@/hooks/useParametres";
import { calculerOffres } from "@/lib/garanties";
import { ShieldCheck, ChevronDown } from "lucide-react";

const eur = (n) => `${Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const ANNEE = new Date().getFullYear();

export default function Garanties() {
  const { isGerant } = useCurrentAgent();
  const p = useParametres();
  const [data, setData] = useState({ niveaux: [], tarifs: [], options: [], coefs: [] });
  const [mandats, setMandats] = useState([]);
  const [annee, setAnnee] = useState("");
  const [km, setKm] = useState("");
  const [coefCode, setCoefCode] = useState("standard");
  const [constr, setConstr] = useState(false);
  const [moisC, setMoisC] = useState(12);
  const [mandatId, setMandatId] = useState("");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState({}); // "niveau|duree" -> [codes options]
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const [a, b, c, d, m] = await Promise.all([
        supabase.from("garantie_niveaux").select("*").order("ordre"),
        supabase.from("garantie_tarifs").select("*"),
        supabase.from("garantie_options").select("*"),
        supabase.from("garantie_coefficients").select("*").order("coefficient"),
        supabase.from("mandats").select("id,marque,modele,immatriculation,annee,kilometrage").order("marque", { ascending: true }).limit(2000),
      ]);
      const e = a.error || b.error || c.error || d.error;
      if (e) setErr(e.message);
      setData({ niveaux: a.data ?? [], tarifs: b.data ?? [], options: c.data ?? [], coefs: d.data ?? [] });
      setMandats(m.data ?? []);
    })();
  }, []);

  const normaliser = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
  const mandatsFiltres = [...mandats]
    .filter((m) => {
      const q = normaliser(recherche);
      if (!q) return true;
      return normaliser(`${m.marque} ${m.modele} ${m.immatriculation}`).includes(q) || normaliser(`${m.immatriculation} ${m.marque} ${m.modele}`).includes(q);
    })
    .sort((a, b) => `${a.marque ?? ""} ${a.modele ?? ""}`.localeCompare(`${b.marque ?? ""} ${b.modele ?? ""}`, "fr", { sensitivity: "base" }));

  const choisirMandat = (id) => {
    setMandatId(id);
    const m = mandats.find((x) => x.id === id);
    if (m) { setAnnee(m.annee ?? ""); setKm(m.kilometrage ?? ""); }
  };

  const coef = Number(data.coefs.find((c) => c.code === coefCode)?.coefficient ?? 1);
  const age = annee === "" ? null : Math.max(0, ANNEE - Number(annee));
  const offres = useMemo(() => calculerOffres({
    age, km: km === "" ? null : Number(km), coef, niveaux: data.niveaux, tarifs: data.tarifs, options: data.options,
    margePct: Number(p.marge_garantie_pct ?? 50), partPct: Number(p.part_commercial_garantie_pct ?? 50),
    sousGarantieConstructeur: constr, moisConstructeur: Number(moisC),
  }), [age, km, coef, data, p, constr, moisC]);

  const bascule = (cle, code) => setChoix((c) => {
    const l = c[cle] ?? [];
    return { ...c, [cle]: l.includes(code) ? l.filter((x) => x !== code) : [...l, code] };
  });

  const eligibles = offres.filter((o) => o.eligible);
  const kmOk = km !== "" && annee !== "";

  // Durées proposées (pastilles) : 3 / 6 / 12 / 24 mois + "Au mois" (sous garantie constructeur)
  const dureeKey = (l) => `${l.duree}${l.mensuelle ? "m" : ""}`;
  const durees = useMemo(() => {
    const m = new Map();
    eligibles.forEach(({ offres: lignes }) => lignes.forEach((l) => m.set(dureeKey(l), l.mensuelle ? "Au mois" : `${l.duree} mois`)));
    return [...m.entries()]
      .sort((x, y) => (x[0].endsWith("m") ? 1 : 0) - (y[0].endsWith("m") ? 1 : 0) || parseInt(x[0]) - parseInt(y[0]))
      .map(([k, label]) => ({ k, label }));
  }, [eligibles]);
  const [dureeSel, setDureeSel] = useState("");
  const dureeActive = durees.find((d) => d.k === dureeSel) ? dureeSel : (durees.find((d) => d.k === "12")?.k ?? durees[0]?.k ?? "");
  const [ouvert, setOuvert] = useState("");

  const lignesDuree = eligibles
    .map(({ niveau, offres: lignes }) => ({ niveau, l: lignes.find((x) => dureeKey(x) === dureeActive) }))
    .filter((x) => x.l);

  const totaux = (l, sel) => {
    // Incluse sans option = offerte (0). Dès qu'une option est ajoutée, le client paie la garantie complète + les options.
    const zero = { cout: 0, margeHt: 0, ht: 0, ttc: 0, com: 0 };
    const base = l.incluse && sel.length === 0 ? zero : { cout: l.cout, margeHt: l.margeHt, ht: l.prixHt, ttc: l.prixTtc, com: l.commission };
    return sel.reduce((acc, o) => ({ cout: acc.cout + o.cout, margeHt: acc.margeHt + o.margeHt, ht: acc.ht + o.prixHt, ttc: acc.ttc + o.prixTtc, com: acc.com + o.commission }), base);
  };

  const champ = "mt-1 w-full border border-slate-200 rounded-xl p-2.5 bg-white text-base";

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-7 h-7 shrink-0 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-bold leading-tight">Garanties</h1>
          <p className="text-sm text-gray-500">Renseignez l'année et le kilométrage, choisissez une durée.</p>
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-slate-600">Année
            <input type="number" inputMode="numeric" className={champ} value={annee} onChange={(e) => setAnnee(e.target.value)} placeholder={String(ANNEE - 5)} />
          </label>
          <label className="text-sm text-slate-600">Kilométrage
            <input type="number" inputMode="numeric" className={champ} value={km} onChange={(e) => setKm(e.target.value)} placeholder="85000" />
          </label>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-500 select-none py-1">Reprendre un véhicule de mes mandats ou préciser le type</summary>
          <div className="space-y-2 pt-2">
            <input type="search" className={champ} value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Plaque, marque, modèle…" />
            <select className={champ} value={mandatId} onChange={(e) => choisirMandat(e.target.value)}>
              <option value="">Saisie libre{recherche ? ` (${mandatsFiltres.length} résultat${mandatsFiltres.length > 1 ? "s" : ""})` : ""}</option>
              {mandatsFiltres.map((m) => <option key={m.id} value={m.id}>{m.marque} {m.modele} {m.immatriculation ? `(${m.immatriculation})` : ""} - {m.annee ?? "?"} - {m.kilometrage ?? "?"} km</option>)}
            </select>
            <select className={champ} value={coefCode} onChange={(e) => setCoefCode(e.target.value)}>
              {data.coefs.map((c) => <option key={c.code} value={c.code}>{c.code === "standard" ? c.libelle : `Coefficient ${c.coefficient} : ${c.libelle}`}</option>)}
            </select>
            {kmOk && Number(km) <= 50000 && (
              <div className="space-y-2">
                <label className="flex items-center gap-2"><input type="checkbox" checked={constr} onChange={(e) => setConstr(e.target.checked)} /> Encore sous garantie constructeur</label>
                {constr && <label className="flex items-center gap-2">Durée <input type="number" min={1} max={36} className="w-20 border border-slate-200 rounded-lg p-1" value={moisC} onChange={(e) => setMoisC(e.target.value)} /> mois (1 à 36)</label>}
              </div>
            )}
          </div>
        </details>
      </div>

      {!kmOk && <p className="text-center text-sm text-slate-400 py-6">Les garanties possibles s'afficheront ici.</p>}

      {kmOk && eligibles.length === 0 && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm">Aucune garantie ne correspond à ce véhicule (plus de 20 ans ou plus de 200 000 km).</p>
      )}

      {kmOk && eligibles.length > 0 && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {durees.map((d) => (
              <button key={d.k} onClick={() => { setDureeSel(d.k); setOuvert(""); }}
                className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium border transition ${dureeActive === d.k ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"}`}>
                {d.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {lignesDuree.map(({ niveau, l }) => {
              const cle = `${niveau.code}|${dureeKey(l)}`;
              const sel = l.options.filter((o) => (choix[cle] ?? []).includes(o.code));
              const t = totaux(l, sel);
              const gratuite = l.incluse && sel.length === 0;
              const open = ouvert === cle;
              return (
                <div key={cle} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <button className="w-full flex items-center justify-between gap-3 p-4 text-left" onClick={() => setOuvert(open ? "" : cle)}>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{niveau.nom}</p>
                      <p className="text-xs text-slate-500">Plafond {niveau.plafond_eur.toLocaleString("fr-FR")} € par sinistre</p>
                    </div>
                    <div className="text-right shrink-0">
                      {gratuite ? (
                        <>
                          <p className="font-semibold text-slate-900">Offerte</p>
                          <p className="text-xs font-medium text-red-600">0 € de commission</p>
                        </>
                      ) : (
                        <>
                          <p className="font-semibold text-slate-900">{eur(t.ttc)}</p>
                          <p className="text-xs text-emerald-700">+ {eur(t.com)} pour vous</p>
                        </>
                      )}
                    </div>
                    <ChevronDown size={18} className={`shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="border-t border-slate-100 p-4 space-y-3 bg-slate-50/60">
                      {niveau.resume && <p className="text-sm text-slate-600">{niveau.resume}</p>}
                      {l.options.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {l.options.map((o) => {
                            const on = (choix[cle] ?? []).includes(o.code);
                            return (
                              <button key={o.code} onClick={() => bascule(cle, o.code)}
                                className={`px-3 py-1.5 rounded-full text-xs border ${on ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-700 border-slate-200"}`}>
                                {on ? "✓ " : "+ "}{o.libelle}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {gratuite ? (
                        <div className="rounded-xl bg-white border border-slate-200 p-3 text-sm space-y-1">
                          <p className="font-medium text-slate-900">Incluse dans le mandat : 0 € pour le client.</p>
                          <p className="text-red-600 font-medium">Vous ne touchez aucune commission sur cette garantie.</p>
                          <p className="text-slate-500">Si le client ajoute une option, il paie la garantie complète et vous touchez la commission.</p>
                        </div>
                      ) : (
                        <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
                          <dt className="text-slate-500">Prix hors taxe</dt><dd className="text-right">{eur(t.ht)}</dd>
                          <dt className="text-slate-500">Coût Opteven (HTVA)</dt><dd className="text-right">{eur(t.cout)}</dd>
                          <dt className="text-slate-500">Marge CarActif (HT)</dt><dd className="text-right">{eur(t.margeHt)}</dd>
                        </dl>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <details className="text-xs text-gray-500">
        <summary className="cursor-pointer select-none py-1">Règles de calcul</summary>
        <p className="pt-1">
          Tarifs Opteven mai 2026, colonne HTVA (dépôt-vente sans déclaration d'achat). La garantie Classique 3 mois sans option est incluse dans la commission du mandat : offerte, sans commission. Toute garantie supérieure remplace la base et est facturée en entier : tarif HTVA majoré de la marge CarActif ({p.marge_garantie_pct ?? 50} %), puis de la TVA ({p.tva_garantie_pct ?? 20} %) pour le prix client TTC. Le commercial touche {p.part_commercial_garantie_pct ?? 50} % de la marge HT, en brut. Ces taux sont à valider{isGerant ? " et se règlent dans Paramètres" : ""}, ainsi que le traitement de la TVA par le comptable. L'âge est calculé avec l'année de mise en circulation, Opteven retient la date exacte de première immatriculation.
        </p>
      </details>
    </div>
  );
}
