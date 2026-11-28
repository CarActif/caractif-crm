import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";

/** Page d'arrivée du lien d'accès (création de compte / mot de passe oublié) : l'utilisateur choisit son mot de passe. */
export default function DefinirMotDePasse() {
  const navigate = useNavigate();
  const [pret, setPret] = useState(false);
  const [mdp, setMdp] = useState("");
  const [mdp2, setMdp2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setPret(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setPret(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const envoyer = async (e) => {
    e.preventDefault();
    setErr("");
    if (mdp.length < 8) return setErr("8 caractères minimum.");
    if (mdp !== mdp2) return setErr("Les deux mots de passe sont différents.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: mdp });
    setBusy(false);
    if (error) return setErr(error.message);
    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 glass-page">
      <form onSubmit={envoyer} className="w-full max-w-md glass-card p-8 space-y-5">
        <div className="text-center space-y-2">
          <img src="/caractiflogo.png" alt="CarActif" className="h-24 mx-auto object-contain" />
          <h1 className="glass-heading">Choisis ton mot de passe</h1>
        </div>
        {!pret && <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">Lien invalide ou expiré. Demande un nouveau lien à ton chef de secteur.</p>}
        {err && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{err}</div>}
        <div><label className="glass-label" htmlFor="m1">Nouveau mot de passe</label><input id="m1" type="password" autoComplete="new-password" className="glass-input" value={mdp} onChange={(e) => setMdp(e.target.value)} required /></div>
        <div><label className="glass-label" htmlFor="m2">Confirmer</label><input id="m2" type="password" autoComplete="new-password" className="glass-input" value={mdp2} onChange={(e) => setMdp2(e.target.value)} required /></div>
        <button disabled={!pret || busy} className="w-full glass-btn-primary py-3 disabled:opacity-60">{busy ? "…" : "Enregistrer et entrer"}</button>
      </form>
    </div>
  );
}
