import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { supabase } from "../supabaseClient";
import ContactSelect from "./mandate/ContactSelect";
import MandatDatesSection from "./mandate/MandatDatesSection";
import CommissionPrixBlock from "./mandate/CommissionPrixBlock";
import PhotoUploadSection from "./mandate/PhotoUploadSection";
import DefautsSection from "./mandate/DefautsSection";
import { preparerDefauts } from "../lib/defauts";
import ChecklistFormSection from "./mandate/ChecklistFormSection";
import VehiculeFormSections, { EquipementsSection, NavSections, BarreEnregistrement, Carte } from "./mandate/VehiculeFormSections";
import { datesPayloadFromForm } from "../lib/mandatDates";
import { applyTarificationChange, tarificationPayload } from "../lib/commissionForm";
import { uploadMandatPhotos } from "../lib/uploadMandatPhotos";
import { saveChecklistResponses } from "../lib/checklist";
import { champsBloquants, champsRecommandes, completude } from "../lib/mandatValidation";

const CLE_BROUILLON = "caractif_mandat_brouillon";
const FORM_VIDE = {
  contact_id: "", marque: "", modele: "", version: "", finition: "", annee: "", kilometrage: "", nb_portes: "", nb_places: "",
  couleur: "", couleur_interieure: "", critair: "", motorisation: "", boite_vitesse: "", energie: "", puissance_fiscale: "", puissance_din: "",
  departement: "", prix_net_vendeur: "", commission_ttc: "", prix_affiche: "",
  pneu_av_g: "", pneu_av_d: "", pneu_ar_g: "", pneu_ar_d: "", pneu_av_g_int: "", pneu_av_d_int: "", pneu_ar_g_int: "", pneu_ar_d_int: "",
  plaquettes_av: "", plaquettes_ar: "", type_distribution: "", annee_distribution: "", huile_moteur: "", fuite_huile: "", embrayage: "", vibrations: "",
  commentaire_test: "", carrosserie: "", interieur: "", entretien: [], garantie: "", photo_url: [], defauts: {}, equipements: [],
  vin: "", immatriculation: "", validation_requise: false, date_signature: "", date_publication: "", date_vente: "",
};
const entier = (v) => (v === "" || v == null ? null : parseInt(String(v), 10));

const lireBrouillon = () => { try { return JSON.parse(localStorage.getItem(CLE_BROUILLON) || "null"); } catch { return null; } };
const ecrireBrouillon = (f) => { try { localStorage.setItem(CLE_BROUILLON, JSON.stringify(f)); } catch { /* stockage indisponible */ } };
const effacerBrouillon = () => { try { localStorage.removeItem(CLE_BROUILLON); } catch { /* ignore */ } };

