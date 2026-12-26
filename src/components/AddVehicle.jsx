import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { etatFeu } from "../lib/feuxVerts";
import { useCurrentAgent } from "../context/CurrentAgentContext";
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
  vin: "", immatriculation: "", validation_requise: false, date_signature: "", date_publication: "", date_vente: "", feu_vert_id: "",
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
  const { agent } = useCurrentAgent();
  const [params] = useSearchParams();
  const feuId = params.get("feu");
  const [feux, setFeux] = useState(null); // feux verts encore valables
  const [obligatoire, setObligatoire] = useState(null);

  useEffect(() => {
    if (!agent?.id) return;
    (async () => {
      const [r, f] = await Promise.all([
        supabase.rpc("prix_a_valider", { p_agent: agent.id }),
        supabase.from("feux_verts").select("*").eq("agent_id", agent.id).eq("statut", "valide").order("created_at", { ascending: false }),
      ]);
      setObligatoire(r.data !== false);
      setFeux((f.data ?? []).filter((x) => etatFeu(x) === "valide"));
    })();
  }, [agent?.id]);

  const feu = (feux ?? []).find((f) => f.id === form.feu_vert_id) ?? null;

  // Ouvert depuis un feu vert : la fiche est préremplie.
  useEffect(() => {
    const f = feuId && (feux ?? []).find((x) => x.id === feuId);
    if (!f) return;
    setForm((p) => (p.feu_vert_id === f.id ? p : applyTarificationChange({
      ...FORM_VIDE, feu_vert_id: f.id, marque: f.marque, modele: f.modele, version: f.version ?? "", annee: f.annee ?? "", kilometrage: f.kilometrage ?? "",
      energie: f.energie ?? "", boite_vitesse: f.boite ?? "", motorisation: f.motorisation ?? "", finition: f.finition ?? "",
      puissance_din: f.puissance_din ?? "", puissance_fiscale: f.puissance_fiscale ?? "", ...(f.motorisation ? { version: f.motorisation } : {}),
    }, "prix_net_vendeur", String(f.prix_net_max))));
  }, [feuId, feux]);

  // Proposer de reprendre un brouillon non terminé.
  useEffect(() => {
    const b = lireBrouillon();
    if (feuId && b?.feu_vert_id !== feuId) { brouillonPret.current = true; return; }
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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (feu && obligatoire && Number(form.prix_net_vendeur) > feu.prix_net_max) {
      Swal.fire({ icon: "error", title: "Prix trop élevé", text: `Le prix net vendeur maximum autorisé est de ${feu.prix_net_max.toLocaleString("fr-FR")} €. Demandez un nouveau feu vert.`, confirmButtonColor: "#FFD700" });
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
        critair: form.critair || null, feu_vert_id: form.feu_vert_id || null,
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

  if (feux && obligatoire && !feu) {
    return (
      <div className="glass-page max-w-3xl mx-auto space-y-4">
        <h2 className="glass-heading">Créer un nouveau mandat</h2>
        <div className="glass-card p-5 space-y-3 text-sm">
          <p>Le prix doit être validé avant le mandat. Faites une estimation, demandez le feu vert, puis revenez ici.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/estimation" className="glass-btn-primary">Faire une estimation</Link>
            <Link to="/feux-verts" className="glass-btn-secondary">Voir mes demandes</Link>
          </div>
        </div>
        {feux.length > 0 && (
          <div className="glass-card p-5 text-sm">
            <h3 className="font-semibold mb-2">Vos feux verts valables</h3>
            {feux.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{f.marque} {f.modele} {f.annee} : {f.prix_net_max.toLocaleString("fr-FR")} € net maximum</span>
                <Link to={`/add?feu=${f.id}`} className="glass-btn-primary">Créer le mandat</Link>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="glass-page max-w-6xl mx-auto">
      <h2 className="glass-heading mb-4">Créer un nouveau mandat</h2>
      {feu && <p className="est-msg-ok rounded-lg p-3 text-sm mb-4">Feu vert : <strong>{feu.prix_net_max.toLocaleString("fr-FR")} € net vendeur maximum</strong> pour {feu.marque} {feu.modele}, jusqu'au {new Date(feu.expire_le).toLocaleDateString("fr-FR")}. Ne changez ni la marque ni le modèle.</p>}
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
