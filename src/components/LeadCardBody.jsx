import { Phone, Mail, MapPin } from "lucide-react";

/** Corps commun des cartes de demandes (affichage smartphone). */
export default function LeadCardBody({ lead, children }) {
  const secteur = lead.code_postal || lead.departement;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 leading-tight break-words">{lead.prenom} {lead.nom}</p>
          {secteur && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
              <MapPin size={12} /> {secteur}
            </p>
          )}
        </div>
        {children}
      </div>
      <p className="text-sm text-slate-600 break-all">{lead.email}</p>
      <div className="grid grid-cols-2 gap-2">
        <a href={`tel:${lead.telephone}`} className="glass-btn-secondary flex items-center justify-center gap-2 py-2.5 text-sm no-underline">
          <Phone size={15} /> Appeler
        </a>
        <a href={`mailto:${lead.email}`} className="glass-btn-secondary flex items-center justify-center gap-2 py-2.5 text-sm no-underline">
          <Mail size={15} /> Écrire
        </a>
      </div>
    </>
  );
}
