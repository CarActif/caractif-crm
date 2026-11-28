import { Navigate } from "react-router-dom";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

/**
 * Rappel : ceci est un confort d'affichage, pas la sécurité réelle.
 * La vraie barrière est la policy RLS `is_gerant()` côté Supabase —
 * cette CRM est une SPA, il n'y a pas de serveur pour appliquer quoi
 * que ce soit ici. Un utilisateur sans le rôle ne DOIT rien pouvoir lire
 * même s'il force l'URL, grâce aux policies, pas grâce à ce composant.
 */
export default function ProtectedRoute({ role, children }) {
  const { loading, session, isGerant, isChef, isAdminRh } = useCurrentAgent();

  if (loading) {
    return (
      <div className="glass-page flex items-center justify-center">
        <p className="text-sm glass-muted">Chargement…</p>
      </div>
    );
  }
  if (!session) return <Navigate to="/" replace />;
  if (role === "gerant" && !isGerant) return <Navigate to="/dashboard" replace />;
  if (role === "rh" && !isGerant && !isAdminRh) return <Navigate to="/dashboard" replace />;
  if (role === "chef" && !isGerant && !isChef) return <Navigate to="/dashboard" replace />;

  return children;
}
