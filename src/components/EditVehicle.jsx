import { useEffect, useState } from "react";
import ContactSelect from "./mandate/ContactSelect";
import MandatDatesSection from "./mandate/MandatDatesSection";
import CommissionPrixBlock from "./mandate/CommissionPrixBlock";
import { datesFromMandat, datesPayloadFromForm } from "../lib/mandatDates";
import { applyTarificationChange, tarificationPayload, enrichValidationRequise } from "../lib/commissionForm";
import { uploadMandatPhotos } from "../lib/uploadMandatPhotos";
import PhotoUploadSection from "./mandate/PhotoUploadSection";
import DefautsSection from "./mandate/DefautsSection";
import { preparerDefauts, normaliserDefauts } from "../lib/defauts";
import VehiculeFormSections, { EquipementsSection, NavSections, BarreEnregistrement, Carte } from "./mandate/VehiculeFormSections";
import { champsBloquants, champsRecommandes, completude } from "../lib/mandatValidation";
import ChecklistSection from "./mandate/ChecklistSection";
import { MANDAT_EDIT_SELECT } from "../lib/mandatSelect";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import Swal from "sweetalert2";


export default function EditVehicle() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [erreurs, setErreurs] = useState({});
  const [enCours, setEnCours] = useState(false);
  const [form, setForm] = useState(null);
  const [selectedContact, setSelectedContact] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [pendingPhotos, setPendingPhotos] = useState([]);
  // Valeur de commission telle que chargée depuis la base, pour détecter si
  // le commercial la modifie après une validation gérant déjà accordée.
  const [commissionValideePour, setCommissionValideePour] = useState(null);

  useEffect(() => {
    const fetchMandat = async () => {
      const { data, error } = await supabase
    .from("mandats")
    .select(MANDAT_EDIT_SELECT)
        .eq("id", id)
        .single();

      if (!error && data) {
        const row = enrichValidationRequise(data);
        setForm({
          ...row,
          annee: row.annee ?? "",
          couleur_interieure: row.couleur_interieure || "",
          defauts: normaliserDefauts(row.defauts),
          vin: row.vin || "",
          immatriculation: row.immatriculation || "",
          ...datesFromMandat(row),
        });
        // Seulement si déjà validée : sinon rien à invalider en cas de changement.
        setCommissionValideePour(data.validated_at ? data.commission_ttc : undefined);
      }
    };

    fetchMandat();
  }, [id]);

  if (!form) return <p>Chargement…</p>;

  // Affiche le contact sélectionné si présent
  const contactSelected = selectedContact || null;

  // Menus déroulants numériques
  const nbPortes = [2, 3, 4, 5];
  const nbPlaces = Array.from({ length: 9 }, (_, i) => i + 1);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setErreurs((er) => (er[name] ? { ...er, [name]: undefined } : er));
    if (
      name === "prix_net_vendeur" ||
      name === "commission_ttc" ||
      name === "prix_affiche"
    ) {
      setForm((prev) => applyTarificationChange(prev, name, value));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const manque = champsBloquants(form, { contactRequis: false });
    if (Object.keys(manque).length) {
      setErreurs(manque);
      document.querySelector(`[name="${Object.keys(manque)[0]}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      Swal.fire({ icon: "error", title: "Il manque quelques informations", text: Object.values(manque).join(", ") + ".", confirmButtonColor: "#FFD700" });
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    let photoUrls = form.photo_url || [];

    const hasBgRemoval = pendingPhotos.some((p) => p.removeBackground);
    if (hasBgRemoval) {
      Swal.fire({
        title: "Traitement des photos…",
        html: "Suppression du fond en cours pour les images sélectionnées.",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });
    }

    let uploadedPhotos = [];
    try {
      uploadedPhotos = await uploadMandatPhotos(pendingPhotos);
    } catch (err) {
      if (hasBgRemoval) Swal.close();
      Swal.fire({
        icon: "error",
        title: "Erreur PhotoRoom",
        text: err?.message || "Impossible de traiter certaines photos.",
        confirmButtonColor: "#FFD700",
      });
      return;
    }
    if (hasBgRemoval) Swal.close();

    // Si de nouvelles photos ont été uploadées, on les ajoute aux existantes
    if (uploadedPhotos && uploadedPhotos.length > 0) {
      photoUrls = [...photoUrls, ...uploadedPhotos];
      setPendingPhotos([]);
    }

    let defautsFinal;
    try { defautsFinal = await preparerDefauts(form.defauts); }
    catch (err) {
      Swal.fire({ icon: "error", title: "Photos de défauts", text: err?.message || "Impossible d'envoyer les photos de défauts.", confirmButtonColor: "#FFD700" });
      return;
    }

    // On retire les clés non persistées de l'objet envoyé à Supabase
    const { contacts, id: _id, ...formSansContacts } = form;

    const tarification = tarificationPayload(form);

    // Une validation gérant déjà accordée ne vaut que pour LE montant qui a
    // été validé. Si le commercial rechange la commission (et qu'elle reste
    // hors barème), il faut repasser par une nouvelle validation.
    const commissionRevalidee =
      commissionValideePour !== undefined &&
      tarification.commission_ttc !== commissionValideePour;
    const resetValidation = tarification.validation_requise && commissionRevalidee;

    setEnCours(true);
    const { error } = await supabase
      .from("mandats")
      .update({
        ...formSansContacts,
        photo_url: photoUrls,
        defauts: defautsFinal,
        annee: form.annee ? parseInt(String(form.annee), 10) : null,
        kilometrage: form.kilometrage ? parseInt(String(form.kilometrage), 10) : null,
        nb_portes: form.nb_portes ? parseInt(String(form.nb_portes), 10) : null,
        nb_places: form.nb_places ? parseInt(String(form.nb_places), 10) : null,
        puissance_fiscale: form.puissance_fiscale ? parseInt(String(form.puissance_fiscale), 10) : null,
        puissance_din: form.puissance_din ? parseInt(String(form.puissance_din), 10) : null,
        annee_distribution: form.annee_distribution ? parseInt(String(form.annee_distribution), 10) : null,
        critair: form.critair ? form.critair : null,
        ...tarification,
        ...(resetValidation ? { validated_by: null, validated_at: null } : {}),
        // user_id volontairement absent : la propriété d'un mandat se fixe
        // à la création (AddVehicle) et ne doit jamais changer à l'édition,
        // même si c'est un gérant ou un autre agent qui enregistre.
        vin: form.vin,
        immatriculation: form.immatriculation,
        ...datesPayloadFromForm({
          date_signature: form.date_signature,
          date_publication: form.date_publication,
          date_vente: form.date_vente,
        }),
      })
      .eq("id", id);

    setEnCours(false);
    if (!error) {
      Swal.fire({
        icon: 'success',
        title: 'Mandat modifié avec succès',
        text: 'Les modifications ont bien été enregistrées.',
        confirmButtonColor: '#20be63'
      }).then(() => {
        navigate("/dashboard");
      });
    } else {
      console.error('Erreur lors de la modification :', error.message);
      Swal.fire({
        icon: 'error',
        title: 'Erreur à la modification',
        text: 'Une erreur est survenue. Veuillez réessayer.',
        confirmButtonColor: '#FFD700'
      });
    }
  };



  const nbPhotos = (form.photo_url?.length ?? 0) + pendingPhotos.length;

  return (
    <div className="glass-page max-w-5xl mx-auto">
      <h2 className="glass-heading mb-4">Modifier le mandat</h2>
      <NavSections />
      <form onSubmit={handleSubmit}>
        <Carte id="sec-contact" titre="Contact du vendeur">
          <ContactSelect
            masquerSelection
            value={form.contact_id || ""}
            onChange={(cid, c) => { setForm((f) => ({ ...f, contact_id: cid })); setSelectedContact(c); }}
          />
          <div className="mt-3 rounded bg-blue-50 p-2 text-sm">
            <span className="font-semibold">Contact lié :</span>{" "}
            {contactSelected ? contactSelected.nom_complet : form.contacts?.nom_complet || (form.contact_id ? form.contact_id : "Aucun")}
            {contactSelected && <span className="text-gray-500"> {contactSelected.telephone} {contactSelected.email} {contactSelected.societe}</span>}
          </div>
        </Carte>

        <VehiculeFormSections form={form} setForm={setForm} onChange={handleChange} erreurs={erreurs} mandatId={id}>
          <div id="sec-tarif" className="scroll-mt-20">
            <CommissionPrixBlock form={form} onChange={handleChange} />
            <MandatDatesSection
              form={{ date_signature: form.date_signature ?? "", date_publication: form.date_publication ?? "", date_vente: form.date_vente ?? "" }}
              onChange={(name, value) => setForm((f) => ({ ...f, [name]: value }))}
            />
          </div>
        </VehiculeFormSections>

        <Carte id="sec-photos" titre="Photos">
          <PhotoUploadSection
            existingUrls={form.photo_url || []}
            onExistingUrlsChange={(urls) => setForm((prev) => ({ ...prev, photo_url: urls }))}
            pendingPhotos={pendingPhotos}
            onPendingPhotosChange={setPendingPhotos}
          />
        </Carte>

        <Carte id="sec-defauts" titre="Défauts apparents">
          <DefautsSection value={form.defauts} onChange={(d) => setForm((f) => ({ ...f, defauts: d }))} />
        </Carte>

        <EquipementsSection form={form} setForm={setForm} />

        <BarreEnregistrement pourcentage={completude(form, nbPhotos)} recommandes={champsRecommandes(form, nbPhotos)} label="Enregistrer les modifications" enCours={enCours} />
      </form>

      {/* Checklist qualité : enregistrée indépendamment du bouton ci-dessus */}
      <ChecklistSection mandatId={id} vehicle={form} />
    </div>
  );
}
