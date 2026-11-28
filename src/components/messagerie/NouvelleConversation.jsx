import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { fetchContacts, ouvrirDirect, creerGroupe } from "@/lib/messagerie";

export const ROLE_LIBELLE = {
  gerant: "Gérant",
  chef_secteur: "Chef de secteur",
  commercial: "Commercial",
  admin_rh: "Administratif et RH",
};

export function Avatar({ nom, photo, taille = 40 }) {
  const initiales = (nom || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  const style = { width: taille, height: taille, minWidth: taille, fontSize: taille * 0.38 };
  if (photo) return <img src={photo} alt="" style={style} className="rounded-full object-cover" />;
  return (
    <span style={style} className="rounded-full bg-blue-100 text-blue-700 font-semibold flex items-center justify-center">
      {initiales}
    </span>
  );
}

export default function NouvelleConversation({ peutGroupe, onClose, onOuvert }) {
  const [onglet, setOnglet] = useState("direct");
  const [contacts, setContacts] = useState([]);
  const [recherche, setRecherche] = useState("");
  const [titre, setTitre] = useState("");
  const [choisis, setChoisis] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    fetchContacts().then(setContacts).catch((e) => setErreur(e.message)).finally(() => setChargement(false));
  }, []);

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return contacts.filter((c) => !q || `${c.prenom} ${c.nom}`.toLowerCase().includes(q));
  }, [contacts, recherche]);

  const ouvrir = async (c) => {
    setOccupe(true); setErreur("");
    try { onOuvert(await ouvrirDirect(c.id)); }
    catch (e) { setErreur(e.message || "Impossible d'ouvrir la conversation."); setOccupe(false); }
  };

  const creer = async () => {
    if (!titre.trim() || choisis.length === 0) return;
    setOccupe(true); setErreur("");
    try { onOuvert(await creerGroupe(titre, choisis)); }
    catch (e) { setErreur(e.message || "Impossible de créer le groupe."); setOccupe(false); }
  };

  const bascule = (id) => setChoisis((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white w-full md:max-w-md rounded-t-2xl md:rounded-2xl shadow-xl max-h-[85svh] flex flex-col" role="dialog" aria-modal="true" aria-label="Nouvelle conversation">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">Nouvelle conversation</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="p-1 rounded hover:bg-slate-100"><X size={20} /></button>
        </div>

        {peutGroupe && (
          <div className="flex gap-1 p-2 border-b border-slate-200">
            {[["direct", "Discussion"], ["groupe", "Nouveau groupe"]].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setOnglet(k)}
                className={`flex-1 py-1.5 rounded-lg text-sm font-medium ${onglet === k ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{l}</button>
            ))}
          </div>
        )}

        <div className="p-3 space-y-2 overflow-y-auto">
          {onglet === "groupe" && (
            <input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={60} placeholder="Nom du groupe"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          )}
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une personne"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />

          {chargement && <p className="text-sm text-slate-500 p-2">Chargement…</p>}
          {!chargement && filtres.length === 0 && <p className="text-sm text-slate-500 p-2">Aucune personne trouvée.</p>}

          <ul className="space-y-1">
            {filtres.map((c) => (
              <li key={c.id}>
                <button type="button" disabled={occupe} onClick={() => (onglet === "direct" ? ouvrir(c) : bascule(c.id))}
                  className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-100 text-left disabled:opacity-60">
                  <Avatar nom={`${c.prenom} ${c.nom}`} photo={c.photo_url} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-slate-900 truncate">{c.prenom} {c.nom}</span>
                    <span className="block text-xs text-slate-500">{ROLE_LIBELLE[c.role] || c.role}</span>
                  </span>
                  {onglet === "groupe" && <input type="checkbox" readOnly checked={choisis.includes(c.id)} className="h-4 w-4" />}
                </button>
              </li>
            ))}
          </ul>
          {erreur && <p className="text-sm text-red-600">{erreur}</p>}
        </div>

        {onglet === "groupe" && (
          <div className="p-3 border-t border-slate-200">
            <button type="button" onClick={creer} disabled={occupe || !titre.trim() || choisis.length === 0}
              className="w-full py-2 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-50">
              Créer le groupe ({choisis.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
