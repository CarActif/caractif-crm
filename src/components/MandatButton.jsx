import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { generateMandatPdf } from "../utils/generateMandatPdf";

// Icône FileText SVG
function FileTextIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="14" height="14" rx="2" stroke="#6366f1" strokeWidth="1.5" fill="#fff"/>
      <rect x="6" y="7" width="8" height="1.2" rx="0.6" fill="#6366f1" />
      <rect x="6" y="10" width="8" height="1.2" rx="0.6" fill="#6366f1" />
      <rect x="6" y="13" width="5" height="1.2" rx="0.6" fill="#6366f1" />
    </svg>
  );
}

const STATUTS_SIGNATURE = {
  en_attente: { l: "⏳ En attente de signature", c: "bg-amber-100 text-amber-800" },
  signe: { l: "✅ Signé", c: "bg-emerald-100 text-emerald-800" },
  refuse: { l: "❌ Refusé par le client", c: "bg-red-100 text-red-800" },
  expire: { l: "⌛ Expiré / annulé", c: "bg-slate-200 text-slate-700" },
  erreur: { l: "⚠️ Erreur d'envoi", c: "bg-red-100 text-red-800" },
};

export default function MandatButton({ item, compact = false }) {
  const [loading, setLoading] = useState(false);
  const [sig, setSig] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [info, setInfo] = useState("");

  const chargerSignature = useCallback(async () => {
    const { data } = await supabase.from("mandat_signatures")
      .select("id, statut, signataire_email, test_mode, detail, envoye_le")
      .eq("mandat_id", item.id).order("envoye_le", { ascending: false }).limit(1).maybeSingle();
    setSig(data ?? null);
  }, [item.id]);
  useEffect(() => { chargerSignature(); }, [chargerSignature]);

  const appelerSignature = async (body) => {
    const { data, error } = await supabase.functions.invoke("mandat-signature", { body });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
      throw new Error(msg);
    }
    return data;
  };

  const envoyerSignature = async () => {
    setEnvoi(true); setInfo(""); setError("");
    try {
      const { data, error } = await supabase
        .from("mandats")
        .select(`id, marque, modele, vin, immatriculation, annee, kilometrage, prix_net_vendeur, commission_ttc, prix_affiche, departement, date_mandat, contacts:contact_id (nom_complet, telephone, email)`)
        .eq("id", item.id).single();
      if (error || !data) throw new Error(error?.message || "Données introuvables");
      const pdf_base64 = await generateMandatPdf({ mandat: data, contact: data.contacts || {}, pourSignature: true });
      const r = await appelerSignature({ action: "envoyer", mandat_id: item.id, pdf_base64 });
      setInfo(r.test_mode ? "Envoyé en MODE TEST (sans valeur juridique)" : "Envoyé au client pour signature");
      await chargerSignature();
    } catch (e) {
      setError(e.message || "Envoi impossible");
      setTimeout(() => setError(""), 8000);
    }
    setEnvoi(false);
  };

  const telechargerSigne = async () => {
    // Fenêtre ouverte tout de suite (clic utilisateur) sinon iPhone/Safari bloque l'ouverture après l'appel réseau
    const fenetre = window.open("", "_blank");
    try {
      const r = await appelerSignature({ action: "telecharger", signature_id: sig.id });
      if (fenetre) fenetre.location.href = r.url;
      else window.location.href = r.url;
    } catch (e) {
      if (fenetre) fenetre.close();
      setError(e.message); setTimeout(() => setError(""), 6000);
    }
  };
  const [error, setError] = useState("");

  const handleClick = async () => {
    setLoading(true);
    setError("");
    try {
      // Charger mandat + contact lié
        const { data, error } = await supabase
          .from("mandats")
          .select(`id, contact_id, marque, modele, vin, immatriculation, annee, kilometrage, prix_net_vendeur, commission_ttc, prix_affiche, departement, user_id, agent_id, date_mandat, contacts:contact_id (nom_complet, telephone, email)`)
          .eq("id", item.id)
          .single();
      if (error || !data) throw new Error(error?.message || "Données introuvables");
      generateMandatPdf({ mandat: data, contact: data.contacts || {} });
    } catch (e) {
      setError(e.message || "Erreur PDF");
      setTimeout(() => setError(""), 3500);
    }
    setLoading(false);
  };

  const st = sig ? STATUTS_SIGNATURE[sig.statut] : null;
  const peutEnvoyer = !sig || ["refuse", "expire", "erreur"].includes(sig.statut);

  return (
    <div className={compact ? "w-full space-y-1.5" : "mb-1 flex flex-wrap items-center gap-2"}>
      <div className={compact ? `grid ${peutEnvoyer ? "grid-cols-2" : "grid-cols-1"} gap-1.5` : "contents"}>
      <button
        className={`glass-btn-primary text-xs py-1 px-2 disabled:opacity-60 disabled:cursor-not-allowed ${compact ? "w-full justify-center !h-9 !min-h-0 gap-1 whitespace-nowrap" : ""}`}
        onClick={handleClick}
        disabled={loading}
        title="Télécharger le mandat en PDF"
      >
        <FileTextIcon size={14} />
        {loading ? "Génération…" : compact ? "Mandat PDF" : "Générer mandat (PDF)"}
      </button>

      {peutEnvoyer && (
        <button
          className={`glass-btn-secondary text-xs py-1 px-2 disabled:opacity-60 ${compact ? "w-full justify-center !h-9 !min-h-0 gap-1 whitespace-nowrap" : ""}`}
          onClick={envoyerSignature}
          disabled={envoi}
          title="Envoyer le mandat au client pour signature électronique"
        >
          {envoi ? "Envoi…" : compact ? "✍️ Signature" : "✍️ Envoyer pour signature"}
        </button>
      )}
      </div>

      {st && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full ${st.c}`}>{st.l}{sig.test_mode ? " (test)" : ""}</span>
          {sig.statut === "signe" && <button onClick={telechargerSigne} className="inline-flex items-center gap-1 !min-h-0 h-7 rounded-full bg-emerald-600 px-3 text-[11px] font-semibold text-white shadow-sm hover:bg-emerald-700 transition no-underline">
            <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3v9m0 0l-3.5-3.5M10 12l3.5-3.5M4 16h12"/></svg>
            PDF signé
          </button>}
          {sig.statut === "en_attente" && <button onClick={chargerSignature} className="inline-flex items-center !min-h-0 h-7 rounded-full bg-slate-100 px-3 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-200 transition no-underline">Actualiser</button>}
          {sig.statut === "erreur" && sig.detail && <span className="text-[11px] text-red-600">{sig.detail}</span>}
        </div>
      )}
      {info && <span className="text-[11px] text-emerald-700 block">{info}</span>}
      {error && <span className="text-xs text-red-500 block">{error}</span>}
    </div>
  );
}
