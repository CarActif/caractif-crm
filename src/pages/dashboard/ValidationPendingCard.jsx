import { Link } from "react-router-dom";
import { formatEuro } from "../../utils/formatEuro";

export default function ValidationPendingCard({ mandats = [] }) {
  const pending = mandats.filter((m) => m.validation_requise && !m.validated_at);

  if (pending.length === 0) return null;

  return (
    <div className="glass-card p-4 border border-amber-200/60 bg-amber-50/40">
      <h3 className="font-bold text-amber-800 mb-2 text-lg">
        En attente de validation gérant ({pending.length})
      </h3>
      <p className="text-xs glass-muted mb-2">
        Commission hors barème — ces mandats ne peuvent pas être publiés ni marqués vendus
        tant que le gérant ne les a pas validés.
      </p>
      <ul className="space-y-2">
        {pending.map((m) => (
          <li key={m.id} className="glass-mandat-row text-xs sm:text-base">
            <Link to={`/detail/${m.id}`} className="font-bold text-slate-800 hover:underline">
              {m.marque} {m.modele}
            </Link>
            <div className="glass-muted text-xs sm:text-sm">
              Commission saisie {formatEuro(m.commission_ttc)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
