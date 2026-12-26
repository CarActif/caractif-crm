


import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import CountUp from "@/components/ui/CountUp";
import { supabase } from "../supabaseClient";
import { useMesVehicules } from "@/hooks/useMesVehicules";
import { ListSkeleton } from "@/components/ui/Skeleton";
import VehicleCard from "./VehicleCard";
import { useNavigate } from "react-router-dom";

const STATI = ["Mandat signé","Publié","Sous offre","Paiement en séquestre","Vendu","Livré / garantie activée","Archivé","Retiré"];

export default function VehicleList() {
  const { mandats, setMandats, isPending: loading, error: erreurRequete, refetch } = useMesVehicules();
  const error = erreurRequete ? (erreurRequete.message || "Erreur de chargement") : null;
  const [updating, setUpdating] = useState(false);
  const navigate = useNavigate();

  const [recherche, setRecherche] = useState("");
  const norm = (v) => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s.\-]/g, "");
  const filtres = useMemo(() => {
    const q = norm(recherche);
    if (!q) return mandats || [];
    return (mandats || []).filter((m) =>
      [m.immatriculation, m.vin, m.marque, m.modele, m.version, m.nom_complet, m.telephone, m.statut, m.annee, m.prix_affiche]
        .some((v) => norm(v).includes(q))
    );
  }, [mandats, recherche]);

  const itemsByStatut = STATI.reduce((acc, s) => {
    acc[s] = [];
    return acc;
  }, {});
  filtres.forEach(m => {
    if (STATI.includes(m.statut)) itemsByStatut[m.statut].push(m);
    else itemsByStatut[STATI[0]].push(m);
  });
  const sommeCom = (rows) => rows.reduce((t, r) => t + (Number(r.commission_ttc) || 0), 0);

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
    const { error } = await supabase.from('mandats').delete().eq('id', id);
    if (error) {
      alert(error.code === "23503" ? "Ce mandat contient des documents ou une fiche de conformité : il ne peut pas être supprimé. Passez-le au statut « Archivé »." : "Erreur lors de la suppression");
      return;
    }
    setMandats(mandats => mandats.filter(m => m.id !== id));
  };

  const [voirArchives, setVoirArchives] = useState(false);
  const PRINCIPAUX = STATI.slice(0, 6);
  const colonnes = voirArchives || recherche ? STATI : PRINCIPAUX;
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
            <h1 className="glass-heading">Pipeline de vente</h1>
            <p className="text-sm glass-muted"><CountUp value={mandats.length} /> véhicule{mandats.length > 1 ? "s" : ""} suivis</p>
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Plaque, modèle, nom, téléphone…"
                aria-label="Rechercher dans le pipeline"
                className="!pl-9 !pr-9 w-full"
              />
              {recherche && (
                <button type="button" onClick={() => setRecherche("")} aria-label="Effacer la recherche" className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 grid place-items-center rounded-full text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button type="button" onClick={() => setVoirArchives(v => !v)} className="glass-btn-secondary text-sm shrink-0">
              {voirArchives ? "Masquer" : "Afficher"} archivés{nbArchives ? ` (${nbArchives})` : ""}
            </button>
          </div>
        </div>
        {loading ? (
          <ListSkeleton rows={5} />
        ) : error ? (
          <div className="text-center py-8 space-y-3" role="alert">
            <p className="text-red-600">Impossible de charger les véhicules. {error}</p>
            <button type="button" onClick={() => refetch()} className="glass-btn-secondary text-sm px-3 py-1.5">Réessayer</button>
          </div>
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
                  <span className="flex items-center gap-2 shrink-0">
                    {sommeCom(itemsByStatut[statut]) > 0 && <span className="text-[11px] font-medium text-emerald-700 tabular-nums">{Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(sommeCom(itemsByStatut[statut]))}</span>}
                    <span className="glass-badge">{itemsByStatut[statut]?.length || 0}</span>
                  </span>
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
