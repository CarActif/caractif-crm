import React from 'react';
import { Contact } from '../types/contact';

export function ContactDetails({
  contact,
  onClose,
  onEdit,
  onLinkMandates,
}: {
  contact: Contact;
  onClose: () => void;
  onEdit: (contact: Contact) => void;
  onLinkMandates: () => void;
}) {
  // ...UI for details, mandates, actions...
  return (
    <div className="glass-overlay items-end md:items-center">
      <div className="glass-modal rounded-t-2xl md:rounded-2xl max-w-xl md:max-w-lg">
        <div className="flex justify-between items-center mb-2">
          <div className="text-lg font-bold text-slate-900">{contact.nom_complet}</div>
          <button className="glass-btn-secondary text-sm py-1.5 px-3" onClick={onClose}>Fermer</button>
        </div>
        <div className="text-slate-500 text-center py-8">Fiche contact (à implémenter)</div>
        <div className="flex justify-end gap-2 mt-4">
          <button className="glass-btn-secondary" onClick={() => onEdit(contact)}>Éditer</button>
          <button className="glass-btn-primary" onClick={onLinkMandates}>Lier à un mandat</button>
        </div>
      </div>
    </div>
  );
}
