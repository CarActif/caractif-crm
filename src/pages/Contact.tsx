import React, { useState, useEffect, useCallback } from 'react';
import { Contact, Mandate, MandateContact } from '../types/contact';
import { useContacts, useMandatesByContact, useLinkMandatesToContact } from '../hooks/useContacts';
import { ContactTable } from '../components/ContactTable';
import { ContactForm } from '../components/ContactForm';
import { ContactDetails } from '../components/ContactDetails';
import { MandateLinkerModal } from '../components/MandateLinkerModal';

const PAGE_SIZE = 20;

export default function ContactPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<any>({});
  const [sort, setSort] = useState<{ field: string; direction: 'asc' | 'desc' }>({ field: 'modifie_le', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editContact, setEditContact] = useState<Contact | null>(null);
  const [showLinker, setShowLinker] = useState(false);
  // Suppression des états pour import/export CSV

  const {
    contacts,
    total,
    loading,
    error,
    fetchContacts,
    setContacts
  } = useContacts({
    search,
    filters,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });
  const [toast, setToast] = useState<{ msg: string; type?: 'success' | 'error' } | null>(null);
  const showToast = (msg: string, type?: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  };

  useEffect(() => {
    fetchContacts();
  }, [search, filters, sort, page]);

  const handleEdit = (contact: Contact) => {
    window.location.href = `/contact/edit/${contact.id}`;
  };
  const handleView = (contact: Contact) => {
    setSelectedContact(contact);
  };
  const handleCloseDetails = () => setSelectedContact(null);
  const handleNewContact = () => {
    window.location.href = '/contact/create';
  };
  const handleCloseForm = () => setShowForm(false);
  const handleLinkMandates = () => setShowLinker(true);
  const handleCloseLinker = () => setShowLinker(false);

  return (
    <div className="glass-page w-full flex flex-col justify-start items-center">
      <div className="glass-page-inner w-full p-2 sm:p-6">
        {/* Header harmonisé */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 mt-2">
          <h1 className="glass-heading text-2xl sm:text-3xl text-center sm:text-left flex-1">
            Carnet de contacts
          </h1>
          <button
            className="glass-btn-primary text-base px-6 py-2 min-w-[180px]"
            onClick={handleNewContact}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nouveau contact
          </button>
        </div>
        {/* Search & Filters harmonisé */}
        <div className="glass-card px-4 py-3 mb-6 flex flex-col sm:flex-row gap-3 items-center w-full">
          <input
            className="glass-input w-full sm:w-[350px] max-w-lg text-base"
            placeholder="Recherche (nom, téléphone, email, société)"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ minWidth: 0 }}
          />
          {/* ...Filtres: type_contact, ville, a_iban, date... */}
          {/* TODO: Add filter components here */}
        </div>
        {/* Table harmonisée dans une card */}
        <div className="glass-card p-4 mb-6">
          <ContactTable
            contacts={contacts}
            setContacts={setContacts}
            loading={loading}
            error={error}
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onPageChange={setPage}
            onSortChange={setSort}
            onEdit={handleEdit}
            onView={handleView}
            fetchContacts={fetchContacts}
            showToast={showToast}
          />
        </div>
        {toast && (
          <div className={`glass-toast ${toast.type === 'error' ? 'bg-red-500/90' : 'bg-emerald-600/90'}`}>{toast.msg}</div>
        )}
        {/* Modals & Drawers */}
        {showForm && (
          <ContactForm
            contact={editContact}
            onClose={handleCloseForm}
            onSaved={() => {
              fetchContacts();
            }}
            setContacts={setContacts}
            showToast={showToast}
          />
        )}
        {selectedContact && (
          <ContactDetails
            contact={selectedContact}
            onClose={handleCloseDetails}
            onEdit={handleEdit}
            onLinkMandates={handleLinkMandates}
          />
        )}
        {showLinker && selectedContact && (
          <MandateLinkerModal
            contact={selectedContact}
            onClose={handleCloseLinker}
            onLinked={fetchContacts}
          />
        )}
      </div>
    </div>
  );
}
