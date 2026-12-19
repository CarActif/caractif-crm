import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchResumeRelances } from "@/lib/assistants";

/** Encart « À relancer aujourd'hui » pour les tableaux de bord (selon le périmètre de l'utilisateur). */
export default function BlocRelances({ titre = "À relancer aujourd'hui", to = "/prospection?onglet=priorites" }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    let off = false;
    fetchResumeRelances().then((x) => { if (!off) setR(x); }).catch(() => { if (!off) setR({ total: 0, urgentes: 0, doutes: 0, erreur: true }); });
    return () => { off = true; };
  }, []);
  return (
    <div className="glass-card p-4 space-y-2">
      <h3 className="font-semibold text-slate-800">{titre}</h3>
      {r === null ? <p className="text-sm glass-muted">…</p> : r.total === 0 ? (
        <p className="text-sm glass-muted">Aucune priorité calculée pour le moment. Ouvre « Prospection et relances » puis clique sur « Actualiser mes priorités ».</p>
      ) : (
        <div className="text-sm text-slate-700 space-y-1">
          <div><strong className="text-2xl text-slate-900">{r.total}</strong> contact{r.total > 1 ? "s" : ""} à relancer</div>
          <div>dont <strong>{r.urgentes}</strong> prioritaire{r.urgentes > 1 ? "s" : ""} (rappel dépassé, RDV sans suite, intéressé)</div>
          {r.doutes > 0 && <div className="text-amber-700">{r.doutes} à vérifier (doute signalé)</div>}
        </div>
      )}
      <Link to={to} className="text-sm text-blue-600 hover:underline">Voir les priorités →</Link>
    </div>
  );
}
