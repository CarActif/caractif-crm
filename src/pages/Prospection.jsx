import { useEffect, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PrioritesDuJour from "@/components/assistants/PrioritesDuJour";
import { cloreResultatsContact } from "@/lib/assistants";
import { supabase } from "@/supabaseClient";
import { PROSPECT_STATUTS, RESULTATS_APPEL, enregistrerAppel, marquerRdvRealise, creerRdv } from "@/lib/prospection";

function demain10h() {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Prospection() {
  const [contacts, setContacts] = useState([]);
  const [filtre, setFiltre] = useState("a_contacter");
  const [rappel, setRappel] = useState({});
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lienAgenda, setLienAgenda] = useState(null);
  const [params, setParams] = useSearchParams();
  const onglet = params.get("onglet") === "liste" ? "liste" : "priorites";
  const choisir = (o) => setParams(o === "liste" ? { onglet: "liste" } : {}, { replace: true });

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("contacts")
      .select("id, nom_complet, telephone, prospect_statut, motif_perte, date_rappel, dernier_contact_le, nb_appels")
      .order("date_rappel", { ascending: true, nullsFirst: false });
    if (error) setMsg(error.message);
    setContacts(data ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const appel = async (c, resultat, avecRappel) => {
    try {
      await enregistrerAppel(c.id, resultat, { dateRappel: avecRappel ? (rappel[c.id] || demain10h()) : null });
      if (resultat === "rdv_pris") setLienAgenda(await creerRdv(c, rappel[c.id] || demain10h()));
      cloreResultatsContact(c.id);
      setMsg(`${c.nom_complet} : appel enregistré.`);
      load();
    } catch (e) { setMsg("Échec : " + e.message); }
  };

  const nb = (s) => contacts.filter((c) => c.prospect_statut === s).length;
  const liste = contacts.filter((c) => c.prospect_statut === filtre);
  const enRetard = (c) => c.date_rappel && new Date(c.date_rappel) < new Date();

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="glass-heading">Prospection</h1>
        <Link to="/contact/create" className="text-blue-600 hover:underline text-sm">+ Nouveau contact</Link>
      </div>
      <div className="flex gap-2 border-b border-white/40 pb-2">
        {[["priorites", "Priorités du jour"], ["liste", "Tous mes contacts"]].map(([v, l]) => (
          <button key={v} onClick={() => choisir(v)} className={`px-4 py-1.5 rounded-xl text-sm font-medium ${onglet === v ? "bg-slate-800 text-white" : "bg-white/60 text-slate-700"}`}>{l}</button>
        ))}
      </div>
      {onglet === "priorites" ? <PrioritesDuJour /> : (<>
      <div className="flex flex-wrap gap-2">
        {PROSPECT_STATUTS.map((s) => (
          <button key={s.value} onClick={() => setFiltre(s.value)}
            className={`px-3 py-1 rounded-full text-sm ${filtre === s.value ? "bg-blue-600 text-white" : "bg-white/60 text-slate-700"}`}>
            {s.label} ({nb(s.value)})
          </button>
        ))}
      </div>
      {msg && <p className="text-sm text-blue-700">{msg}</p>}
      {lienAgenda && <a href={lienAgenda} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">+ Ajouter ce RDV à Google Agenda</a>}
      <p className="text-xs glass-muted">La date saisie sert de rappel (joint / injoignable) ou de date de RDV (RDV pris, durée 1 h).</p>
      <div className="glass-card p-4 space-y-3">
        {liste.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 border-b border-white/40 pb-3 last:border-0">
            <div className="min-w-[10rem]">
              <p className="font-medium text-slate-800">{c.nom_complet}</p>
              {c.telephone && <a href={`tel:${c.telephone}`} className="text-sm text-blue-600">{c.telephone}</a>}
              <p className="text-xs glass-muted">
                {c.nb_appels} appel(s){c.date_rappel ? ` · rappel ${new Date(c.date_rappel).toLocaleString("fr-FR")}` : ""}
                {enRetard(c) ? " · EN RETARD" : ""}{c.motif_perte ? ` · ${c.motif_perte}` : ""}
              </p>
            </div>
            {c.prospect_statut === "rdv_pris" ? (
              <button className="glass-button text-sm" onClick={async () => { await marquerRdvRealise(c.id); load(); }}>RDV réalisé</button>
            ) : c.prospect_statut === "rdv_realise" ? null : (
              <>
                <input type="datetime-local" className="glass-input py-1 text-sm w-auto"
                  value={rappel[c.id] ?? demain10h()} onChange={(e) => setRappel((r) => ({ ...r, [c.id]: e.target.value }))} />
                {RESULTATS_APPEL.map((r) => (
                  <button key={r.value} className="px-2 py-1 rounded bg-white/70 hover:bg-white text-sm" onClick={() => appel(c, r.value, r.rappel)}>
                    {r.label}
                  </button>
                ))}
              </>
            )}
          </div>
        ))}
        {!loading && liste.length === 0 && <p className="text-sm glass-muted">Aucun contact dans cette catégorie.</p>}
      </div>
      </>)}
    </div>
  );
}
