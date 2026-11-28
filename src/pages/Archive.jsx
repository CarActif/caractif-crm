import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

const TYPES = { carte_grise: "Carte grise", controle_technique: "Contrôle technique", facture: "Facture", cession: "Certificat de cession", mandat: "Mandat", identite: "Pièce d’identité", autre: "Autre" };
const STATUTS = ["Publié", "Mandat signé", "Sous offre", "Paiement en séquestre", "Vendu", "Livré / garantie activée"];
const euro = (n) => (n == null ? "—" : `${Number(n).toLocaleString("fr-FR")} €`);
const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
const taille = (b) => (b == null ? "" : b > 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);

export default function Archive() {
  const { isGerant } = useCurrentAgent();
  const [q, setQ] = useState("");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [statut, setStatut] = useState("");
  const [agent, setAgent] = useState("");
  const [agents, setAgents] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    supabase.from("agents").select("id,prenom,nom").eq("actif", true).order("prenom").then(({ data }) => setAgents(data ?? []));
  }, []);

  const chercher = useCallback(async () => {
    setLoading(true); setErr("");
    const { data, error } = await supabase.rpc("archive_recherche", {
      q: q.trim() || null, du: du || null, au: au || null, p_statut: statut || null, p_agent: agent || null, p_limit: 200,
    });
    if (error) setErr(error.message); else setRows(data ?? []);
    setLoading(false);
  }, [q, du, au, statut, agent]);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(chercher, 300);
    return () => clearTimeout(timer.current);
  }, [chercher]);

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Archive</h1>
        <p className="text-sm text-gray-600">Retrouvez n’importe quel véhicule : nom du vendeur ou de l’acheteur, plaque, marque, date… Réservé au chef de secteur et au gérant.</p>
      </div>

      <div className="bg-white border rounded-xl p-3 space-y-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus
          placeholder="Nom, plaque (AB-123-CD), marque, téléphone, VIN…"
          className="w-full border rounded-lg px-3 py-2 text-base" />
        <div className="flex flex-wrap gap-2 text-sm">
          <label className="flex items-center gap-1">Du <input type="date" value={du} onChange={(e) => setDu(e.target.value)} className="border rounded px-2 py-1" /></label>
          <label className="flex items-center gap-1">au <input type="date" value={au} onChange={(e) => setAu(e.target.value)} className="border rounded px-2 py-1" /></label>
          <select value={statut} onChange={(e) => setStatut(e.target.value)} className="border rounded px-2 py-1">
            <option value="">Tous les statuts</option>
            {STATUTS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={agent} onChange={(e) => setAgent(e.target.value)} className="border rounded px-2 py-1">
            <option value="">Tous les commerciaux</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.prenom} {a.nom}</option>)}
          </select>
          {(q || du || au || statut || agent) && (
            <button onClick={() => { setQ(""); setDu(""); setAu(""); setStatut(""); setAgent(""); }} className="underline text-gray-600">Effacer</button>
          )}
        </div>
      </div>

      {err && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2">{err}</div>}
      <div className="text-sm text-gray-500">{loading ? "Recherche…" : `${rows.length} résultat${rows.length > 1 ? "s" : ""}${rows.length === 200 ? " (200 premiers — affinez la recherche)" : ""}`}</div>

      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr><th className="p-2">Date</th><th className="p-2">Véhicule</th><th className="p-2">Plaque</th><th className="p-2">Vendeur</th><th className="p-2">Acheteur</th><th className="p-2">Statut</th><th className="p-2">Commercial</th><th className="p-2">Docs</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.mandat_id} onClick={() => setSel(r)} className="border-t cursor-pointer hover:bg-orange-50">
                <td className="p-2 whitespace-nowrap">{dateFr(r.date_ref)}</td>
                <td className="p-2">{r.marque} {r.modele} {r.annee ?? ""}</td>
                <td className="p-2 whitespace-nowrap font-mono">{r.immatriculation ?? "—"}</td>
                <td className="p-2">{r.vendeur_nom ?? "—"}</td>
                <td className="p-2">{r.acheteur_nom ?? "—"}</td>
                <td className="p-2">{r.statut}</td>
                <td className="p-2">{r.agent_nom}</td>
                <td className="p-2 whitespace-nowrap">{r.a_pdf_signe ? "✔ mandat " : ""}{r.nb_documents > 0 ? `${r.nb_documents} doc` : ""}</td>
              </tr>
            ))}
            {!loading && rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-gray-500">Aucun résultat.</td></tr>}
          </tbody>
        </table>
      </div>

      {sel && <Fiche r={sel} isGerant={isGerant} onClose={() => setSel(null)} onChange={chercher} />}
    </div>
  );
}

