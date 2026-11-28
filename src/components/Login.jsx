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
    console.log("[Login] signInWithPassword — payload:", credentials);

    const { data, error } = await supabase.auth.signInWithPassword(credentials);
    console.log("[Login] signInWithPassword — résultat:", { data, error });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 glass-page">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md glass-card p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <img
            src="/caractiflogo.png"
            alt="CarActif"
            className="h-24 mx-auto object-contain"
          />
          <h1 className="glass-heading">Connexion CRM</h1>
          <p className="text-sm glass-muted">Accédez à votre espace CarActif</p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="email" className="glass-label">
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
              className="glass-input"
            />
          </div>

          <div>
            <label htmlFor="password" className="glass-label">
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
              className="glass-input"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full glass-btn-primary py-3 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? "Connexion en cours…" : "Se connecter"}
        </button>
      </form>
    </div>
  );
}
