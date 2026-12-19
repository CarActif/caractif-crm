import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";

const CurrentAgentContext = createContext({
  loading: true,
  session: null,
  agent: null,
  error: null,
  isGerant: false,
  isChef: false,
  isAdminRh: false,
});

/**
 * Un seul point d'appel à supabase.auth.getSession() / onAuthStateChange
 * pour toute l'app (sidebar, routes protégées, pages...). Avoir plusieurs
 * hooks indépendants qui appellent chacun getSession() en parallèle au
 * montage crée de la contention inutile sur le verrou d'auth du navigateur.
 */
export function CurrentAgentProvider({ children }) {
  const [state, setState] = useState({
    loading: true,
    session: null,
    agent: null,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    let seq = 0; // seul le chargement le plus récent met l'état à jour

    const load = async () => {
      const mine = ++seq;
      const { data: { session } } = await supabase.auth.getSession();
      if (mine !== seq) return;
      if (!session?.user) {
        if (!cancelled) setState({ loading: false, session: null, agent: null, error: null });
        return;
      }

      const { data: agent, error } = await supabase
        .from("agents")
        .select("id, prenom, nom, email, role, statut_contrat, actif, departements, superviseur_id, photo_url")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!cancelled && mine === seq) {
        setState({ loading: false, session, agent: agent ?? null, error: error ?? null });
      }
    };

    load();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // SIGNED_IN / SIGNED_OUT seulement — TOKEN_REFRESHED ne change ni la
      // session utilisateur ni le rôle, inutile de re-fetcher à chaque fois.
      if (event === "SIGNED_IN") {
        // Marque tout de suite « chargement en cours » : sinon la page protégée voit
        // une session vide pendant un instant et renvoie vers la connexion.
        setState((s) => (s.session ? s : { ...s, loading: true }));
        load();
      } else if (event === "SIGNED_OUT") {
        load();
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Thème rose : réservé au rôle admin_rh (Marie-Lou).
  useEffect(() => {
    const root = document.documentElement;
    if (state.agent?.role === "admin_rh") root.setAttribute("data-theme", "rose");
    else root.removeAttribute("data-theme");
    return () => root.removeAttribute("data-theme");
  }, [state.agent?.role]);

  // Journal de connexion : une session par onglet/navigateur, puis un signal d'activité toutes les 3 min.
  useEffect(() => {
    const agentId = state.agent?.id;
    if (!agentId) return;
    let timer;
    let stop = false;
    (async () => {
      try {
        let cxId = sessionStorage.getItem(`caractif_cx_${agentId}`);
        if (!cxId) {
          const appareil = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Mobile" : "Ordinateur";
          const { data } = await supabase.from("connexions_agents").insert({ agent_id: agentId, appareil }).select("id").single();
          cxId = data?.id;
          if (cxId) sessionStorage.setItem(`caractif_cx_${agentId}`, cxId);
        }
        if (!cxId || stop) return;
        const ping = () => { if (!document.hidden) supabase.from("connexions_agents").update({ derniere_activite: new Date().toISOString() }).eq("id", cxId).then(() => {}); };
        timer = setInterval(ping, 3 * 60 * 1000);
        document.addEventListener("visibilitychange", ping);
      } catch { /* le suivi ne doit jamais bloquer le CRM */ }
    })();
    return () => { stop = true; clearInterval(timer); };
  }, [state.agent?.id]);

  // Permet de mettre à jour la photo affichée partout sans recharger la page.
  const majPhoto = (url) => setState((s) => (s.agent ? { ...s, agent: { ...s.agent, photo_url: url } } : s));

  return (
    <CurrentAgentContext.Provider value={{ ...state, majPhoto, isGerant: state.agent?.role === "gerant", isChef: state.agent?.role === "chef_secteur", isAdminRh: state.agent?.role === "admin_rh" }}>
      {children}
    </CurrentAgentContext.Provider>
  );
}

export function useCurrentAgent() {
  return useContext(CurrentAgentContext);
}
