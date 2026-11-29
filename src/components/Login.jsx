import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    await supabase.auth.signOut();

    const credentials = {
      email: email.trim(),
      password: password.trim(),
    };

    const { error } = await supabase.auth.signInWithPassword(credentials);

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    navigate("/dashboard", { replace: true });
  };

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-5 py-8"
      style={{ paddingTop: "max(2rem, env(safe-area-inset-top))", paddingBottom: "max(2rem, env(safe-area-inset-bottom))" }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-[28px] bg-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-[0_24px_60px_-16px_rgba(15,23,42,0.25)]"
      >
        <div className="text-center space-y-3">
          <img
            src="/caractiflogo.png"
            alt="CarActif"
            className="h-16 mx-auto object-contain"
          />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Connexion</h1>
            <p className="text-sm text-slate-500">Accédez à votre espace CarActif</p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="agent@caractif.fr"
              className="glass-input !h-12 !rounded-2xl !px-4"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Mot de passe
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="glass-input !h-12 !rounded-2xl !px-4"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-2xl glass-btn-primary text-base disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? "Connexion en cours…" : "Se connecter"}
        </button>
      </form>
      <p className="mt-6 text-xs text-slate-400">CarActif · Gestion des mandats</p>
    </div>
  );
}
