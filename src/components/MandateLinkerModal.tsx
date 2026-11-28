import React from 'react';
import { Contact } from '../types/contact';

export function MandateLinkerModal({
  contact,
  onClose,
  onLinked,
}: {
  contact: Contact;
  onClose: () => void;
  onLinked: () => void;
}) {
  // ...UI for linking mandates...
  return (
    <div className="glass-overlay">
      <div className="glass-modal max-w-lg">
        <div className="text-lg font-bold mb-2 text-slate-900">Associer des mandats</div>
        <div className="text-slate-500 text-center py-8">Lien mandats (à implémenter)</div>
        <div className="flex justify-end gap-2 mt-4">
          <button className="glass-btn-secondary" onClick={onClose}>Annuler</button>
          <button className="glass-btn-primary" onClick={onLinked}>Associer</button>
        </div>
      </div>
    </div>
  );
}
