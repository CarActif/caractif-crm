/**
 * @param {{ form: import('../../types/mandat').MandatDatesForm, onChange: (field: string, value: string) => void }} props
 */
export default function MandatDatesSection({ form, onChange }) {
  const fields = [
    { name: 'date_signature', label: 'Date de signature du mandat' },
    { name: 'date_publication', label: 'Date de publication (mise en ligne)' },
    { name: 'date_vente', label: 'Date de vente' },
  ];

  return (
    <div className="glass-card p-6 mb-6">
      <h3 className="text-lg font-semibold mb-4 text-slate-800">Dates clés du mandat</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {fields.map(({ name, label }) => (
          <div key={name}>
            <label htmlFor={name} className="glass-label">
              {label}
            </label>
            <input
              id={name}
              name={name}
              type="date"
              value={form[name] ?? ''}
              onChange={(e) => onChange(name, e.target.value)}
              className="glass-input"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
