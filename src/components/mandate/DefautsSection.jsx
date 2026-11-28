import { useEffect, useRef, useState } from "react";
import CarFace from "./CarFace";
import { FACES, normaliserDefauts } from "../../lib/defauts";

const COULEURS = {
  on: { body: "#fdba74", shade: "#ea580c" },
  off: { body: "#cbd5e1", shade: "#94a3b8" },
};

/**
 * Défauts apparents par face. value : { gauche: { actif, note, photos: [{ id, url?, file?, previewUrl?, note }] }, ... }
 * Les photos choisies sont envoyées à l'enregistrement du mandat.
 */
export default function DefautsSection({ value, onChange }) {
  const d = normaliserDefauts(value);
  const [face, setFace] = useState("gauche");
  const ref = useRef(d);
  ref.current = d;
  useEffect(() => () => {
    FACES.forEach((f) => ref.current[f.id].photos.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl)));
  }, []);

  const maj = (id, patch) => onChange({ ...d, [id]: { ...d[id], ...patch } });
  const cur = d[face];
  const nbActives = FACES.filter((f) => d[f.id].actif).length;

  const ajouter = (e) => {
    const fichiers = Array.from(e.target.files || []);
    if (!fichiers.length) return;
    const nouvelles = fichiers.map((file) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file, previewUrl: URL.createObjectURL(file), note: "" }));
    maj(face, { photos: [...cur.photos, ...nouvelles] });
    e.target.value = "";
  };
  const retirer = (id) => {
    const p = cur.photos.find((x) => x.id === id);
    if (p?.previewUrl) URL.revokeObjectURL(p.previewUrl);
    maj(face, { photos: cur.photos.filter((x) => x.id !== id) });
  };
  const noter = (id, note) => maj(face, { photos: cur.photos.map((x) => (x.id === id ? { ...x, note } : x)) });
  const src = (p) => p.previewUrl || p.url;

  return (
    <div className="space-y-4">
      <p className="text-sm glass-muted">
        Activez uniquement les faces qui ont un défaut (rayure, impact, bosse...). Sur le site, une face activée devient cliquable avec ses photos, une face non activée s'affiche floutée « Rien à signaler ».
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {FACES.map((f) => {
          const actif = d[f.id].actif;
          const selection = f.id === face;
          return (
            <div key={f.id} onClick={() => setFace(f.id)}
              className={`cursor-pointer rounded-xl border-2 p-3 flex flex-col items-center gap-2 transition ${selection ? "border-slate-800 bg-white shadow" : "border-slate-200 bg-white/60 hover:border-slate-300"}`}>
              <div style={{ opacity: actif ? 1 : 0.7 }}>
                <CarFace face={f.id} {...(actif ? COULEURS.on : COULEURS.off)} style={{ height: f.id === "gauche" || f.id === "droite" ? 56 : 64, width: "auto" }} />
              </div>
              <span className="text-sm font-semibold text-slate-800">{f.label}</span>
              <label className="flex items-center gap-2 cursor-pointer select-none" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={actif} onChange={(e) => { maj(f.id, { actif: e.target.checked }); if (e.target.checked) setFace(f.id); }} className="sr-only peer" />
                <span className="relative w-10 h-6 rounded-full bg-slate-300 peer-checked:bg-amber-500 transition after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
                <span className={`text-xs font-medium ${actif ? "text-amber-700" : "text-slate-500"}`}>{actif ? "Défaut signalé" : "Rien à signaler"}</span>
              </label>
              {actif && <span className="text-[11px] text-slate-500">{d[f.id].photos.length} photo{d[f.id].photos.length > 1 ? "s" : ""}</span>}
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white/70 p-4">
        <h4 className="font-semibold text-slate-800 mb-2">{FACES.find((f) => f.id === face)?.label}</h4>
        {!cur.actif ? (
          <p className="text-sm text-slate-500">Aucun défaut sur cette face. Activez l'interrupteur au-dessus pour en signaler un et ajouter des photos.</p>
        ) : (
          <div className="space-y-3">
            <input type="text" value={cur.note} onChange={(e) => maj(face, { note: e.target.value })} placeholder="Résumé de cette face, ex : rayures légères sur la portière" className="glass-input w-full" />
            {cur.photos.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {cur.photos.map((p) => (
                  <div key={p.id || p.url} className="relative rounded-lg border border-slate-200 bg-white p-2">
                    <img src={src(p)} alt="" className="rounded-md object-cover w-full h-32" />
                    <span className={`absolute top-3 left-3 text-[10px] font-semibold text-white px-2 py-0.5 rounded-full ${p.file ? "bg-amber-600" : "bg-slate-800/75"}`}>{p.file ? "Nouvelle" : "Enregistrée"}</span>
                    <input type="text" value={p.note} onChange={(e) => noter(p.id, e.target.value)} placeholder="Légende" className="glass-input w-full mt-2" />
                    <button type="button" onClick={() => retirer(p.id)} className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1 rounded">Retirer</button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Aucune photo pour cette face.</p>
            )}
            <input type="file" accept="image/*" multiple onChange={ajouter}
              className="glass-input file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700" />
          </div>
        )}
        <p className="text-xs text-slate-500 mt-3">{nbActives} face{nbActives > 1 ? "s" : ""} avec défaut. Les photos sont envoyées à l'enregistrement du mandat.</p>
      </div>
    </div>
  );
}