export default function AddVehicle() {
  const navigate = useNavigate();
  const [form, setForm] = useState(FORM_VIDE);
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [checklistResponses, setChecklistResponses] = useState({});
  const [erreurs, setErreurs] = useState({});
  const [enCours, setEnCours] = useState(false);
  const brouillonPret = useRef(false);

  // Proposer de reprendre un brouillon non terminé.
  useEffect(() => {
    const b = lireBrouillon();
    if (b && (b.marque || b.modele || b.immatriculation || b.prix_net_vendeur)) {
      Swal.fire({
        title: "Reprendre votre saisie ?",
        text: `Un mandat non terminé existe (${[b.marque, b.modele].filter(Boolean).join(" ") || "sans titre"}).`,
        icon: "question", showCancelButton: true, confirmButtonText: "Reprendre", cancelButtonText: "Repartir de zéro", confirmButtonColor: "#20be63",
      }).then((r) => {
        if (r.isConfirmed) setForm({ ...FORM_VIDE, ...b }); else effacerBrouillon();
        brouillonPret.current = true;
      });
    } else brouillonPret.current = true;
  }, []);

  // Sauvegarde automatique du brouillon.
  useEffect(() => {
    if (!brouillonPret.current) return;
    const t = setTimeout(() => { if (form.marque || form.modele || form.immatriculation || form.prix_net_vendeur) ecrireBrouillon(form); }, 800);
    return () => clearTimeout(t);
  }, [form]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setErreurs((er) => (er[name] ? { ...er, [name]: undefined } : er));
    if (name === "prix_net_vendeur" || name === "commission_ttc" || name === "prix_affiche") {
      setForm((prev) => applyTarificationChange(prev, name, value));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const nbPhotos = pendingPhotos.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const manque = champsBloquants(form, { contactRequis: true });
    if (Object.keys(manque).length) {
      setErreurs(manque);
      const premier = Object.keys(manque)[0];
      (document.querySelector(`[name="${premier}"]`) ?? document.getElementById("sec-contact"))?.scrollIntoView({ behavior: "smooth", block: "center" });
      Swal.fire({ icon: "error", title: "Il manque quelques informations", text: Object.values(manque).join(", ") + ".", confirmButtonColor: "#FFD700" });
      return;
    }
    setEnCours(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error("Session expirée, reconnectez-vous.");
      const userId = session.user.id;
      const { data: agentRow } = await supabase.from("agents").select("id").eq("user_id", userId).maybeSingle();

      const hasBgRemoval = pendingPhotos.some((p) => p.removeBackground);
      if (hasBgRemoval) Swal.fire({ title: "Traitement des photos…", html: "Suppression du fond en cours.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
      let uploadedPhotos = [];
      try { uploadedPhotos = await uploadMandatPhotos(pendingPhotos); }
      catch (err) {
        if (hasBgRemoval) Swal.close();
        Swal.fire({ icon: "error", title: "Erreur PhotoRoom", text: err?.message || "Impossible de traiter certaines photos.", confirmButtonColor: "#FFD700" });
        return;
      }
      if (hasBgRemoval) Swal.close();

      let defautsFinal;
      try { defautsFinal = await preparerDefauts(form.defauts); }
      catch (err) {
        Swal.fire({ icon: "error", title: "Photos de défauts", text: err?.message || "Impossible d'envoyer les photos de défauts.", confirmButtonColor: "#FFD700" });
        return;
      }

      const parsed = {
        ...form,
        annee: entier(form.annee), kilometrage: entier(form.kilometrage), nb_portes: entier(form.nb_portes), nb_places: entier(form.nb_places),
        puissance_fiscale: entier(form.puissance_fiscale), puissance_din: entier(form.puissance_din), annee_distribution: entier(form.annee_distribution),
        critair: form.critair || null,
        ...tarificationPayload(form),
        pneu_av_g: entier(form.pneu_av_g), pneu_av_d: entier(form.pneu_av_d), pneu_ar_g: entier(form.pneu_ar_g), pneu_ar_d: entier(form.pneu_ar_d),
        pneu_av_g_int: entier(form.pneu_av_g_int), pneu_av_d_int: entier(form.pneu_av_d_int), pneu_ar_g_int: entier(form.pneu_ar_g_int), pneu_ar_d_int: entier(form.pneu_ar_d_int),
      };
      const { data: inserted, error } = await supabase.from("mandats").insert([{
        ...parsed, photo_url: uploadedPhotos, defauts: defautsFinal, user_id: userId, agent_id: agentRow?.id ?? null,
        ...datesPayloadFromForm({ date_signature: form.date_signature, date_publication: form.date_publication, date_vente: form.date_vente }),
      }]).select("id").single();
      if (error) throw error;

      if (inserted?.id) {
        const { error: cErr } = await saveChecklistResponses(supabase, inserted.id, checklistResponses, userId);
        if (cErr) console.error("Erreur checklist :", cErr.message);
      }
      effacerBrouillon();
      setPendingPhotos([]);
      await Swal.fire({ icon: "success", title: "Mandat créé", text: "Le mandat a bien été ajouté.", confirmButtonColor: "#20be63", timer: 1800 });
      navigate("/dashboard");
    } catch (err) {
      console.error("Erreur lors de la création :", err?.message || err);
      Swal.fire({ icon: "error", title: "Erreur à la création", text: err?.message || "Une erreur est survenue. Vos données sont conservées, réessayez.", confirmButtonColor: "#FFD700" });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="glass-page max-w-5xl mx-auto">
      <h2 className="glass-heading mb-4">Créer un nouveau mandat</h2>
      <NavSections />
      <form onSubmit={handleSubmit}>
        <Carte id="sec-contact" titre="Contact du vendeur">
          <ContactSelect value={form.contact_id} onChange={(id) => { setErreurs((er) => ({ ...er, contact_id: undefined })); setForm((f) => ({ ...f, contact_id: id })); }} />
          {erreurs.contact_id && <p className="mt-2 text-xs text-red-600">Choisissez ou créez le contact du vendeur.</p>}
        </Carte>

        <VehiculeFormSections form={form} setForm={setForm} onChange={handleChange} erreurs={erreurs}>
          <div id="sec-tarif" className="scroll-mt-20">
            <CommissionPrixBlock form={form} onChange={handleChange} />
            <MandatDatesSection
              form={{ date_signature: form.date_signature, date_publication: form.date_publication, date_vente: form.date_vente }}
              onChange={(name, value) => setForm((f) => ({ ...f, [name]: value }))}
            />
          </div>
        </VehiculeFormSections>

        <Carte id="sec-photos" titre="Photos">
          <PhotoUploadSection pendingPhotos={pendingPhotos} onPendingPhotosChange={setPendingPhotos} />
        </Carte>

        <Carte id="sec-defauts" titre="Défauts apparents">
          <DefautsSection value={form.defauts} onChange={(d) => setForm((f) => ({ ...f, defauts: d }))} />
        </Carte>

        <EquipementsSection form={form} setForm={setForm} />

        <Carte id="sec-checklist" titre="Checklist qualité 234 points">
          <ChecklistFormSection responses={checklistResponses} onChange={setChecklistResponses} />
        </Carte>

        <BarreEnregistrement pourcentage={completude(form, nbPhotos)} recommandes={champsRecommandes(form, nbPhotos)} label="Enregistrer le mandat" enCours={enCours} />
      </form>
    </div>
  );
}
