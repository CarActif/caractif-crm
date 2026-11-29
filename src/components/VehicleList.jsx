


import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";
import { fetchMesVehicules } from "../lib/fetchMesVehicules";
import VehicleCard from "./VehicleCard";
import { useNavigate } from "react-router-dom";

const STATI = ["Mandat signé","Publié","Sous offre","Paiement en séquestre","Vendu","Livré / garantie activée","Archivé","Retiré"];

export default function VehicleList() {
  const [mandats, setMandats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMandats = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchMesVehicules();
        setMandats(data || []);
      } catch (e) {
        setError(e.message || "Erreur de chargement");
      }
      setLoading(false);
    };
    fetchMandats();
  }, []);

  const itemsByStatut = STATI.reduce((acc, s) => {
    acc[s] = [];
    return acc;
  }, {});
  (mandats || []).forEach(m => {
    if (STATI.includes(m.statut)) itemsByStatut[m.statut].push(m);
    else itemsByStatut[STATI[0]].push(m);
  });

  const handleStatus = async (id, value) => {
    const old = mandats.find(m => m.id === id);
    const bloque = ["Publié", "Sous offre", "Vendu"];
    if (bloque.includes(value) && old?.validation_requise && !old?.validated_at) {
      alert(
        `Impossible de passer ce mandat en "${value}" : la commission diffère du barème et doit d'abord être validée par le gérant.`
      );
      return;
    }
    setUpdating(id);
    setMandats(mandats => mandats.map(m => m.id === id ? { ...m, statut: value } : m));
    const { error } = await supabase.from('mandats').update({ statut: value }).eq('id', id);
    if (error) {
      setMandats(mandats => mandats.map(m => m.id === id ? { ...m, statut: old.statut } : m));
      alert("Erreur de mise à jour du statut");
    }
    setUpdating(false);
  };

  const handleEdit = (item) => {
    navigate(`/edit/${item.id}`);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Supprimer ce véhicule ?")) return;
    setMandats(mandats => mandats.filter(m => m.id !== id));
    const { error } = await supabase.from('mandats').delete().eq('id', id);
    if (error) {
      alert("Erreur lors de la suppression");
    }
  };

  const [voirArchives, setVoirArchives] = useState(false);
  const PRINCIPAUX = STATI.slice(0, 6);
  const colonnes = voirArchives ? STATI : PRINCIPAUX;
  const nbArchives = (itemsByStatut["Archivé"]?.length || 0) + (itemsByStatut["Retiré"]?.length || 0);
  const POINT = {
    "Mandat signé": "bg-slate-400", "Publié": "bg-blue-500", "Sous offre": "bg-amber-500",
    "Paiement en séquestre": "bg-violet-500", "Vendu": "bg-emerald-500", "Livré / garantie activée": "bg-teal-500",
    "Archivé": "bg-slate-300", "Retiré": "bg-red-400",
  };

  const [choix, setChoix] = useState(null);
  const statutMobile = colonnes.includes(choix) ? choix : (colonnes.find(c => itemsByStatut[c].length > 0) || colonnes[0]);

  return (
    <div className="glass-page">
      <div className="md:px-6 py-4 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="glass-heading">Mes mandats</h1>
            <p className="text-sm glass-muted">{mandats.length} véhicule{mandats.length > 1 ? "s" : ""}<span className="hidden md:inline"> · glisse horizontalement pour voir toutes les étapes</span></p>
          </div>
          <button type="button" onClick={() => setVoirArchives(v => !v)} className="glass-btn-secondary text-sm px-3 py-1.5">
            {voirArchives ? "Masquer" : "Afficher"} archivés / retirés{nbArchives ? ` (${nbArchives})` : ""}
          </button>
        </div>
        {loading ? (
          <div className="text-gray-400 italic text-center py-8">Chargement…</div>
        ) : error ? (
          <div className="text-red-500 italic text-center py-8">Erreur : {error}</div>
        ) : (
          <>
          {/* Téléphone : une étape à la fois, liste verticale */}
          <div className="md:hidden space-y-3">
            <div className="sticky z-20 -mx-3.5 px-3.5 py-2 bg-[#eff4fa]/95 backdrop-blur" style={{ top: "var(--topbar-h, 0px)" }}>
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {colonnes.map(statut => {
                  const actif = statut === statutMobile;
                  return (
                    <button
                      key={statut}
                      type="button"
                      onClick={() => setChoix(statut)}
                      aria-pressed={actif}
                      className={`shrink-0 inline-flex items-center gap-2 rounded-full px-3.5 h-11 text-sm font-medium border ${actif ? "bg-slate-900 text-white border-slate-900 shadow" : "bg-white text-slate-700 border-slate-300"}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${POINT[statut]}`} />
                      {statut}
                      <span className={`min-w-6 h-6 px-1.5 rounded-full text-xs font-semibold grid place-items-center ${actif ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>{itemsByStatut[statut]?.length || 0}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {itemsByStatut[statutMobile].length === 0 ? (
                <div className="text-sm glass-muted text-center py-10 border border-dashed border-slate-300 rounded-2xl bg-white">Aucun véhicule</div>
              ) : (
                itemsByStatut[statutMobile].map(m => (
                  <VehicleCard key={m.id} item={m} onChangeStatus={handleStatus} onEdit={handleEdit} onDelete={handleDelete} />
                ))
              )}
            </div>
          </div>

          <div className="hidden md:flex gap-4 overflow-x-auto pb-4 items-start snap-x">
            {colonnes.map(statut => (
              <section key={statut} className="mandate-column !w-[310px] shrink-0 snap-start max-h-[calc(100dvh-11rem)]">
                <header className="sticky top-0 z-10">
                  <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2 min-w-0">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${POINT[statut]}`} />
                    <span className="truncate">{statut}</span>
                  </h3>
                  <span className="glass-badge shrink-0">{itemsByStatut[statut]?.length || 0}</span>
                </header>
                <div className="flex flex-col gap-3 flex-1 overflow-y-auto pr-1">
                  {itemsByStatut[statut].length === 0 ? (
                    <div className="text-sm glass-muted text-center py-6 border border-dashed border-slate-200 rounded-xl">Aucun véhicule</div>
                  ) : (
                    itemsByStatut[statut].map(m => (
                      <VehicleCard
                        key={m.id}
                        item={m}
                        onChangeStatus={handleStatus}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                      />
                    ))
                  )}
                </div>
              </section>
            ))}
          </div>
          </>
        )}
      </div>
    </div>
  );
}
