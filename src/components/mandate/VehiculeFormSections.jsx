import { useState } from "react";
import { Link } from "react-router-dom";
import EntretienHistoriqueSection from "./EntretienHistoriqueSection";
import GarantieSelect from "./GarantieSelect";
import GarantiePropositions from "./GarantiePropositions";
import { marques, carburants, couleurs, couleursInt, critairOptions, departements, EQUIPEMENTS } from "../../lib/mandatListes";
import { normaliserPlaque, normaliserVin, chiffres, milliers, ANNEE_MIN, anneeMax } from "../../lib/mandatValidation";
import { useDoublonMandat } from "../../hooks/useDoublonMandat";

export const SECTIONS = [
  { id: "sec-identification", label: "Identification" },
  { id: "sec-tarif", label: "Prix et dates" },
  { id: "sec-caracteristiques", label: "Caractéristiques" },
  { id: "sec-etat", label: "État" },
  { id: "sec-entretien", label: "Entretien" },
  { id: "sec-garantie", label: "Garantie" },
  { id: "sec-photos", label: "Photos" },
  { id: "sec-equipements", label: "Équipements" },
];

/** Barre de navigation entre sections, collée en haut de l'écran. */
export function NavSections({ sections = SECTIONS }) {
  const aller = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <nav className="sticky top-[var(--topbar-h,0px)] z-20 -mx-1 mb-4 flex gap-2 overflow-x-auto rounded-xl bg-white/80 p-2 backdrop-blur border border-white/60 shadow-sm">
      {sections.map((s) => (
        <button key={s.id} type="button" onClick={() => aller(s.id)} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
          {s.label}
        </button>
      ))}
    </nav>
  );
}

