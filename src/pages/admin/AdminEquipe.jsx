import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabaseClient";
import FicheProfil from "@/components/FicheProfil";

const ROLES = { commercial: "Commercial", chef_secteur: "Chef de secteur", gerant: "Gérant", admin_rh: "Admin et RH" };
const CONTRATS = { VDI: "VDI", CDI_essai: "CDI période d'essai", CDI_confirme: "CDI confirmé" };

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "medium" }) : "";
}

/** Annuaire de l'équipe, en lecture seule (les rôles et contrats se modifient dans l'espace gérant). */
export default function AdminEquipe() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [actifsSeulement, setActifsSeulement] = useState(true);
  const [fiche, setFiche] = useState(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("agents")
        .select("id, prenom, nom, email, telephone, role, statut_contrat, actif, departements, secteur, created_at, simulation, photo_url")
        .order("nom");
      setAgents((data ?? []).filter((a) => !a.simulation));
      setLoading(false);
    })();
  }, []);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return agents.filter((a) => {
      if (actifsSeulement && a.actif === false) return false;
      if (!q) return true;
      return `${a.prenom} ${a.nom} ${a.email ?? ""}`.toLowerCase().includes(q);
    });
  }, [agents, recherche, actifsSeulement]);

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Équipe</h1>
      <p className="text-sm glass-muted -mt-2">Clique sur une personne pour ouvrir sa fiche de contact.</p>
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <input className="glass-input sm:w-72" placeholder="Rechercher un nom ou un email" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={actifsSeulement} onChange={(e) => setActifsSeulement(e.target.checked)} />
          Actifs uniquement
        </label>
      </div>
      <div className="md:hidden space-y-2">
        {liste.map((a) => (
          <button key={a.id} type="button" onClick={() => setFiche(a)} className="glass-card annuaire-carte">
            {a.photo_url
              ? <img src={a.photo_url} alt="" className="h-11 w-11 rounded-full object-cover shrink-0" />
              : <span className="avatar-theme h-11 w-11 shrink-0 rounded-full grid place-items-center text-white text-sm font-semibold bg-gradient-to-br from-blue-500 to-indigo-600">{(a.prenom || "?")[0]}{(a.nom || "")[0]}</span>}
            <span className="min-w-0 flex-1">
              <span className="block font-medium truncate">{a.prenom} {a.nom}</span>
              <span className="block text-xs glass-muted truncate">{ROLES[a.role] ?? a.role}{a.actif === false ? " · archivé" : ""}</span>
            </span>
          </button>
        ))}
        {!loading && liste.length === 0 && <p className="text-center glass-muted py-4">Aucun résultat.</p>}
      </div>
      <div className="overflow-x-auto hidden md:block">
        <table className="glass-table glass-card overflow-hidden">
          <thead>
            <tr><th>Nom</th><th>Rôle</th><th>Contrat</th><th>Téléphone</th><th>Email</th><th>Départements</th><th>Arrivée</th><th>Statut</th></tr>
          </thead>
          <tbody>
            {liste.map((a) => (
              <tr key={a.id} className="glass-table-row annuaire-ligne" onClick={() => setFiche(a)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setFiche(a); }}>
                <td className="whitespace-nowrap font-medium">{a.prenom} {a.nom}</td>
                <td>{ROLES[a.role] ?? a.role}</td>
                <td>{CONTRATS[a.statut_contrat] ?? <span className="glass-muted">Non renseigné</span>}</td>
                <td className="whitespace-nowrap">{a.telephone || <span className="glass-muted">-</span>}</td>
                <td>{a.email}</td>
                <td>{(a.departements ?? []).join(", ") || <span className="glass-muted">-</span>}</td>
                <td className="whitespace-nowrap">{formatDate(a.created_at)}</td>
                <td>{a.actif === false ? "Inactif" : "Actif"}</td>
              </tr>
            ))}
            {!loading && liste.length === 0 && <tr><td colSpan={8} className="text-center glass-muted py-4">Aucun résultat.</td></tr>}
          </tbody>
        </table>
      </div>
      <FicheProfil agent={fiche} onClose={() => setFiche(null)} />
    </div>
  );
}
