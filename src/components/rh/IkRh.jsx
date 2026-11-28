import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { STATUTS_IK, calculerIk, fetchBaremes, fmtMois, euro, uploadRh, ouvrirRh } from "@/lib/rh";
import { genererNoteIK } from "@/utils/rhPdf";

/** Indemnités kilométriques. mode "rh" : validation ; mode "self" : saisie par le salarié. */
export default function IkRh({ agent, dossier, mode = "rh" }) {
  const [lignes, setLignes] = useState([]);
  const [baremes, setBaremes] = useState([]);
  const [f, setF] = useState({ mois: new Date().toISOString().slice(0, 7), km: "", detail: "" });
  const [fichier, setFichier] = useState(null);
  const [msg, setMsg] = useState(null);

  const charger = async () => {
    const { data } = await supabase.from("rh_ik").select("*").eq("agent_id", agent.id).order("mois", { ascending: false });
    setLignes(data ?? []);
  };
  useEffect(() => { charger(); fetchBaremes().then(setBaremes); }, [agent.id]); // eslint-disable-line

  const calc = (mois, km, annee, ignoreId) => {
    const kmAvant = lignes.filter((l) => l.id !== ignoreId && new Date(l.mois).getFullYear() === annee && l.mois < mois).reduce((s, l) => s + Number(l.km), 0);
    return calculerIk({ baremes, annee, cv: dossier?.vehicule_cv_fiscaux, electrique: !!dossier?.vehicule_electrique, kmAvant, kmMois: Number(km) });
  };

  const ajouter = async (e, statut) => {
    e.preventDefault();
    if (!f.mois || !f.km) { setMsg("Indique le mois et les kilomètres."); return; }
    if (!dossier?.vehicule_cv_fiscaux) { setMsg("La puissance fiscale du véhicule n'est pas renseignée dans le dossier."); return; }
    const mois = f.mois + "-01";
    const montant = calc(mois, f.km, Number(f.mois.slice(0, 4)));
    if (montant == null) { setMsg("Aucun barème pour cette année (voir Paramètres RH)."); return; }
    try {
      const justificatif_path = fichier ? await uploadRh(agent.id, "ik", fichier) : null;
      const { error } = await supabase.from("rh_ik").insert({
        agent_id: agent.id, mois, km: Number(f.km), cv_fiscaux: dossier.vehicule_cv_fiscaux, electrique: !!dossier.vehicule_electrique,
        montant, detail: f.detail || null, justificatif_path, statut,
      });
      if (error) throw error;
      setMsg(statut === "soumis" ? "Note envoyée au service RH." : "Brouillon enregistré."); setF({ mois: new Date().toISOString().slice(0, 7), km: "", detail: "" }); setFichier(null); charger();
    } catch (err) { setMsg(err.code === "23505" ? "Une note existe déjà pour ce mois." : "Échec : " + err.message); }
  };
  const statut = async (l, s) => {
    let commentaire_rh = l.commentaire_rh;
    if (s === "refuse") { commentaire_rh = window.prompt("Motif du refus :") ?? ""; }
    await supabase.from("rh_ik").update({ statut: s, commentaire_rh }).eq("id", l.id); charger();
  };
  const soumettre = async (l) => { await supabase.from("rh_ik").update({ statut: "soumis" }).eq("id", l.id); charger(); };
  const supprimer = async (l) => { if (window.confirm("Supprimer ce brouillon ?")) { await supabase.from("rh_ik").delete().eq("id", l.id); charger(); } };

  return (
    <div className="space-y-4">
      <p className="text-xs glass-muted">Le montant suit le barème kilométrique de l'année (puissance fiscale du véhicule, total annuel de km). Barème modifiable par le gérant dans la base si besoin.</p>
      <form className="glass-card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => ajouter(e, mode === "self" ? "soumis" : "valide")}>
        <label className="text-sm"><span className="glass-label">Mois</span><input type="month" className="glass-input" value={f.mois} onChange={(e) => setF({ ...f, mois: e.target.value })} /></label>
        <label className="text-sm"><span className="glass-label">Kilomètres professionnels</span><input type="number" step="0.1" className="glass-input" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} /></label>
        <label className="text-sm lg:col-span-2"><span className="glass-label">Détail des trajets</span><input className="glass-input" value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} placeholder="Ex : 12/11 Dunkerque - Calais RDV mandat, 48 km" /></label>
        <label className="text-sm"><span className="glass-label">Justificatif (facultatif)</span><input type="file" className="glass-input" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label>
        <div className="lg:col-span-3 flex items-end gap-3 flex-wrap">
          <button className="glass-btn-primary px-4 py-2 text-sm">{mode === "self" ? "Envoyer au service RH" : "Ajouter (validée)"}</button>
          {mode === "self" && <button type="button" className="glass-btn-secondary px-4 py-2 text-sm" onClick={(e) => ajouter(e, "brouillon")}>Garder en brouillon</button>}
          {msg && <span className="text-sm">{msg}</span>}
        </div>
      </form>
      <div className="glass-card p-4 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Mois</th><th>Km</th><th>Indemnité</th><th>Statut</th><th>Détail</th><th /></tr></thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id} className="glass-table-row">
                <td className="capitalize">{fmtMois(l.mois)}</td><td>{l.km}</td><td className="font-medium">{euro(l.montant)}</td>
                <td>{STATUTS_IK[l.statut]}{l.commentaire_rh ? ` (${l.commentaire_rh})` : ""}</td><td className="max-w-xs truncate" title={l.detail ?? ""}>{l.detail}</td>
                <td className="whitespace-nowrap space-x-3 text-xs">
                  {l.justificatif_path && <button className="text-blue-600 hover:underline" onClick={() => ouvrirRh(l.justificatif_path)}>Justificatif</button>}
                  <button className="text-blue-600 hover:underline" onClick={() => genererNoteIK({ agent, dossier, ik: l })}>PDF</button>
                  {mode === "rh" && l.statut === "soumis" && <><button className="text-slate-800 hover:underline" onClick={() => statut(l, "valide")}>Valider</button><button className="text-red-600 hover:underline" onClick={() => statut(l, "refuse")}>Refuser</button></>}
                  {mode === "rh" && l.statut === "valide" && <button className="text-slate-800 hover:underline" onClick={() => statut(l, "paye")}>Marquer payée</button>}
                  {mode === "self" && l.statut === "brouillon" && <><button className="text-slate-800 hover:underline" onClick={() => soumettre(l)}>Envoyer</button><button className="text-red-600 hover:underline" onClick={() => supprimer(l)}>Supprimer</button></>}
                </td>
              </tr>
            ))}
            {lignes.length === 0 && <tr><td colSpan={6} className="text-center glass-muted py-3">Aucune note de frais.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
