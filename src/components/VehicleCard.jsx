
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
      <div className="flex gap-3 md:flex-col md:gap-3">
        <div className="w-28 shrink-0 self-start aspect-[4/3] md:w-full md:aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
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
            <div className="w-full h-full flex items-center justify-center text-xs glass-muted text-center px-1">Aucune photo</div>
          )}
        </div>

        <div className="space-y-1 min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold leading-snug text-slate-900 break-words">{marque} {modele}</h3>
          <span className="block text-base font-bold text-slate-900 whitespace-nowrap md:hidden">{eur(prix)}</span>
          {item.annee != null && (
            <p className="text-xs glass-muted">{item.annee} · {item.kilometrage?.toLocaleString('fr-FR') ?? '—'} km</p>
          )}
          <div className="text-xs text-slate-600 md:pt-1.5 md:border-t md:border-slate-100 space-y-0.5">
            <p className="truncate">👤 {nom}{telephone ? ` · ${telephone}` : ""}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="glass-commission-chip text-xs py-0.5 px-2 inline-block">Commission TTC : {eur(comTTC)}</span>
        <span className="hidden md:inline text-[15px] font-bold text-slate-900 whitespace-nowrap">{eur(prix)}</span>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <select
            value={item.statut ?? ""}
            onChange={e => onChangeStatus?.(item.id, e.target.value)}
            className="glass-input text-sm md:text-xs !h-9 !min-h-0 !py-0 flex-1 min-w-0"
          >
            {STATI.map(s => (<option key={s} value={s}>{s}</option>))}
          </select>
          <button type="button" aria-label="Modifier" title="Modifier" className="glass-btn-secondary !h-9 !w-9 !min-h-0 !p-0 shrink-0 justify-center" onClick={() => onEdit?.(item)}>
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button type="button" aria-label="Supprimer" title="Supprimer" className="glass-btn-danger !h-9 !w-9 !min-h-0 !p-0 shrink-0 justify-center" onClick={() => onDelete?.(item.id)}>
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <MandatButton item={item} compact />
      </div>
    </article>
  );
}