/** Barre d'enregistrement collée en bas : progression et bouton. */
export function BarreEnregistrement({ pourcentage, recommandes = [], label, enCours }) {
  return (
    <div className="sticky bottom-0 z-20 mt-6 -mx-1 flex flex-wrap items-center gap-4 rounded-xl border border-white/60 bg-white/90 p-3 backdrop-blur shadow-lg">
      <div className="min-w-[180px] flex-1">
        <div className="mb-1 flex justify-between text-xs text-slate-600"><span>Fiche complète à</span><strong>{pourcentage} %</strong></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${pourcentage}%` }} /></div>
        {recommandes.length > 0 && <p className="mt-1 text-xs text-slate-500">À compléter si possible : {recommandes.join(", ")}.</p>}
      </div>
      <button type="submit" disabled={enCours} className="btn btn-primary px-6 disabled:opacity-60">{enCours ? "Enregistrement…" : label}</button>
    </div>
  );
}

function Carte({ id, titre, aide, children }) {
  return (
    <section id={id} className="glass-card mb-6 scroll-mt-20 p-6">
      <h3 className="text-lg font-semibold text-slate-800">{titre}</h3>
      {aide && <p className="mb-4 mt-1 text-xs glass-muted">{aide}</p>}
      {!aide && <div className="mb-4" />}
      {children}
    </section>
  );
}
export { Carte };

function Champ({ label, requis, erreur, aide, className = "", children }) {
  return (
    <div className={`w-full ${className}`}>
      <label className="glass-label">{label}{requis && <span className="text-red-500"> *</span>}</label>
      {children}
      {aide && !erreur && <p className="mt-1 text-xs text-slate-500">{aide}</p>}
      {erreur && <p className="mt-1 text-xs text-red-600">{typeof erreur === "string" ? erreur : "Champ obligatoire"}</p>}
    </div>
  );
}
const cls = (erreur) => `glass-input ${erreur ? "!border-red-500 ring-1 ring-red-300" : ""}`;

const couleurPneu = (val) => {
  const v = parseInt(val, 10);
  if (Number.isNaN(v)) return "";
  if (v >= 70) return "border-red-500 text-red-600";
  if (v >= 40) return "border-orange-400 text-orange-500";
  return "border-green-500 text-green-600";
};

export default function VehiculeFormSections({ form, setForm, onChange, erreurs = {}, mandatId, children }) {
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));
  const doublon = useDoublonMandat(form.immatriculation, form.vin, mandatId);
  const [usureGlobale, setUsureGlobale] = useState("");
  const equipements = form.equipements ?? [];
  const basculerEquipement = (o) => set("equipements", equipements.includes(o) ? equipements.filter((x) => x !== o) : [...equipements, o]);

  const appliquerUsure = () => {
    if (usureGlobale === "") return;
    const v = String(Math.min(100, Math.max(0, Number(usureGlobale))));
    setForm((f) => ({ ...f, pneu_av_g: v, pneu_av_d: v, pneu_ar_g: v, pneu_ar_d: v, pneu_av_g_int: v, pneu_av_d_int: v, pneu_ar_g_int: v, pneu_ar_d_int: v }));
  };

  return (
    <>
      <Carte id="sec-identification" titre="Identification du véhicule" aide="Seuls la marque, le modèle, l'année, le kilométrage et le prix net vendeur sont obligatoires.">
        {doublon && (
          <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            Un mandat existe déjà avec cette immatriculation ou ce VIN : {doublon.marque} {doublon.modele} {doublon.immatriculation ? `(${doublon.immatriculation})` : ""}, statut « {doublon.statut || "?"} ».{" "}
            <Link to={`/detail/${doublon.id}`} className="font-semibold underline">Ouvrir ce mandat</Link>
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Champ label="Immatriculation" aide="Format AB-123-CD, mis en forme automatiquement.">
            <input className="glass-input" name="immatriculation" value={form.immatriculation ?? ""} placeholder="AB-123-CD"
              onChange={(e) => set("immatriculation", e.target.value.toUpperCase())} onBlur={(e) => set("immatriculation", normaliserPlaque(e.target.value))} />
          </Champ>
          <Champ label="VIN" aide={`${(form.vin ?? "").length}/17 caractères`}>
            <input className="glass-input" name="vin" value={form.vin ?? ""} placeholder="17 caractères" onChange={(e) => set("vin", normaliserVin(e.target.value))} />
          </Champ>
          <Champ label="Marque" requis erreur={erreurs.marque}>
            <select className={cls(erreurs.marque)} name="marque" value={form.marque ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner une marque --</option>
              {marques.map((m) => <option key={m} value={m}>{m}</option>)}
              {form.marque && !marques.includes(form.marque) && <option value={form.marque}>{form.marque}</option>}
            </select>
          </Champ>
          <Champ label="Modèle" requis erreur={erreurs.modele}>
            <input className={cls(erreurs.modele)} name="modele" value={form.modele ?? ""} onChange={onChange} placeholder="ex : 208" />
          </Champ>
          <Champ label="Version" aide="Recommandé">
            <input className="glass-input" name="version" value={form.version ?? ""} onChange={onChange} placeholder="ex : 1.2 PureTech" />
          </Champ>
          <Champ label="Finition" aide="Recommandé">
            <input className="glass-input" name="finition" value={form.finition ?? ""} onChange={onChange} placeholder="ex : Allure" />
          </Champ>
          <Champ label="Année de mise en circulation" requis erreur={erreurs.annee}>
            <input className={cls(erreurs.annee)} type="number" name="annee" min={ANNEE_MIN} max={anneeMax()} value={form.annee ?? ""} onChange={onChange} placeholder="ex : 2020" />
          </Champ>
          <Champ label="Kilométrage" requis erreur={erreurs.kilometrage}>
            <div className="relative">
              <input className={cls(erreurs.kilometrage)} inputMode="numeric" name="kilometrage" value={milliers(form.kilometrage)} onChange={(e) => set("kilometrage", chiffres(e.target.value))} placeholder="ex : 120 000" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">km</span>
            </div>
          </Champ>
        </div>
      </Carte>

      {children /* tarification, dates, etc. insérés par la page */}

      <Carte id="sec-caracteristiques" titre="Caractéristiques">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Champ label="Boîte de vitesse" aide="Recommandé">
            <select className="glass-input" name="boite_vitesse" value={form.boite_vitesse ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="Manuelle">Manuelle</option><option value="Automatique">Automatique</option>
            </select>
          </Champ>
          <Champ label="Carburant" aide="Recommandé">
            <select className="glass-input" name="energie" value={form.energie ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option>
              {carburants.map((c) => <option key={c} value={c}>{c}</option>)}
              {form.energie && !carburants.includes(form.energie) && <option value={form.energie}>{form.energie}</option>}
            </select>
          </Champ>
          <Champ label="Motorisation"><input className="glass-input" name="motorisation" value={form.motorisation ?? ""} onChange={onChange} placeholder="ex : 1.5 TDCi" /></Champ>
          <Champ label="Puissance fiscale (CV)">
            <input className="glass-input" inputMode="numeric" name="puissance_fiscale" value={form.puissance_fiscale ?? ""} onChange={(e) => set("puissance_fiscale", chiffres(e.target.value))} placeholder="ex : 6" />
          </Champ>
          <Champ label="Puissance DIN (ch)">
            <input className="glass-input" inputMode="numeric" name="puissance_din" value={form.puissance_din ?? ""} onChange={(e) => set("puissance_din", chiffres(e.target.value))} placeholder="ex : 110" />
          </Champ>
          <Champ label="Nombre de portes">
            <select className="glass-input" name="nb_portes" value={form.nb_portes ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option>{[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Champ>
          <Champ label="Nombre de places">
            <select className="glass-input" name="nb_places" value={form.nb_places ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Champ>
          <Champ label="Couleur extérieure" aide="Choisissez dans la liste ou écrivez la vôtre.">
            <input className="glass-input" list="liste-couleurs" name="couleur" value={form.couleur ?? ""} onChange={onChange} placeholder="ex : Gris" />
            <datalist id="liste-couleurs">{couleurs.map((c) => <option key={c} value={c} />)}</datalist>
          </Champ>
          <Champ label="Couleur intérieure" aide="Choisissez dans la liste ou écrivez la vôtre.">
            <input className="glass-input" list="liste-couleurs-int" name="couleur_interieure" value={form.couleur_interieure ?? ""} onChange={onChange} placeholder="ex : Noir" />
            <datalist id="liste-couleurs-int">{couleursInt.map((c) => <option key={c} value={c} />)}</datalist>
          </Champ>
          <Champ label="Vignette Crit’Air">
            <select className="glass-input" name="critair" value={form.critair ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option>{critairOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Champ>
          <Champ label="Département" aide="Recommandé">
            <select className="glass-input" name="departement" value={form.departement ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option>{departements.map((d) => <option key={d.num} value={d.num}>{d.num} - {d.nom}</option>)}
            </select>
          </Champ>
        </div>
      </Carte>

      <Carte id="sec-etat" titre="État du véhicule" aide="Tout est facultatif. Remplissez ce que vous avez constaté.">
        <h4 className="mb-2 font-medium text-slate-700">Usure des pneus (%)</h4>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600">Même usure partout :</span>
          <input type="number" min={0} max={100} className="glass-input !w-24" value={usureGlobale} onChange={(e) => setUsureGlobale(e.target.value)} placeholder="ex : 30" />
          <button type="button" onClick={appliquerUsure} className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Appliquer aux 8 mesures</button>
        </div>
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {[["pneu_av_g", "Avant gauche"], ["pneu_av_d", "Avant droit"], ["pneu_ar_g", "Arrière gauche"], ["pneu_ar_d", "Arrière droit"]].map(([pos, label]) => (
            <div key={pos} className="rounded-xl border border-white/40 bg-white/30 p-3">
              <p className="mb-2 text-sm font-medium text-slate-800">{label}</p>
              <div className="grid grid-cols-2 gap-3">
                {[[pos, "Extérieur"], [`${pos}_int`, "Intérieur"]].map(([n, l]) => (
                  <div key={n}>
                    <label className="mb-1 block text-xs glass-muted">{l}</label>
                    <input type="number" min={0} max={100} name={n} value={form[n] ?? ""} onChange={onChange} className={`input ${couleurPneu(form[n])}`} placeholder="ex : 50" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Champ label="Plaquettes avant">
            <select className="glass-input" name="plaquettes_av" value={form.plaquettes_av ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="bon">Bon</option><option value="moyen">Moyen</option><option value="à changer">À changer</option>
            </select>
          </Champ>
          <Champ label="Plaquettes arrière">
            <select className="glass-input" name="plaquettes_ar" value={form.plaquettes_ar ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="bon">Bon</option><option value="moyen">Moyen</option><option value="à changer">À changer</option>
            </select>
          </Champ>
          <Champ label="Type de distribution">
            <select className="glass-input" name="type_distribution" value={form.type_distribution ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="chaine">Chaîne</option><option value="courroie">Courroie</option>
            </select>
          </Champ>
          <Champ label="Année de la dernière distribution">
            <input className="glass-input" inputMode="numeric" name="annee_distribution" value={form.annee_distribution ?? ""} onChange={(e) => set("annee_distribution", chiffres(e.target.value).slice(0, 4))} placeholder="ex : 2020" />
          </Champ>
          <Champ label="État de l’huile">
            <select className="glass-input" name="huile_moteur" value={form.huile_moteur ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="propre">Propre</option><option value="usée">Usée</option>
            </select>
          </Champ>
          <Champ label="Fuite d’huile">
            <select className="glass-input" name="fuite_huile" value={form.fuite_huile ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="aucune">Aucune</option><option value="légère">Légère</option><option value="importante">Importante</option>
            </select>
          </Champ>
          <Champ label="État de l’embrayage">
            <select className="glass-input" name="embrayage" value={form.embrayage ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="très bon">Très bon</option><option value="bon">Bon</option><option value="correct">Correct</option><option value="usé">Usé</option>
            </select>
          </Champ>
          <Champ label="Vibrations observées">
            <select className="glass-input" name="vibrations" value={form.vibrations ?? ""} onChange={onChange}>
              <option value="">-- Sélectionner --</option><option value="aucune">Aucune</option><option value="légère">Légère</option><option value="importante">Importante</option>
            </select>
          </Champ>
          <Champ label="État carrosserie"><input className="glass-input" name="carrosserie" value={form.carrosserie ?? ""} onChange={onChange} placeholder="ex : Quelques rayures" /></Champ>
          <Champ label="État intérieur"><input className="glass-input" name="interieur" value={form.interieur ?? ""} onChange={onChange} placeholder="ex : Bon état général" /></Champ>
          <Champ label="Commentaires de l'essai routier" className="md:col-span-2">
            <textarea className="glass-input" rows={3} name="commentaire_test" value={form.commentaire_test ?? ""} onChange={onChange} placeholder="Notes ou impressions pendant l’essai routier" />
          </Champ>
        </div>
      </Carte>

      <div id="sec-entretien" className="scroll-mt-20">
        <EntretienHistoriqueSection entries={form.entretien || []} onChange={(entretien) => set("entretien", entretien)} />
      </div>

      <Carte id="sec-garantie" titre="Garantie" aide="La garantie Classique 3 mois est incluse dans la commission. Voici ce que vous pouvez proposer en plus.">
        <GarantieSelect value={form.garantie || ""} onChange={(g) => set("garantie", g)} />
        <GarantiePropositions annee={form.annee} km={form.kilometrage} />
      </Carte>

    </>
  );
}

export function EquipementsSection({ form, setForm }) {
  const equipements = form.equipements ?? [];
  const bascule = (o) => setForm((f) => ({ ...f, equipements: (f.equipements ?? []).includes(o) ? f.equipements.filter((x) => x !== o) : [...(f.equipements ?? []), o] }));
  return (
    <Carte id="sec-equipements" titre={`Équipements et options (${equipements.length})`}>
      {equipements.length > 0 && <button type="button" onClick={() => setForm((f) => ({ ...f, equipements: [] }))} className="mb-3 text-xs text-slate-500 underline">Tout décocher</button>}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {Object.entries(EQUIPEMENTS).map(([cat, liste]) => (
          <div key={cat}>
            <h4 className="mb-2 text-sm font-semibold text-slate-700">{cat}</h4>
            <div className="space-y-1.5">
              {liste.map((o) => (
                <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={equipements.includes(o)} onChange={() => bascule(o)} /><span>{o}</span></label>
              ))}
            </div>
          </div>
        ))}
        {equipements.filter((o) => !Object.values(EQUIPEMENTS).flat().includes(o)).length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-semibold text-slate-700">Autres (déjà enregistrés)</h4>
            {equipements.filter((o) => !Object.values(EQUIPEMENTS).flat().includes(o)).map((o) => (
              <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" checked onChange={() => bascule(o)} /><span>{o}</span></label>
            ))}
          </div>
        )}
      </div>
    </Carte>
  );
}
