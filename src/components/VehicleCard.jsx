import { Link } from "react-router-dom";
import { Pencil, Trash2, Phone, User } from "lucide-react";
import MandatButton from "./MandatButton";

const eur = (n) => Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(n || 0));

const STATI = ["Mandat signé", "Publié", "Sous offre", "Paiement en séquestre", "Vendu", "Livré / garantie activée", "Archivé", "Retiré"];

/** Carte du pipeline : plaque, modèle, vendeur, prix et commission. Sans photo. */
export default function VehicleCard({ item, onChangeStatus, onEdit, onDelete }) {
  if (!item) return null;
  const titre = `${item.marque ?? ""} ${item.modele ?? item.model ?? ""}`.trim() || "Véhicule";
  const nom = item.nom_complet && item.nom_complet !== "Aucun contact" ? item.nom_complet : null;

  return (
    <article className="pipe-card group">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/detail/${item.id}`} className="block font-semibold text-slate-900 leading-snug truncate hover:text-blue-700 transition-colors">
            {titre}
          </Link>
          <p className="text-xs text-slate-500 mt-0.5">
            {[item.annee, item.kilometrage != null ? `${Number(item.kilometrage).toLocaleString("fr-FR")} km` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        {item.immatriculation ? <span className="plaque">{item.immatriculation}</span> : null}
      </div>

      <div className="mt-3 space-y-1 text-[13px] text-slate-600">
        <p className="flex items-center gap-2 truncate"><User className="h-3.5 w-3.5 shrink-0 text-slate-400" />{nom ?? <span className="text-slate-400">Aucun contact</span>}</p>
        {item.telephone ? (
          <a href={`tel:${item.telephone}`} className="flex items-center gap-2 truncate hover:text-blue-700"><Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />{item.telephone}</a>
        ) : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Prix</p>
          <p className="text-base font-bold text-slate-900 tabular-nums">{eur(item.prix_affiche)}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Commission TTC</p>
          <p className="text-sm font-semibold text-emerald-700 tabular-nums">{eur(item.commission_ttc)}</p>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5">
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
    </article>
  );
}
