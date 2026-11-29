
import React, { useState } from 'react';
import { Contact } from '../types/contact';
import { formatDateShort, formatDateRelative } from '../utils/formatDate';

import { deleteContact } from '../lib/deleteContact';

export function ContactTable({
  contacts,
  setContacts,
  loading,
  error,
  page,
  pageSize,
  total,
  onPageChange,
  onSortChange,
  onEdit,
  onView,
  fetchContacts,
  showToast,
}: {
  contacts: Contact[];
  setContacts: React.Dispatch<React.SetStateAction<Contact[]>>;
  loading: boolean;
  error: string | null;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onSortChange: (sort: { field: string; direction: 'asc' | 'desc' }) => void;
  onEdit: (contact: Contact) => void;
  onView: (contact: Contact) => void;
  fetchContacts: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Mapping type_contact to readable label
  const typeLibelle: Record<string, string> = {
    acheteur: 'Acheteur',
    vendeur: 'Vendeur',
    acheteur_vendeur: 'Acheteur/Vendeur',
    autre: 'Autre',
  };

  // Pagination helpers
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="glass-card p-4 overflow-x-auto w-full">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold text-lg">Contacts</div>
        <button className="glass-btn-secondary text-sm py-1.5 px-3" onClick={fetchContacts} disabled={loading}>
          Rafraîchir
        </button>
      </div>
      {loading ? (
        <div className="py-8 text-center text-gray-400 animate-pulse">Chargement…</div>
      ) : error ? (
        <div className="py-8 text-center text-red-500">
          Erreur de chargement
          <button className="glass-btn-secondary text-sm py-1.5 px-3 ml-2" onClick={fetchContacts}>Réessayer</button>
        </div>
      ) : contacts.length === 0 ? (
        <div className="py-8 text-center text-gray-400">Aucun contact</div>
      ) : (
<>
        <ul className="md:hidden space-y-2">
          {contacts.map((c) => (
            <li key={`m-${c.id}`} className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-slate-900 break-words">{c.nom_complet}</p>
                <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">{typeLibelle[c.type_contact] || c.type_contact}</span>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Téléphone</dt><dd className="text-slate-900">{c.telephone ? <a className="text-blue-700 font-medium" href={`tel:${c.telephone}`}>{c.telephone}</a> : '—'}</dd></div>
                <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Ville</dt><dd className="text-slate-900 break-words">{c.adresse_ville || '—'}</dd></div>
                <div className="min-w-0 col-span-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Email</dt><dd className="text-slate-900 break-all">{c.email || '—'}</dd></div>
                {c.societe ? <div className="min-w-0 col-span-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Société</dt><dd className="text-slate-900 break-words">{c.societe}</dd></div> : null}
              </dl>
              <div className="mt-3 flex items-center gap-2">
                <button className="glass-btn-secondary text-sm py-1.5 px-3 flex-1" onClick={() => onEdit(c)}>Éditer</button>
                <button
                  className="glass-btn-danger text-sm py-1.5 px-3 flex-1"
                  disabled={deletingId === c.id}
                  onClick={async () => {
                    if (!window.confirm('Supprimer ce contact ?')) return;
                    setDeletingId(c.id);
                    const { success, error } = await deleteContact(c.id);
                    setDeletingId(null);
                    if (success) {
                      setContacts(prev => prev.filter(ct => ct.id !== c.id));
                      showToast('Contact supprimé', 'success');
                    } else {
                      if (error === 'Session expirée') {
                        showToast('Session expirée. Veuillez vous reconnecter.', 'error');
                      } else {
                        showToast(error || 'Erreur lors de la suppression', 'error');
                      }
                    }
                  }}
                >
                  {deletingId === c.id ? <span className="loading loading-spinner loading-xs" /> : 'Supprimer'}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <table className="glass-table hidden md:table">
          <thead>
            <tr>
              <th>Nom complet</th>
              <th className="px-2 py-2 text-left">Téléphone</th>
              <th className="px-2 py-2 text-left">Email</th>
              <th className="px-2 py-2 text-left">Société</th>
              <th className="px-2 py-2 text-left">Ville</th>
              <th className="px-2 py-2 text-left">Type</th>
              <th className="px-2 py-2 text-left">Modifié le</th>
              <th className="px-2 py-2 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((c) => (
              <tr key={c.id} className="glass-table-row border-b border-slate-100">
                <td className="px-2 py-2 font-medium">{c.nom_complet}</td>
                <td className="px-2 py-2">{c.telephone || '—'}</td>
                <td className="px-2 py-2">{c.email || '—'}</td>
                <td className="px-2 py-2">{c.societe || '—'}</td>
                <td className="px-2 py-2">{c.adresse_ville || '—'}</td>
                <td className="px-2 py-2">{typeLibelle[c.type_contact] || c.type_contact}</td>
                <td className="px-2 py-2 whitespace-nowrap">
                  <span title={c.modifie_le ? formatDateShort(c.modifie_le) : ''}>
                    {c.modifie_le ? formatDateRelative(c.modifie_le) : '—'}
                  </span>
                </td>
                <td className="px-2 py-2 flex gap-2">
                  <button
                    className="glass-btn-secondary text-xs py-1 px-2"
                    title="Éditer"
                    onClick={() => onEdit(c)}
                  >
                    Éditer
                  </button>
                  <button
                    className="glass-btn-danger text-xs py-1 px-2"
                    title="Supprimer"
                    disabled={deletingId === c.id}
                    onClick={async () => {
                      if (!window.confirm('Supprimer ce contact ?')) return;
                      setDeletingId(c.id);
                      const { success, error } = await deleteContact(c.id);
                      setDeletingId(null);
                      if (success) {
                        setContacts(prev => prev.filter(ct => ct.id !== c.id));
                        showToast('Contact supprimé', 'success');
                      } else {
                        if (error === 'Session expirée') {
                          showToast('Session expirée. Veuillez vous reconnecter.', 'error');
                        } else {
                          showToast(error || 'Erreur lors de la suppression', 'error');
                        }
                      }
                    }}
                  >
                    {deletingId === c.id ? (
                      <span className="loading loading-spinner loading-xs" />
                    ) : (
                      'Supprimer'
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </>
      )}
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button
            className="glass-btn-secondary text-xs py-1 px-2"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1 || loading}
          >
            Précédent
          </button>
          <span className="text-sm">
            Page {page} / {totalPages}
          </span>
          <button
            className="glass-btn-secondary text-xs py-1 px-2"
            onClick={() => onPageChange(page + 1)}
            disabled={page === totalPages || loading}
          >
            Suivant
          </button>
        </div>
      )}
    </div>
  );
}
