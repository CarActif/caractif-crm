import { Trash2 } from "lucide-react";

const EMPTY_LINE = { km: "", date: "", description: "", prestataire: "" };

export default function EntretienHistoriqueSection({ entries = [], onChange }) {
  const addLine = () => {
    onChange([...entries, { ...EMPTY_LINE }]);
  };

  const updateLine = (index, field, value) => {
    const updated = entries.map((item, i) =>
      i === index ? { ...item, [field]: value } : item,
    );
    onChange(updated);
  };

  const removeLine = (index) => {
    onChange(entries.filter((_, i) => i !== index));
  };

  return (
    <div className="glass-card p-6 mb-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-slate-900">Historique d&apos;entretien</h3>
        <button type="button" onClick={addLine} className="glass-btn-secondary text-sm">
          + Ajouter une ligne
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm glass-muted">Aucune ligne d&apos;entretien. Cliquez sur « Ajouter une ligne ».</p>
      ) : (
        <div className="space-y-4">
          {entries.map((item, index) => (
            <div
              key={index}
              className="rounded-xl border border-white/50 bg-white/40 backdrop-blur-sm p-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1.2fr_1fr_auto] gap-3 items-end">
                <div>
                  <label className="glass-label text-xs">Km</label>
                  <input
                    type="number"
                    placeholder="Kilométrage"
                    value={item.km}
                    onChange={(e) => updateLine(index, "km", e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="glass-label text-xs">Date</label>
                  <input
                    type="date"
                    value={item.date}
                    onChange={(e) => updateLine(index, "date", e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="glass-label text-xs">Description</label>
                  <input
                    type="text"
                    placeholder="Opération effectuée"
                    value={item.description}
                    onChange={(e) => updateLine(index, "description", e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="glass-label text-xs">Prestataire</label>
                  <select
                    value={item.prestataire}
                    onChange={(e) => updateLine(index, "prestataire", e.target.value)}
                    className="glass-input"
                  >
                    <option value="">Prestataire</option>
                    <option value="concessionnaire">Concessionnaire</option>
                    <option value="autre professionnel">Autre professionnel</option>
                    <option value="personnelle">Main d&apos;œuvre personnelle</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  className="glass-btn-danger px-3 py-2 flex items-center gap-1.5 shrink-0"
                  title="Supprimer cette ligne"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Supprimer</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
