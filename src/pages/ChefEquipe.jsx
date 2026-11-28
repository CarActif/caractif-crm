import { Navigate } from "react-router-dom";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import FicheAgent from "@/pages/gerant/FicheAgent";

/** Espace chef de secteur : sa fiche + le suivi détaillé de son équipe (objectifs, stats, connexions). */
export default function ChefEquipe() {
  const { agent, loading, isGerant } = useCurrentAgent();
  if (loading || !agent) return <div className="glass-card p-6">Chargement…</div>;
  if (isGerant) return <Navigate to="/gerant/commerciaux" replace />;
  return <FicheAgent forcedId={agent.id} />;
}
