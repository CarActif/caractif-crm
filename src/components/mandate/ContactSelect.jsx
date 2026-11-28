import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import Swal from "sweetalert2";

const VIDE = { nom_complet: "", telephone: "", email: "", societe: "" };

export default function ContactSelect({ value, onChange, masquerSelection = false }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [creation, setCreation] = useState(false);
  const [nouveau, setNouveau] = useState(VIDE);
  const [enregistrement, setEnregistrement] = useState(false);

  // Recharge le contact déjà choisi (ex: fiche en modification)
  useEffect(() => {
    if (!value || (selected && selected.id === value)) return;
    let active = true;
    (async () => {
      const { data } = await supabase.from("contacts").select("id, nom_complet, telephone, email, societe").eq("id", value).maybeSingle();
      if (active && data) setSelected(data);
    })();
    return () => { active = false; };
  }, [value]);

  useEffect(() => {
    const q = query.trim().replace(/[,()%*]/g, " ");
    if (!q) { setResults([]); setLoading(false); return; }
    let active = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const { data, error } = await supabase
          .from("contacts")
          .select("id, nom_complet, telephone, email, societe")
          .or(`nom_complet.ilike.%${q}%,telephone.ilike.%${q}%,email.ilike.%${q}%,societe.ilike.%${q}%`)
          .limit(10);
        if (!active) return;
        if (error) throw error;
        setResults(data || []);
      } catch (e) {
        if (active) {
          setResults([]);
          Swal.fire({ icon: "error", title: "Erreur contact", text: e.message || "Erreur lors de la recherche de contact.", confirmButtonColor: "#FFD700" });
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => { active = false; clearTimeout(t); };
  }, [query]);

  const choisir = (c) => { setSelected(c); setCreation(false); onChange(c.id, c); };

  const ouvrirCreation = () => {
    const q = query.trim();
    setNouveau({ ...VIDE, nom_complet: /@|^\+?[\d\s.]+$/.test(q) ? "" : q, email: q.includes("@") ? q : "", telephone: /^\+?[\d\s.]+$/.test(q) ? q : "" });
    setCreation(true);
  };

  const creer = async () => {
    const nom = nouveau.nom_complet.trim();
    if (!nom) { Swal.fire({ icon: "error", title: "Nom requis", text: "Indiquez le nom du vendeur.", confirmButtonColor: "#FFD700" }); return; }
    if (nouveau.email && !/^\S+@\S+\.\S+$/.test(nouveau.email.trim())) { Swal.fire({ icon: "error", title: "Email invalide", confirmButtonColor: "#FFD700" }); return; }
    setEnregistrement(true);
    const payload = { nom_complet: nom, type_contact: "vendeur" };
    if (nouveau.telephone.trim()) payload.telephone = nouveau.telephone.trim();
    if (nouveau.email.trim()) payload.email = nouveau.email.trim();
    if (nouveau.societe.trim()) payload.societe = nouveau.societe.trim();
    const { data, error } = await supabase.from("contacts").insert([payload]).select("id, nom_complet, telephone, email, societe").single();
    setEnregistrement(false);
    if (error) { Swal.fire({ icon: "error", title: "Création impossible", text: error.message, confirmButtonColor: "#FFD700" }); return; }
    setQuery(""); setResults([]);
    choisir(data);
  };

  const champ = (k, label, type = "text") => (
    <input type={type} className="glass-input" placeholder={label} value={nouveau[k]} onChange={(e) => setNouveau((n) => ({ ...n, [k]: e.target.value }))} />
  );

  return (
    <div>
      {selected && !masquerSelection && (
        <div className="mb-2 p-2 bg-blue-50 rounded text-sm">
          <span className="font-semibold">Contact sélectionné :</span> {selected.nom_complet} <span className="text-gray-500">{selected.telephone} {selected.email} {selected.societe}</span>
        </div>
      )}
      <input
        type="text"
        className="glass-input mb-2"
        placeholder="Recherche contact (nom, téléphone, email, société)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {loading && <div className="text-xs glass-muted">Recherche...</div>}
      {query.trim() && (
        <ul className="glass-card max-h-40 overflow-auto p-1">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`w-full text-left px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-300 ease-out active:scale-[0.98] hover:bg-white/60 ${value === c.id ? "bg-indigo-50/80 text-indigo-800" : "text-slate-800"}`}
                onClick={(e) => { e.preventDefault(); choisir(c); }}
              >
                <div className="font-medium">{c.nom_complet}</div>
                <div className="text-xs glass-muted">{c.telephone} {c.email} {c.societe}</div>
              </button>
            </li>
          ))}
          {!loading && results.length === 0 && <li className="px-2 py-1.5 text-sm glass-muted">Aucun contact trouvé.</li>}
        </ul>
      )}
      {!creation && (
        <button type="button" className="mt-2 text-sm font-medium text-indigo-700 underline" onClick={ouvrirCreation}>
          + Créer un nouveau contact vendeur
        </button>
      )}
      {creation && (
        <div className="mt-2 p-3 glass-card space-y-2">
          <div className="text-sm font-semibold">Nouveau contact vendeur</div>
          {champ("nom_complet", "Nom complet *")}
          {champ("telephone", "Téléphone", "tel")}
          {champ("email", "Email", "email")}
          {champ("societe", "Société (facultatif)")}
          <div className="flex gap-2">
            <button type="button" disabled={enregistrement} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm" onClick={creer}>
              {enregistrement ? "Enregistrement..." : "Créer et sélectionner"}
            </button>
            <button type="button" className="px-3 py-1.5 rounded-lg text-sm" onClick={() => setCreation(false)}>Annuler</button>
          </div>
        </div>
      )}
    </div>
  );
}
