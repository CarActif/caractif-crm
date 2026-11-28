import type { MandatDatesForm } from '../types/mandat';

/** Valeur pour <input type="date" /> depuis ISO / timestamptz. */
export function toDateInputValue(value?: string | null): string {
  if (!value) return '';
  return String(value).slice(0, 10);
}

/** Envoie null si vide — format YYYY-MM-DD pour Supabase (date / timestamptz). */
export function toNullableDateField(value?: string | null): string | null {
  if (!value || !String(value).trim()) return null;
  return String(value).trim().slice(0, 10);
}

export function formatDateFr(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function datesFromMandat(row: {
  date_signature?: string | null;
  date_publication?: string | null;
  date_vente?: string | null;
}): MandatDatesForm {
  return {
    date_signature: toDateInputValue(row.date_signature),
    date_publication: toDateInputValue(row.date_publication),
    date_vente: toDateInputValue(row.date_vente),
  };
}

export function datesPayloadFromForm(form: MandatDatesForm) {
  return {
    date_signature: toNullableDateField(form.date_signature),
    date_publication: toNullableDateField(form.date_publication),
    date_vente: toNullableDateField(form.date_vente),
  };
}

/** Filtre facturation : date_vente dans [start, end) (end exclusive). */
export function isDateVenteInPeriod(
  dateVente: string | null | undefined,
  startDate: string,
  endDate: string
): boolean {
  if (!dateVente) return false;
  const d = String(dateVente).slice(0, 10);
  return d >= startDate && d < endDate;
}
