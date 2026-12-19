import { Link } from "react-router-dom";
import { Pencil, Trash2 } from "lucide-react";
import MandatButton from "./MandatButton";

const eur = (n) => Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(n || 0));

const STATI = ["Mandat signé", "Publié", "Sous offre", "Paiement en séquestre", "Vendu", "Livré / garantie activée", "Archivé", "Retiré"];

/** Carte du pipeline : plaque, modèle, vendeur, prix et commission. Sans photo. */
export default function VehicleCard({ item, onChangeStatus, onEdit, onDelete }) {
  if (!item) return null;
  const titre = `${item.marque ?? ""} ${item.modele ?? item.model ?? ""}`.trim() || "Véhicule";
  const nom = item.nom_complet && item.nom_complet !== "Aucun contact" ? item.nom_complet : null;

  const details = [item.annee, item.kilometrage != null ? `${Number(item.kilometrage).toLocaleString("fr-FR")} km` : null, nom].filter(Boolean).join(" · ");

  return (
    <article className="pipe-card pipe-card-compact group">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/detail/${item.id}`} className="min-w-0 font-semibold text-slate-900 leading-snug truncate hover:text-blue-700 transition-colors">
          {titre}
        </Link>
        {item.immatriculation ? <span className="plaque">{item.immatriculation}</span> : null}
      </div>
      <p className="text-xs text-slate-500 mt-1 truncate">{details || "Aucun contact"}</p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-bold text-slate-900 tabular-nums">{eur(item.prix_affiche)}</span>
        <span className="text-xs font-semibold text-emerald-700 tabular-nums" title="Commission TTC">{eur(item.commission_ttc)} com.</span>
      </div>
      <div className="pipe-actions">
        <div className="pipe-actions-inner">
          <div className="flex items-center gap-1.5">
            <select
              value={item.statut ?? ""}
              onChange={(e) => onChangeStatus?.(item.id, e.target.value)}
              className="glass-input text-sm md:text-xs !h-9 !min-h-0 !py-0 flex-1 min-w-0"
              aria-label="Changer l'étape"
            >
              {STATI.map((s) => (<option key={s} value={s}>{s}</option>))}
            </select>
            <button type="button" aria-label="Modifier" title="Modifier" className="icon-btn" onClick={() => onEdit?.(item)}>
              <Pencil className="w-4 h-4" />
            </button>
            <button type="button" aria-label="Supprimer" title="Supprimer" className="icon-btn icon-btn-danger" onClick={() => onDelete?.(item.id)}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-2"><MandatButton item={item} compact /></div>
        </div>
      </div>
    </article>
  );
}
