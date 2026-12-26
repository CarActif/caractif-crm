import { useEffect, useId, useMemo, useState } from "react";
import { marques, carburants as tousCarburants } from "@/lib/mandatListes";
import { ANNEE_MIN, anneeMax } from "@/lib/mandatValidation";
import { chargerCatalogue, chargerSaisies, choisir, propositions, retrouve, simplifie, DEBUT } from "@/lib/catalogue";

const AUTRE = "__autre";

/** Menu avec saisie libre : une valeur absente de la liste reste possible et n'est jamais perdue. */
function Liste({ nom, label, requis, erreur, valeur, options, onChange, vide = "Choisir", aide, exemple, bloque, libre = true }) {
  const id = useId();
  const [tape, setTape] = useState(false);
  const connue = retrouve(options, valeur);
  const saisie = tape || (libre && !bloque && options.length === 0);
  const classe = `glass-input ${erreur ? "!border-red-500 ring-1 ring-red-300" : ""}`;
  return (
    <div className="w-full">
      <label className="glass-label" htmlFor={id}>{label}{requis && <span className="text-red-500"> *</span>}</label>
      {saisie
        ? <input id={id} name={nom} className={classe} value={valeur ?? ""} placeholder={exemple} autoFocus={tape} onChange={(e) => onChange(e.target.value)} />
        : (
          <select id={id} name={nom} className={classe} disabled={bloque} value={connue ?? valeur ?? ""}
            onChange={(e) => (e.target.value === AUTRE ? (setTape(true), onChange("")) : onChange(e.target.value))}>
            <option value="">{bloque ? "" : vide}</option>
            {options.map((o) => <option key={o} value={o}>{o}</option>)}
            {valeur && !connue && <option value={valeur}>{valeur}</option>}
            {libre && <option value={AUTRE}>Pas dans la liste, je tape</option>}
          </select>
        )}
      {tape && options.length > 0 && <button type="button" className="mt-1 text-xs underline min-h-[28px]" onClick={() => { setTape(false); onChange(""); }}>Revenir à la liste</button>}
      {erreur ? <p className="mt-1 text-xs text-red-600">{typeof erreur === "string" ? erreur : "Champ obligatoire"}</p> : aide && !tape && <p className="mt-1 text-xs glass-muted">{aide}</p>}
    </div>
  );
}

/**
 * Menus en cascade : marque, modèle, année, carburant, motorisation, boîte, finition.
 * valeur : { marque, modele, annee, carburant, motorisation, boite, finition, puissance_din, puissance_fiscale }
 */
export default function ChoixVehicule({ valeur: v, onChange, erreurs = {}, children }) {
  const idAnnee = useId();
  const [cat, setCat] = useState(null);
  const [saisies, setSaisies] = useState([]);
  const [panne, setPanne] = useState(false);

  useEffect(() => {
    setCat(null); setSaisies([]); setPanne(false);
    if (!v.marque) return undefined;
    let vivant = true;
    chargerCatalogue(v.marque).then((c) => vivant && setCat(c)).catch(() => { if (vivant) { setCat({}); setPanne(true); } });
    chargerSaisies(v.marque).then((s) => vivant && setSaisies(s)).catch(() => {});
    return () => { vivant = false; };
  }, [simplifie(v.marque)]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = useMemo(() => propositions(cat, v, saisies), [cat, v, saisies]);
  const change = (champ) => (x) => onChange(choisir(cat, v, champ, x, saisies));
  const anOk = Number(v.annee) >= ANNEE_MIN && Number(v.annee) <= anneeMax();
  const attente = !v.modele ? "Choisissez d'abord le modèle." : !anOk ? "Indiquez d'abord l'année." : undefined;
  const ancien = anOk && Number(v.annee) < DEBUT;

  return (
    <>
      <Liste nom="marque" label="Marque" requis erreur={erreurs.marque} valeur={v.marque} options={marques} onChange={change("marque")} vide="Choisir la marque" />
      <Liste nom="modele" label="Modèle" requis erreur={erreurs.modele} valeur={v.modele} options={p.modeles} onChange={change("modele")} bloque={!v.marque || cat === null}
        vide="Choisir le modèle" exemple="ex : 208" aide={!v.marque ? "Choisissez d'abord la marque." : panne ? "Les menus n'ont pas pu se charger, tapez le modèle." : undefined} />
      <div className="w-full">
        <label className="glass-label" htmlFor={idAnnee}>Année<span className="text-red-500"> *</span></label>
        <input id={idAnnee} className={`glass-input ${erreurs.annee ? "!border-red-500 ring-1 ring-red-300" : ""}`} type="number" inputMode="numeric" name="annee" min={ANNEE_MIN} max={anneeMax()} value={v.annee ?? ""} placeholder="ex : 2020"
          onChange={(e) => (String(e.target.value).length === 4 ? change("annee")(e.target.value) : onChange({ ...v, annee: e.target.value }))} />
        {erreurs.annee && <p className="mt-1 text-xs text-red-600">{typeof erreurs.annee === "string" ? erreurs.annee : "Champ obligatoire"}</p>}
      </div>
      {children}
      <Liste nom="energie" label="Carburant" valeur={v.carburant} options={p.carburants.length ? [...p.carburants, ...tousCarburants.filter((c) => !p.carburants.includes(c))] : tousCarburants} onChange={change("carburant")} libre={false}
        aide={p.carburants.length > 0 && !v.carburant ? `Existe en : ${p.carburants.join(", ")}.` : undefined} />
      <Liste nom="motorisation" label="Motorisation" valeur={v.motorisation} options={attente ? [] : p.motorisations} onChange={change("motorisation")} bloque={Boolean(attente) && !v.motorisation}
        vide={`Choisir (${p.motorisations.length})`} exemple="ex : 2.0 HDi 160 ch" aide={attente ?? (ancien ? "Avant 2005, tapez la motorisation de la carte grise." : p.moteur ? "Puissance remplie. Vérifiez avec la carte grise." : undefined)} />
      <Liste nom="boite_vitesse" label="Boîte de vitesse" valeur={v.boite} options={["Manuelle", "Automatique"]} onChange={change("boite")} libre={false}
        aide={p.moteur && p.boites.length === 1 && v.boite && !p.boites.includes(v.boite) ? `D'habitude ${p.boites[0].toLowerCase()} avec ce moteur. Vérifiez.` : undefined} />
      <Liste nom="finition" label="Finition" valeur={v.finition} options={attente ? [] : p.finitions} onChange={change("finition")} bloque={Boolean(attente) && !v.finition}
        vide={`Choisir (${p.finitions.length})`} exemple="ex : Sport Chic" aide={attente} />
    </>
  );
}
