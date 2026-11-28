import { useEffect, useRef } from "react";

/**
 * @typedef {{ id: string, file: File, previewUrl: string, removeBackground: boolean }} PendingPhoto
 */

export default function PhotoUploadSection({
  existingUrls = [],
  onExistingUrlsChange,
  pendingPhotos = [],
  onPendingPhotosChange,
}) {
  const pendingRef = useRef(pendingPhotos);
  pendingRef.current = pendingPhotos;

  useEffect(() => {
    return () => {
      pendingRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const newItems = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      removeBackground: false,
    }));

    onPendingPhotosChange([...pendingPhotos, ...newItems]);
    e.target.value = "";
  };

  const removePending = (id) => {
    const item = pendingPhotos.find((p) => p.id === id);
    if (item) URL.revokeObjectURL(item.previewUrl);
    onPendingPhotosChange(pendingPhotos.filter((p) => p.id !== id));
  };

  const toggleRemoveBackground = (id) => {
    onPendingPhotosChange(
      pendingPhotos.map((p) =>
        p.id === id ? { ...p, removeBackground: !p.removeBackground } : p,
      ),
    );
  };

  const removeExisting = (index) => {
    if (!onExistingUrlsChange) return;
    onExistingUrlsChange(existingUrls.filter((_, i) => i !== index));
  };

  const hasExisting = existingUrls.length > 0;
  const hasPending = pendingPhotos.length > 0;

  return (
    <div className="space-y-4">
      <p className="text-sm glass-muted">
        Cochez « Enlever le fond » uniquement sur les photos du véhicule à traiter
        (PhotoRoom). Les autres seront uploadées telles quelles.
      </p>

      {hasExisting && (
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide">
            Photos enregistrées
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {existingUrls.map((url, index) => (
              <div key={`existing-${index}`} className="relative group">
                <img
                  src={url}
                  alt={`Photo enregistrée ${index + 1}`}
                  className="rounded-lg object-cover w-full h-32 border border-slate-200"
                />
                <span className="absolute top-2 left-2 text-[10px] font-semibold bg-slate-800/75 text-white px-2 py-0.5 rounded-full">
                  Enregistrée
                </span>
                {onExistingUrlsChange && (
                  <button
                    type="button"
                    onClick={() => removeExisting(index)}
                    className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1 rounded"
                  >
                    Supprimer
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {hasPending && (
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide">
            Nouvelles photos
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingPhotos.map((item) => (
              <div
                key={item.id}
                className={`relative rounded-xl border p-2 transition-all duration-300 ease-out ${
                  item.removeBackground
                    ? "border-indigo-300/60 bg-indigo-50/40 backdrop-blur-sm"
                    : "border-white/50 bg-white/50 backdrop-blur-sm"
                }`}
              >
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="rounded-md object-cover w-full h-36"
                />
                <p className="text-xs text-slate-500 truncate mt-2 px-1" title={item.file.name}>
                  {item.file.name}
                </p>
                <label className="mt-2 flex items-center gap-2 cursor-pointer select-none px-1">
                  <input
                    type="checkbox"
                    checked={item.removeBackground}
                    onChange={() => toggleRemoveBackground(item.id)}
                    className="checkbox checkbox-sm checkbox-primary"
                  />
                  <span className="text-sm font-medium text-slate-700">Enlever le fond</span>
                </label>
                {item.removeBackground && (
                  <span className="absolute top-3 left-3 text-[10px] font-semibold bg-indigo-600 text-white px-2 py-0.5 rounded-full">
                    PhotoRoom
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removePending(item.id)}
                  className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1 rounded"
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!hasExisting && !hasPending && (
        <p className="text-gray-500">Aucune photo sélectionnée.</p>
      )}

      <input
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileChange}
        className="glass-input file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-indigo-700"
      />
    </div>
  );
}
