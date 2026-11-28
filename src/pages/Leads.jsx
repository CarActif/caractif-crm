import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import {
  fetchNouvellesDemandes,
  fetchMesLeads,
  takeLead,
  updateLeadStatut,
  updateLeadNotes,
} from "@/lib/leads";

const STATUTS_MES_LEADS = [
  { value: "attribuee", label: "Attribuée" },
  { value: "traitee", label: "Traitée" },
  { value: "abandonnee", label: "Abandonnée" },
];

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function LocalisationCell({ lead }) {
  return <>{lead.code_postal || lead.departement || "—"}</>;
}

function NouvellesDemandesTab({ agentId, onTaken }) {
  const [demandes, setDemandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departementFiltre, setDepartementFiltre] = useState("");
  const [takingId, setTakingId] = useState(null);

  const load = async () => {
    setLoading(true);
    setDemandes(await fetchNouvellesDemandes());
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return demandes.filter((d) => {
      if (departementFiltre && d.departement !== departementFiltre && d.code_postal?.slice(0, 2) !== departementFiltre) {
        return false;
      }
      if (!search.trim()) return true;
      const haystack = `${d.nom} ${d.prenom} ${d.email} ${d.telephone}`.toLowerCase();
      return haystack.includes(search.trim().toLowerCase());
    });
  }, [demandes, search, departementFiltre]);

  const departements = useMemo(() => {
    const set = new Set(demandes.map((d) => d.departement || d.code_postal?.slice(0, 2)).filter(Boolean));
    return Array.from(set).sort();
  }, [demandes]);

  const handleTake = async (lead) => {
    setTakingId(lead.id);
    try {
      const result = await takeLead(lead.id, agentId);
      if (result.taken) {
        await Swal.fire({
          icon: "info",
          title: "Déjà pris",
          text: "Ce lead vient d'être pris par un collègue.",
        });
        load();
        return;
      }
      await Swal.fire({ icon: "success", title: "Lead attribué", text: "Retrouvez-le dans « Mes leads ».", timer: 1800, showConfirmButton: false });
      onTaken?.();
      load();
    } catch (err) {
      console.error(err);
      Swal.fire({ icon: "error", title: "Erreur", text: "Impossible de prendre ce lead." });
    } finally {
      setTakingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          className="glass-input flex-1"
          placeholder="Rechercher (nom, email, téléphone)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="glass-input sm:w-48" value={departementFiltre} onChange={(e) => setDepartementFiltre(e.target.value)}>
          <option value="">Tous les départements</option>
          {departements.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      <table className="glass-table glass-card overflow-hidden">
        <thead>
          <tr>
            <th>Nom</th>
            <th>Téléphone</th>
            <th>Email</th>
            <th>Secteur</th>
            <th>Reçue le</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {filtered.map((d) => (
            <tr key={d.id} className="glass-table-row">
              <td>{d.prenom} {d.nom}</td>
              <td>{d.telephone}</td>
              <td>{d.email}</td>
              <td><LocalisationCell lead={d} /></td>
              <td>{formatDate(d.created_at)}</td>
              <td>
                <button
                  onClick={() => handleTake(d)}
                  disabled={takingId === d.id}
                  className="glass-btn-primary text-xs px-3 py-1.5 disabled:opacity-60"
                >
                  {takingId === d.id ? "…" : "Prendre ce lead"}
                </button>
              </td>
            </tr>
          ))}
          {!loading && filtered.length === 0 && (
            <tr><td colSpan={6} className="text-center glass-muted py-4">Aucune nouvelle demande.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function MesLeadsTab({ agentId, refreshKey }) {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesDraft, setNotesDraft] = useState({});
  const [savingNotesId, setSavingNotesId] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await fetchMesLeads(agentId);
    setLeads(data);
    setNotesDraft(Object.fromEntries(data.map((l) => [l.id, l.notes || ""])));
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const handleStatutChange = async (leadId, statut) => {
    await updateLeadStatut(leadId, statut);
    load();
  };

  const handleSaveNotes = async (leadId) => {
    setSavingNotesId(leadId);
    try {
      await updateLeadNotes(leadId, notesDraft[leadId] || "");
    } finally {
      setSavingNotesId(null);
    }
  };

  return (
    <div className="space-y-3">
      {leads.map((lead) => (
        <div key={lead.id} className="glass-card p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-800">{lead.prenom} {lead.nom}</p>
              <p className="text-sm glass-muted">{lead.telephone} · {lead.email} · <LocalisationCell lead={lead} /></p>
              <p className="text-xs glass-muted">Attribué le {formatDate(lead.attribuee_le)}</p>
            </div>
            <select
              className="glass-input"
              value={lead.statut}
              onChange={(e) => handleStatutChange(lead.id, e.target.value)}
            >
              {STATUTS_MES_LEADS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          {lead.message && <p className="text-sm italic glass-muted">« {lead.message} »</p>}
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              className="glass-input flex-1"
              rows={2}
              placeholder="Notes internes…"
              value={notesDraft[lead.id] ?? ""}
              onChange={(e) => setNotesDraft((d) => ({ ...d, [lead.id]: e.target.value }))}
            />
            <button
              onClick={() => handleSaveNotes(lead.id)}
              disabled={savingNotesId === lead.id}
              className="glass-btn-primary text-xs px-3 py-1.5 self-start disabled:opacity-60"
            >
              {savingNotesId === lead.id ? "…" : "Enregistrer"}
            </button>
          </div>
        </div>
      ))}
      {!loading && leads.length === 0 && (
        <p className="text-center glass-muted py-4">Vous n'avez pas encore pris de lead.</p>
      )}
    </div>
  );
}

export default function Leads() {
  const { agent } = useCurrentAgent();
  const [tab, setTab] = useState("nouvelles");
  const [refreshKey, setRefreshKey] = useState(0);

  if (!agent) return null;

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Demandes du site</h1>
      <p className="text-sm glass-muted">
        Les demandes reçues depuis le formulaire de contact du site public. Premier arrivé, premier servi.
      </p>

      <div className="flex gap-2">
        <button
          className={tab === "nouvelles" ? "glass-btn-primary px-4 py-2" : "glass-btn-secondary px-4 py-2"}
          onClick={() => setTab("nouvelles")}
        >
          Nouvelles demandes
        </button>
        <button
          className={tab === "mes" ? "glass-btn-primary px-4 py-2" : "glass-btn-secondary px-4 py-2"}
          onClick={() => setTab("mes")}
        >
          Mes leads
        </button>
      </div>

      {tab === "nouvelles" ? (
        <NouvellesDemandesTab agentId={agent.id} onTaken={() => setRefreshKey((k) => k + 1)} />
      ) : (
        <MesLeadsTab agentId={agent.id} refreshKey={refreshKey} />
      )}
    </div>
  );
}
