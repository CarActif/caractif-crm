
import { Pencil, Trash2 } from "lucide-react";
import MandatButton from "./MandatButton";

const eur = n => Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(n || 0));

export default function VehicleCard({ item, onChangeStatus, onEdit, onDelete }) {
  if (!item) return null;

  const marque = item.marque ?? "";
  const modele = item.modele ?? item.model ?? "";
  const prix = item.prix_affiche;
  const comTTC = item.commission_ttc;
  const nom = item.nom_complet ?? "Aucun contact";
  const telephone = item.telephone ?? "";

  let src = null;
  if (Array.isArray(item.photo_url)) {
    src = item.photo_url.length > 0 ? item.photo_url[0] : null;
  } else if (item.photo_url && String(item.photo_url).length > 3) {
    src = String(item.photo_url);
  }

  const STATI = ["Mandat signé", "Publié", "Sous offre", "Paiement en séquestre", "Vendu", "Livré / garantie activée", "Archivé", "Retiré"];

  return (
    <article className="mandate-card !p-3 !gap-3">
      <div className="w-full aspect-[16/10] rounded-lg overflow-hidden bg-slate-100/70 border-[0.5px] border-slate-200">
        {src ? (
          <img
            src={src}
            alt={`${marque} ${modele}`.trim() || "Véhicule"}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
            onError={e => { e.currentTarget.style.display = 'none'; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs glass-muted">Aucune photo</div>
        )}
      </div>

      <div className="space-y-1.5 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-semibold leading-snug text-slate-900 min-w-0 break-words">{marque} {modele}</h3>
          <span className="text-[15px] font-bold text-slate-900 whitespace-nowrap">{eur(prix)}</span>
        </div>
        {item.annee != null && (
          <p className="text-xs glass-muted">{item.annee} · {item.kilometrage?.toLocaleString('fr-FR') ?? '—'} km</p>
        )}
        <div className="text-xs text-slate-600 pt-1.5 border-t border-slate-100 space-y-0.5">
          <p className="truncate">👤 {nom}</p>
          {telephone && <p>📞 {telephone}</p>}
        </div>
        <span className="glass-commission-chip text-xs py-0.5 px-2 inline-block">Commission TTC : {eur(comTTC)}</span>
      </div>

      <div className="space-y-2">
        <MandatButton item={item} compact />
        <select
          value={item.statut ?? ""}
          onChange={e => onChangeStatus?.(item.id, e.target.value)}
          className="glass-input text-xs py-1.5 w-full min-w-0"
        >
          {STATI.map(s => (<option key={s} value={s}>{s}</option>))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="glass-btn-secondary py-1.5 text-xs justify-center gap-1" onClick={() => onEdit?.(item)}>
            <Pencil className="w-3.5 h-3.5 shrink-0" /><span>Modifier</span>
          </button>
          <button type="button" className="glass-btn-danger py-1.5 text-xs justify-center gap-1" onClick={() => onDelete?.(item.id)}>
            <Trash2 className="w-3.5 h-3.5 shrink-0" /><span>Supprimer</span>
          </button>
        </div>
      </div>
    </article>
  );
}
