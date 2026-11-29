import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useParametres } from "@/hooks/useParametres";
import { calculerOffres } from "@/lib/garanties";
import { ShieldCheck } from "lucide-react";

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

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-7 h-7 shrink-0 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-bold">Garanties panne mécanique</h1>
          <p className="text-sm text-gray-500">Gamme Auto Confiance. Renseignez l'année et le kilométrage : les garanties possibles, leur coût et votre gain s'affichent.</p>
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}

      <div className="rounded-2xl border bg-white p-4 grid gap-3 md:grid-cols-4">
        <label className="text-sm md:col-span-4">Reprendre un véhicule de mes mandats (facultatif)
          <input type="search" className="mt-1 w-full border rounded-lg p-2" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher : plaque (AB-123-CD), marque, modèle complet..." />
          <select className="mt-1 w-full border rounded-lg p-2" value={mandatId} onChange={(e) => choisirMandat(e.target.value)}>
            <option value="">Saisie libre{recherche ? ` (${mandatsFiltres.length} résultat${mandatsFiltres.length > 1 ? "s" : ""})` : ""}</option>
            {mandatsFiltres.map((m) => <option key={m.id} value={m.id}>{m.marque} {m.modele} {m.immatriculation ? `(${m.immatriculation})` : ""} - {m.annee ?? "?"} - {m.kilometrage ?? "?"} km</option>)}
          </select>
        </label>
        <label className="text-sm">Année de mise en circulation
          <input type="number" className="mt-1 w-full border rounded-lg p-2" value={annee} onChange={(e) => setAnnee(e.target.value)} placeholder={String(ANNEE - 5)} />
        </label>
        <label className="text-sm">Kilométrage
          <input type="number" className="mt-1 w-full border rounded-lg p-2" value={km} onChange={(e) => setKm(e.target.value)} placeholder="85000" />
        </label>
        <label className="text-sm md:col-span-2">Type de véhicule
          <select className="mt-1 w-full border rounded-lg p-2" value={coefCode} onChange={(e) => setCoefCode(e.target.value)}>
            {data.coefs.map((c) => <option key={c.code} value={c.code}>{c.code === "standard" ? c.libelle : `Coefficient ${c.coefficient} : ${c.libelle}`}</option>)}
          </select>
        </label>
        {kmOk && Number(km) <= 50000 && (
          <div className="md:col-span-4 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={constr} onChange={(e) => setConstr(e.target.checked)} /> Véhicule encore sous garantie constructeur (Excellence au mois)</label>
            {constr && <label className="flex items-center gap-2">Durée <input type="number" min={1} max={36} className="w-20 border rounded-lg p-1" value={moisC} onChange={(e) => setMoisC(e.target.value)} /> mois (1 à 36)</label>}
          </div>
        )}
      </div>

      {kmOk && eligibles.length === 0 && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm">Aucune garantie de la gamme ne correspond à ce véhicule (plus de 20 ans ou plus de 200 000 km).</p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {offres.map(({ niveau, eligible, offres: lignes }) => (
          <div key={niveau.code} className={`rounded-2xl border p-4 bg-white ${eligible ? "" : "opacity-50"}`}>
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold text-lg">{niveau.nom}</h2>
              <span className="text-xs text-gray-500">Plafond {niveau.plafond_eur.toLocaleString("fr-FR")} € TTC / sinistre</span>
            </div>
            <p className="text-xs text-gray-500 mb-3">{niveau.resume}</p>
            {!eligible ? <p className="text-sm text-gray-500">{kmOk ? "Non éligible pour ce véhicule." : "Renseignez l'année et le kilométrage."}</p> : (
              <div className="space-y-3">
                {lignes.map((l) => {
                  const cle = `${niveau.code}|${l.duree}${l.mensuelle ? "m" : ""}`;
                  const sel = l.options.filter((o) => (choix[cle] ?? []).includes(o.code));
                  const zero = { cout: 0, margeHt: 0, ht: 0, ttc: 0, com: 0 };
                  const t = sel.reduce((acc, o) => ({ cout: acc.cout + o.cout, margeHt: acc.margeHt + o.margeHt, ht: acc.ht + o.prixHt, ttc: acc.ttc + o.prixTtc, com: acc.com + o.commission }),
                    l.incluse ? zero : { cout: l.cout, margeHt: l.margeHt, ht: l.prixHt, ttc: l.prixTtc, com: l.commission });
                  const gratuite = l.incluse && sel.length === 0;
                  return (
                    <div key={cle} className="rounded-xl border p-3 bg-gray-50">
                      <div className="font-medium mb-2">{l.duree} mois</div>
                      {l.options.length > 0 && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mb-2 text-xs">
                          {l.options.map((o) => (
                            <label key={o.code} className="flex items-center gap-1"><input type="checkbox" checked={(choix[cle] ?? []).includes(o.code)} onChange={() => bascule(cle, o.code)} />{o.libelle}</label>
                          ))}
                        </div>
                      )}
                      {gratuite ? (
                        <p className="text-sm text-emerald-700 font-medium">Incluse dans le mandat : 0 € pour le client, aucune commission.</p>
                      ) : (
                        <dl className="grid grid-cols-2 gap-y-1 text-sm">
                          <dt className="text-gray-500">Prix à proposer au client (TTC)</dt><dd className="text-right font-semibold">{eur(t.ttc)}</dd>
                          <dt className="text-gray-500">Prix hors taxe</dt><dd className="text-right">{eur(t.ht)}</dd>
                          <dt className="text-gray-500">Coût Opteven pour CarActif (HTVA)</dt><dd className="text-right">{eur(t.cout)}</dd>
                          <dt className="text-gray-500">Marge CarActif (HT)</dt><dd className="text-right">{eur(t.margeHt)}</dd>
                          <dt className="text-emerald-700 font-medium">Ma commission (brute)</dt><dd className="text-right text-emerald-700 font-semibold">{eur(t.com)}</dd>
                        </dl>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-500">
        Tarifs Opteven mai 2026, colonne HTVA (dépôt-vente sans déclaration d'achat). La garantie Classique 3 mois sans option est incluse dans la commission du mandat : offerte, sans commission. Toute garantie supérieure remplace la base et est facturée en entier : tarif HTVA majoré de la marge CarActif ({p.marge_garantie_pct ?? 50} %), puis de la TVA ({p.tva_garantie_pct ?? 20} %) pour le prix client TTC. Le commercial touche {p.part_commercial_garantie_pct ?? 50} % de la marge HT, en brut. Ces taux sont à valider{isGerant ? " et se règlent dans Paramètres" : ""}, ainsi que le traitement de la TVA par le comptable. L'âge est calculé avec l'année de mise en circulation, Opteven retient la date exacte de première immatriculation.
      </p>
    </div>
  );
}
