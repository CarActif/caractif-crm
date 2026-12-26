import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "../supabaseClient";
import {
  getCommissionRecommandeeTtc,
  calculerPaieCommercialeDepuisSaisieTtc,
  calculerMargeTtc,
  doitValiderCommission,
} from "../lib/commission";
import { formatDateFr } from "../lib/mandatDates";
import ChecklistSection from "./mandate/ChecklistSection";
import ConformiteSection from "./mandate/ConformiteSection";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

export default function VehicleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isGerant } = useCurrentAgent();
  const [vehicle, setVehicle] = useState(null);
  const [agent, setAgent] = useState(null);

  useEffect(() => {
    const fetchVehicle = async () => {
      const { data, error } = await supabase
        .from("mandats")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        console.error("Erreur :", error.message);
      } else {
        setVehicle(data);
        if (data.agent_id) {
          const { data: agentData } = await supabase
            .from("agents")
            .select("id, prenom, nom, statut_contrat")
            .eq("id", data.agent_id)
            .maybeSingle();
          setAgent(agentData ?? null);
        }
      }
    };

    fetchVehicle();
  }, [id]);

  if (!vehicle) {
    return <div className="text-center mt-10 text-gray-600">Chargement…</div>;
  }

  const photos = Array.isArray(vehicle.photo_url)
    ? vehicle.photo_url
    : vehicle.photo_url
      ? [vehicle.photo_url]
      : [];

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h2 className="glass-heading mb-2">
        {vehicle.marque} {vehicle.modele}
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Statut : <span className="font-medium">{vehicle.statut ?? "—"}</span>
        {isGerant && agent && (
          <>
            {" · "}Commercial :{" "}
            <Link to={`/gerant/mandats?agent=${agent.id}`} className="font-medium text-blue-600 hover:underline">
              {agent.prenom} {agent.nom}
            </Link>
          </>
        )}
      </p>

      <section className="glass-card p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4 text-[#2E7D32]">
          Historique du mandat
        </h3>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-card p-4">
            <dt className="text-xs uppercase tracking-wide text-gray-500 mb-1">
              Signature
            </dt>
            <dd className="text-base font-semibold text-slate-800">
              {formatDateFr(vehicle.date_signature)}
            </dd>
          </div>
          <div className="glass-card p-4">
            <dt className="text-xs uppercase tracking-wide text-gray-500 mb-1">
              Publication
            </dt>
            <dd className="text-base font-semibold text-slate-800">
              {formatDateFr(vehicle.date_publication)}
            </dd>
          </div>
          <div className="glass-card p-4">
            <dt className="text-xs uppercase tracking-wide text-gray-500 mb-1">
              Vente
            </dt>
            <dd className="text-base font-semibold text-slate-800">
              {formatDateFr(vehicle.date_vente)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="glass-card p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4">Véhicule</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <p><strong>Version :</strong> {vehicle.version ?? "—"}</p>
          <p><strong>Finition :</strong> {vehicle.finition ?? "—"}</p>
          <p><strong>Année :</strong> {vehicle.annee ?? "—"}</p>
          <p><strong>Kilométrage :</strong> {vehicle.kilometrage ?? "—"} km</p>
          <p><strong>Couleur :</strong> {vehicle.couleur ?? "—"}</p>
          <p><strong>Département :</strong> {vehicle.departement ?? "—"}</p>
          <p><strong>Prix net vendeur TTC :</strong> {vehicle.prix_net_vendeur ?? "—"} €</p>
          <p><strong>Commission totale TTC :</strong> {vehicle.commission_ttc ?? "—"} €</p>
          {vehicle.commission_ttc != null && (
            <>
              <p>
                <strong>Base HT :</strong>{" "}
                {calculerPaieCommercialeDepuisSaisieTtc(vehicle.commission_ttc).baseHt.toLocaleString("fr-FR")} €
              </p>
              <p>
                <strong>Commission commerciale (brut) :</strong>{" "}
                {calculerPaieCommercialeDepuisSaisieTtc(vehicle.commission_ttc).total.toLocaleString("fr-FR")} €
              </p>
            </>
          )}
          <p>
            <strong>Commission recommandée (TTC) :</strong>{" "}
            {getCommissionRecommandeeTtc(vehicle.prix_net_vendeur).toLocaleString("fr-FR")} €
          </p>
          <p><strong>Prix affiché TTC :</strong> {vehicle.prix_affiche ?? "—"} €</p>
          <p>
            <strong>Marge TTC :</strong>{" "}
            {calculerMargeTtc(vehicle.prix_affiche, vehicle.prix_net_vendeur).toLocaleString("fr-FR")} €
          </p>
          {(vehicle.validation_requise ||
            doitValiderCommission(
              vehicle.prix_net_vendeur,
              vehicle.commission_ttc
            )) && (
            vehicle.validated_at ? (
              <p className="text-emerald-800 bg-emerald-50 rounded px-2 py-1 col-span-2">
                Commission hors barème — validée par le gérant le {formatDateFr(vehicle.validated_at)}.
              </p>
            ) : (
              <p className="text-amber-800 bg-amber-50 rounded px-2 py-1 col-span-2">
                Validation requise : la commission diffère du barème — en attente de validation par le gérant.
              </p>
            )
          )}
        </div>
      </section>

      <ChecklistSection mandatId={id} vehicle={vehicle} />

      <ConformiteSection mandatId={id} agentId={vehicle.agent_id} />

      {photos.length > 0 && (
        <section className="glass-card p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">Photos</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {photos.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`Photo ${i + 1}`}
                className="rounded-lg object-cover w-full h-32"
              />
            ))}
          </div>
        </section>
      )}

      <div className="flex gap-3">
        <Link
          to={`/edit/${id}`}
          className="glass-btn-primary"
        >
          Modifier
        </Link>
        <Link
          to={`/messagerie?mandat=${id}`}
          className="glass-btn-secondary"
        >
          Discuter de ce véhicule
        </Link>
        <button
          type="button"
          onClick={() => navigate("/list")}
          className="glass-btn-secondary"
        >
          ← Retour aux mandats
        </button>
      </div>
    </div>
  );
}
