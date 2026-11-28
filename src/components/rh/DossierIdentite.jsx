import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { NATIONALITES, TYPES_CONTRAT, TEMPS_TRAVAIL, SITUATIONS, MOTIFS_SORTIE, MOTIFS_DISPENSE, INTITULES, POSTES_PAR_ROLE, contratDepuisStatut } from "@/lib/rh";

const L = (arr) => arr.map((x) => [x, x]);

const GROUPES = [
  { titre: "Identité", champs: [["date_naissance", "Date de naissance", "date"], ["lieu_naissance", "Lieu de naissance"], ["nationalite", "Nationalité", "select", L(NATIONALITES)], ["situation_familiale", "Situation familiale (facultatif, seulement si utile : mutuelle, ayants droit)", "select", L(SITUATIONS)], ["nb_enfants", "Nombre d'enfants", "number"]] },
  { titre: "Coordonnées", champs: [["adresse", "Adresse"], ["code_postal", "Code postal"], ["ville", "Ville"], ["telephone_perso", "Téléphone personnel"], ["email_perso", "Email personnel"]] },
  { titre: "Paie et banque", champs: [["numero_secu", "N° de sécurité sociale"], ["iban", "IBAN"], ["bic", "BIC"], ["titres_restaurant", "Titres-restaurant", "checkbox"]] },
  { titre: "Contrat", champs: [["intitule_poste", "Intitulé du poste", "select", L(INTITULES)], ["type_contrat", "Type de contrat", "select", L(TYPES_CONTRAT)], ["temps_travail", "Temps de travail", "select", L(TEMPS_TRAVAIL)], ["date_entree", "Date d'entrée", "date"], ["date_fin_periode_essai", "Fin de période d'essai", "date"], ["date_sortie", "Date de sortie", "date"], ["motif_sortie", "Motif de sortie", "select", L(MOTIFS_SORTIE)]] },
  { titre: "Formalités d'embauche", champs: [["dpae_date", "Date de la DPAE", "date"], ["dpae_reference", "Référence DPAE"], ["registre_inscrit", "Inscrit au registre unique du personnel", "checkbox"], ["mutuelle_statut", "Mutuelle", "select", [["affilie", "Affilié"], ["dispense", "Dispense écrite"], ["en_attente", "En attente"]]], ["mutuelle_dispense_motif", "Motif de dispense", "select", L(MOTIFS_DISPENSE)], ["vip_date", "Dernière visite médicale (VIP)", "date"], ["vip_prochaine", "Prochaine visite à prévoir", "date"]] },
  { titre: "Véhicule personnel utilisé pour le travail", champs: [["vehicule_immatriculation", "Immatriculation"], ["vehicule_cv_fiscaux", "Puissance fiscale (CV)", "select", [[3, "3 CV et moins"], [4, "4 CV"], [5, "5 CV"], [6, "6 CV"], [7, "7 CV et plus"]]], ["vehicule_electrique", "Véhicule électrique", "checkbox"], ["assurance_usage_pro", "Assurance couvrant l'usage professionnel", "checkbox"]] },
  { titre: "Notes internes RH", champs: [["notes_rh", "Notes (non visibles du salarié)", "textarea"]] },
];

/** Fiche administrative. lecture = true pour "Mon dossier" (salarié). */
export default function DossierIdentite({ agentId, lecture = false, onChange }) {
  const [d, setD] = useState({});
  const [existe, setExiste] = useState(false);
  const [msg, setMsg] = useState(null);
  const [prerempli, setPrerempli] = useState([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("rh_dossiers").select("*").eq("agent_id", agentId).maybeSingle();
      const base = data ?? {};
      if (!lecture) {
        // Valeurs évidentes déduites du CRM (rôle et statut du contrat), modifiables
        const { data: ag } = await supabase.from("agents").select("role, statut_contrat").eq("id", agentId).maybeSingle();
        const auto = {};
        if (!base.type_contrat && contratDepuisStatut(ag?.statut_contrat)) auto.type_contrat = contratDepuisStatut(ag.statut_contrat);
        if (!base.intitule_poste && POSTES_PAR_ROLE[ag?.role]) auto.intitule_poste = POSTES_PAR_ROLE[ag.role];
        if (!base.temps_travail && (auto.type_contrat || base.type_contrat) !== "VDI") auto.temps_travail = "Temps plein";
        if (Object.keys(auto).length) setPrerempli(Object.keys(auto));
        setD({ ...base, ...auto });
      } else setD(base);
      setExiste(!!data);
    })();
  }, [agentId, lecture]);

  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const sauver = async () => {
    const payload = { ...d, agent_id: agentId, updated_at: new Date().toISOString() };
    Object.keys(payload).forEach((k) => { if (payload[k] === "") payload[k] = null; });
    if (payload.vehicule_cv_fiscaux != null) payload.vehicule_cv_fiscaux = Number(payload.vehicule_cv_fiscaux);
    const { error } = await supabase.from("rh_dossiers").upsert(payload, { onConflict: "agent_id" });
    setMsg(error ? "Échec : " + error.message : "Dossier enregistré.");
    if (!error) { setExiste(true); onChange?.(payload); }
  };

  const champ = ([k, label, type = "text", opts]) => {
    const v = d[k] ?? (type === "checkbox" ? false : "");
    if (lecture) return <p key={k} className="text-sm"><span className="glass-muted">{label} : </span>{type === "checkbox" ? (v ? "Oui" : "Non") : type === "select" ? (opts.find((o) => String(o[0]) === String(v))?.[1] ?? "") : v}</p>;
    return (
      <label key={k} className={`text-sm ${type === "textarea" ? "sm:col-span-2 lg:col-span-3" : ""}`}>
        <span className="glass-label">{label}</span>
        {type === "checkbox" ? <input type="checkbox" checked={!!v} onChange={(e) => set(k, e.target.checked)} />
          : type === "select" ? <select className="glass-input" value={v} onChange={(e) => set(k, e.target.value)}><option value="">-</option>{opts.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
          : type === "textarea" ? <textarea className="glass-input" rows={3} value={v} onChange={(e) => set(k, e.target.value)} />
          : <input className="glass-input" type={type} value={v} onChange={(e) => set(k, e.target.value)} />}
      </label>
    );
  };

  return (
    <div className="space-y-4">
      {prerempli.length > 0 && <p className="text-sm glass-muted">Prérempli d'après le rôle et le statut du CRM (type de contrat, poste, temps de travail) : à vérifier puis enregistrer.</p>}
      {lecture && !existe && <p className="glass-muted text-sm">Ton dossier administratif n'est pas encore renseigné par le service RH.</p>}
      {GROUPES.filter((g) => !(lecture && g.titre.startsWith("Notes"))).map((g) => (
        <div key={g.titre} className="glass-card p-4 space-y-3">
          <h2 className="font-semibold text-slate-800">{g.titre}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.champs.map(champ)}</div>
        </div>
      ))}
      {!lecture && (
        <div className="flex items-center gap-3">
          <button className="glass-btn-primary px-5 py-2.5 text-sm" onClick={sauver}>Enregistrer le dossier</button>
          {msg && <span className="text-sm">{msg}</span>}
        </div>
      )}
    </div>
  );
}