function Fiche({ r, isGerant, onClose, onChange }) {
  const id = r.mandat_id;
  const [m, setM] = useState(null);
  const [arch, setArch] = useState({ acheteur_nom: "", acheteur_telephone: "", acheteur_email: "", notes: "" });
  const [docs, setDocs] = useState([]);
  const [sigs, setSigs] = useState([]);
  const [hist, setHist] = useState([]);
  const [type, setType] = useState("carte_grise");
  const [msg, setMsg] = useState("");
  const fileRef = useRef(null);

  const charger = useCallback(async () => {
    const [a, b, c, d, e] = await Promise.all([
      supabase.from("mandats").select("*").eq("id", id).maybeSingle(),
      supabase.from("mandat_archive").select("*").eq("mandat_id", id).maybeSingle(),
      supabase.from("archive_documents").select("*").eq("mandat_id", id).order("created_at", { ascending: false }),
      supabase.from("mandat_signatures").select("id,statut,signataire_nom,envoye_le,signe_le,pdf_signe_path,test_mode").eq("mandat_id", id).order("envoye_le", { ascending: false }),
      supabase.from("mandat_evenements").select("ancien_statut,nouveau_statut,cree_le").eq("mandat_id", id).order("cree_le"),
    ]);
    setM(a.data); if (b.data) setArch({ acheteur_nom: b.data.acheteur_nom ?? "", acheteur_telephone: b.data.acheteur_telephone ?? "", acheteur_email: b.data.acheteur_email ?? "", notes: b.data.notes ?? "" });
    setDocs(c.data ?? []); setSigs(d.data ?? []); setHist(e.data ?? []);
  }, [id]);
  useEffect(() => { charger(); }, [charger]);

  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(""), 4000); };

  const enregistrer = async () => {
    const { error } = await supabase.from("mandat_archive").upsert({ mandat_id: id, ...arch, updated_at: new Date().toISOString() });
    if (error) return flash(error.message);
    flash("Enregistré"); onChange();
  };
  const ouvrirSigne = async (sigId) => {
    const { data, error } = await supabase.functions.invoke("mandat-signature", { body: { action: "telecharger", signature_id: sigId } });
    if (error || !data?.url) return flash(error?.message ?? "Téléchargement impossible");
    window.open(data.url, "_blank", "noopener");
  };
  const ouvrirDoc = async (d) => {
    const { data, error } = await supabase.storage.from("archives").createSignedUrl(d.path, 300);
    if (error) return flash(error.message);
    window.open(data.signedUrl, "_blank", "noopener");
  };
  const ajouter = async (files) => {
    for (const f of files) {
      const path = `${id}/${Date.now()}_${f.name.replace(/[^\w.\-]+/g, "_")}`;
      const up = await supabase.storage.from("archives").upload(path, f, { contentType: f.type || undefined });
      if (up.error) return flash(up.error.message);
      const { error } = await supabase.from("archive_documents").insert({ mandat_id: id, type, nom: f.name, path, taille: f.size, mime: f.type });
      if (error) return flash(error.message);
    }
    if (fileRef.current) fileRef.current.value = "";
    charger(); onChange();
  };
  const supprimer = async (d) => {
    if (!window.confirm(`Supprimer « ${d.nom} » définitivement ?`)) return;
    await supabase.storage.from("archives").remove([d.path]);
    await supabase.from("archive_documents").delete().eq("id", d.id);
    charger(); onChange();
  };

  const Ligne = ({ l, v }) => <div className="flex justify-between gap-3 py-1 border-b last:border-0"><span className="text-gray-500">{l}</span><span className="text-right font-medium">{v ?? "—"}</span></div>;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-xl h-full overflow-y-auto p-5 space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold">{r.marque} {r.modele} {r.annee ?? ""}</h2>
            <div className="font-mono text-sm text-gray-600">{r.immatriculation ?? "Plaque non renseignée"}</div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none px-2">×</button>
        </div>
        {msg && <div className="text-sm bg-gray-100 rounded p-2">{msg}</div>}

        <section>
          <h3 className="font-semibold mb-1">Véhicule</h3>
          <div className="text-sm">
            <Ligne l="Statut" v={r.statut} />
            <Ligne l="VIN" v={m?.vin} />
            <Ligne l="Kilométrage" v={m?.kilometrage != null ? `${m.kilometrage.toLocaleString("fr-FR")} km` : null} />
            <Ligne l="Énergie / boîte" v={[m?.energie ?? m?.carburant, m?.boite ?? m?.boite_vitesse].filter(Boolean).join(" · ") || null} />
            <Ligne l="Prix affiché" v={euro(r.prix_affiche)} />
            <Ligne l="Commission TTC" v={euro(r.commission_ttc)} />
            <Ligne l="Mandat" v={dateFr(r.date_mandat)} />
            <Ligne l="Vente" v={dateFr(r.date_vente)} />
            <Ligne l="Commercial" v={r.agent_nom} />
          </div>
        </section>

        <section>
          <h3 className="font-semibold mb-1">Vendeur (propriétaire)</h3>
          <div className="text-sm"><Ligne l="Nom" v={r.vendeur_nom} /><Ligne l="Téléphone" v={r.vendeur_telephone} /></div>
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold">Acheteur</h3>
          {[["acheteur_nom", "Nom"], ["acheteur_telephone", "Téléphone"], ["acheteur_email", "Email"]].map(([k, l]) => (
            <input key={k} value={arch[k]} onChange={(e) => setArch({ ...arch, [k]: e.target.value })} placeholder={l} className="w-full border rounded px-3 py-1.5 text-sm" />
          ))}
          <textarea value={arch.notes} onChange={(e) => setArch({ ...arch, notes: e.target.value })} placeholder="Notes" rows={2} className="w-full border rounded px-3 py-1.5 text-sm" />
          <button onClick={enregistrer} className="bg-orange-600 text-white rounded px-3 py-1.5 text-sm font-semibold">Enregistrer</button>
        </section>

        <section>
          <h3 className="font-semibold mb-1">Mandat signé</h3>
          {sigs.length === 0 && <p className="text-sm text-gray-500">Aucun mandat envoyé pour signature depuis le CRM. Vous pouvez ajouter un scan ci-dessous (type « Mandat »).</p>}
          {sigs.map((s) => (
            <div key={s.id} className="flex justify-between items-center text-sm py-1 border-b">
              <span>{s.signataire_nom ?? "Signataire"} · {s.statut}{s.test_mode ? " (test)" : ""} · {dateFr(s.signe_le ?? s.envoye_le)}</span>
              {s.pdf_signe_path && <button onClick={() => ouvrirSigne(s.id)} className="underline text-blue-700">Ouvrir le PDF signé</button>}
            </div>
          ))}
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold">Documents</h3>
          {docs.map((d) => (
            <div key={d.id} className="flex justify-between items-center text-sm py-1 border-b gap-2">
              <button onClick={() => ouvrirDoc(d)} className="text-left underline text-blue-700 truncate">{TYPES[d.type] ?? d.type} — {d.nom}</button>
              <span className="text-gray-500 whitespace-nowrap">{taille(d.taille)} {isGerant && <button onClick={() => supprimer(d)} className="text-red-600 ml-2">Supprimer</button>}</span>
            </div>
          ))}
          {docs.length === 0 && <p className="text-sm text-gray-500">Aucun document.</p>}
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <select value={type} onChange={(e) => setType(e.target.value)} className="border rounded px-2 py-1">
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input ref={fileRef} type="file" multiple onChange={(e) => ajouter([...e.target.files])} />
          </div>
        </section>

        {hist.length > 0 && (
          <section>
            <h3 className="font-semibold mb-1">Historique des statuts</h3>
            <ul className="text-sm space-y-0.5">
              {hist.map((h, i) => <li key={i}>{dateFr(h.cree_le)} — {h.ancien_statut ?? "création"} → {h.nouveau_statut}</li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
