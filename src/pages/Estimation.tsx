import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Link2, Sparkles, Search, Plus, Trash2, Printer, Save, Copy, Check, ChevronRight, ChevronLeft, FolderOpen, FilePlus2, ExternalLink } from 'lucide-react';
import { eur } from '../utils/formatEuro';
import { useCurrentAgent } from '../context/CurrentAgentContext';
import {
  FICHE_VIDE, Fiche, Comparable, Point, MIN_COMPARABLES, LIBELLE_NIVEAU,
  calculerValeur, pointsAttention, questionsVendeur, argumentaire, liensRecherche,
} from '../lib/avisValeur';
import {
  lireAnnonce, pointsModele, enPoints, ventesInternes, listerAvis, sauvegarderAvis, supprimerAvis, AvisSauvegarde,
} from '../lib/avisValeurApi';

const ETAPES = ['Annonce', 'Comparables', 'Avis de valeur', 'Préparer l\'appel'];

const fmtPct = (n: number) => `${n > 0 ? '+' : ''}${(Math.round(n * 10) / 10).toString().replace('.', ',')} %`;
const arrondi10 = (n: number) => Math.round(n / 10) * 10;
const aujourdhui = () => new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const numOuNull = (v: string) => (v === '' ? null : Number(v));

function BarreMarche({ min, max, centrale, prix }: { min: number; max: number; centrale: number; prix: number }) {
  const bas = Math.min(min, prix || min);
  const haut = Math.max(max, prix || max);
  const etendue = haut - bas || 1;
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - bas) / etendue) * 100))}%`;
  return (
    <div className="mt-6 mb-2" aria-hidden>
      <div className="est-track">
        <div className="est-plage" style={{ left: pos(min), width: `calc(${pos(max)} - ${pos(min)})` }} />
        <div className="est-mark est-mark-moy" style={{ left: pos(centrale) }}><span>Valeur centrale</span></div>
        {prix > 0 && <div className="est-mark est-mark-prix" style={{ left: pos(prix) }}><span>Prix du vendeur</span></div>}
      </div>
      <div className="flex justify-between text-xs text-slate-500 mt-6">
        <span>{eur(bas)}</span>
        <span>{eur(haut)}</span>
      </div>
    </div>
  );
}

function Champ({ label, children, large }: { label: string; children: React.ReactNode; large?: boolean }) {
  return (
    <label className={`block ${large ? 'col-span-2' : ''}`}>
      <span className="block text-xs font-semibold mb-1 glass-muted">{label}</span>
      {children}
    </label>
  );
}

function BoutonCopier({ texte }: { texte: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="glass-btn-secondary text-xs inline-flex items-center gap-1.5 min-h-[34px] px-3"
      onClick={async () => {
        try { await navigator.clipboard.writeText(texte); setOk(true); setTimeout(() => setOk(false), 1800); } catch { /* ignoré */ }
      }}
    >
      {ok ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {ok ? 'Copié' : 'Copier'}
    </button>
  );
}

export default function Estimation() {
  const { agent } = useCurrentAgent();
  const navigate = useNavigate();
  const [etape, setEtapeBrut] = useState(0);
  const [fiche, setFiche] = useState<Fiche>(FICHE_VIDE);
  const [resumeAnnonce, setResumeAnnonce] = useState('');
  const [texteAnnonce, setTexteAnnonce] = useState('');
  const [comparables, setComparables] = useState<Comparable[]>([]);
  const [pointsIA, setPointsIA] = useState<Point[]>([]);
  const [avisId, setAvisId] = useState<string | undefined>();
  const [questionsFaites, setQuestionsFaites] = useState<Record<number, boolean>>({});
  const [msg, setMsg] = useState<{ type: 'ok' | 'erreur'; texte: string } | null>(null);
  const [occupe, setOccupe] = useState<string>('');
  const [texteComp, setTexteComp] = useState('');
  const [ajout, setAjout] = useState({ libelle: '', annee: '', km: '', prix: '', url: '' });
  const [liste, setListe] = useState<AvisSauvegarde[] | null>(null);

  const setEtape = (v: number | ((e: number) => number)) => { setMsg(null); setEtapeBrut(v); };

  const majFiche = (k: keyof Fiche, v: string) => {
    setFiche(f => {
      if (k === 'annee' || k === 'kilometrage' || k === 'prix') return { ...f, [k]: numOuNull(v) };
      return { ...f, [k]: v };
    });
  };

  const valeur = useMemo(() => calculerValeur(fiche, comparables), [fiche, comparables]);
  const points = useMemo(() => [...pointsAttention(fiche), ...pointsIA], [fiche, pointsIA]);
  const questions = useMemo(() => questionsVendeur(points), [points]);
  const arguments_ = useMemo(() => argumentaire(fiche, valeur), [fiche, valeur]);
  const liens = useMemo(() => liensRecherche(fiche), [fiche]);

  const nomVehicule = `${fiche.marque} ${fiche.modele}`.trim();
  const ficheComplete = !!(fiche.marque && fiche.modele && fiche.annee && fiche.kilometrage != null && fiche.prix);

  const erreur = (e: any) => setMsg({ type: 'erreur', texte: e?.message || String(e) });

  const lire = async () => {
    setOccupe('lire'); setMsg(null);
    try {
      const f = await lireAnnonce(texteAnnonce);
      setFiche(prev => ({
        ...prev,
        marque: f.marque || prev.marque, modele: f.modele || prev.modele, version: f.version || prev.version,
        motorisation: f.motorisation || prev.motorisation, carburant: f.carburant || prev.carburant, boite: f.boite || prev.boite,
        annee: f.annee ?? prev.annee, kilometrage: f.kilometrage ?? prev.kilometrage, prix: f.prix ?? prev.prix, ville: f.ville || prev.ville,
      }));
      setResumeAnnonce(f.resume || '');
      setMsg({ type: 'ok', texte: 'Annonce lue. Vérifiez les champs ci-dessous avant de continuer.' });
    } catch (e) { erreur(e); } finally { setOccupe(''); }
  };

  const lireComparable = async () => {
    setOccupe('comp'); setMsg(null);
    try {
      const f = await lireAnnonce(texteComp);
      if (!f.prix || !f.annee || f.kilometrage == null) throw new Error('Prix, année ou kilométrage introuvable dans le texte : complétez la ligne ci-dessous.');
      setComparables(c => [...c, { id: crypto.randomUUID(), source: 'annonce', libelle: `${f.marque || ''} ${f.modele || ''} ${f.version || ''}`.trim() || 'Annonce', annee: f.annee!, km: f.kilometrage!, prix: f.prix! }]);
      setTexteComp('');
    } catch (e) {
      erreur(e);
    } finally { setOccupe(''); }
  };

  const ajouterManuel = (e: React.FormEvent) => {
    e.preventDefault();
    const annee = Number(ajout.annee), km = Number(ajout.km), prix = Number(ajout.prix);
    if (!annee || !prix || ajout.km === '') return;
    setComparables(c => [...c, { id: crypto.randomUUID(), source: 'annonce', libelle: ajout.libelle || nomVehicule || 'Annonce', annee, km, prix, url: ajout.url || undefined }]);
    setAjout({ libelle: ajout.libelle, annee: '', km: '', prix: '', url: '' });
    setTimeout(() => document.getElementById('c-annee')?.focus(), 0);
  };

  const chargerVentes = async () => {
    setOccupe('ventes'); setMsg(null);
    try {
      const v = await ventesInternes(fiche);
      const nouveaux = v.filter(x => !comparables.some(c => c.id === x.id));
      if (nouveaux.length === 0) setMsg({ type: 'erreur', texte: 'Aucune vente CarActif comparable trouvée pour ce modèle.' });
      else { setComparables(c => [...c, ...nouveaux]); setMsg({ type: 'ok', texte: `${nouveaux.length} vente(s) CarActif ajoutée(s).` }); }
    } catch (e) { erreur(e); } finally { setOccupe(''); }
  };

  const chargerPointsIA = async () => {
    setOccupe('points'); setMsg(null);
    try {
      const p = await pointsModele(fiche);
      setPointsIA(enPoints(p));
      setMsg(p.length ? { type: 'ok', texte: 'Points connus de ce modèle ajoutés (à confirmer).' } : { type: 'erreur', texte: 'Aucun point connu fiable pour ce modèle.' });
    } catch (e) { erreur(e); } finally { setOccupe(''); }
  };

  const enregistrer = async () => {
    if (!agent?.id) return;
    setOccupe('save'); setMsg(null);
    try {
      const id = await sauvegarderAvis({
        id: avisId, agentId: agent.id,
        titre: `${nomVehicule || 'Avis'}${fiche.annee ? ' ' + fiche.annee : ''}`,
        annonceUrl: fiche.annonceUrl,
        donnees: { fiche, comparables, pointsIA, resumeAnnonce },
      });
      setAvisId(id);
      setMsg({ type: 'ok', texte: 'Avis enregistré.' });
    } catch (e) { erreur(e); } finally { setOccupe(''); }
  };

  const versFeuVert = () => navigate('/feux-verts', { state: { avis: {
    avis_id: avisId ?? null, marque: fiche.marque, modele: fiche.modele, version: [fiche.version, fiche.motorisation].filter(Boolean).join(' '),
    annee: fiche.annee ?? '', kilometrage: fiche.kilometrage ?? '', energie: fiche.carburant === 'Électrique' ? 'Electrique' : fiche.carburant, boite: fiche.boite, ville: fiche.ville,
    annonce_url: fiche.annonceUrl, prix_demande: fiche.prix ?? '', valeur_marche: arrondi10(valeur.centrale), valeur_basse: Math.round(valeur.basse), valeur_haute: Math.round(valeur.haute),
    comparables: valeur.ajustes.map(a => ({ libelle: a.libelle, annee: a.annee, km: a.km, prix: a.prix, url: a.url ?? null })),
  } } });

  const ouvrirListe = async () => {
    setMsg(null);
    try { setListe(await listerAvis()); } catch (e) { erreur(e); }
  };

  const charger = (a: AvisSauvegarde) => {
    const d = a.donnees || {};
    setFiche({ ...FICHE_VIDE, ...(d.fiche || {}) });
    setComparables(d.comparables || []);
    setPointsIA(d.pointsIA || []);
    setResumeAnnonce(d.resumeAnnonce || '');
    setAvisId(a.id);
    setQuestionsFaites({});
    setListe(null);
    setEtape(2);
  };

  const nouveau = () => {
    setFiche(FICHE_VIDE); setComparables([]); setPointsIA([]); setResumeAnnonce(''); setTexteAnnonce(''); setAvisId(undefined);
    setQuestionsFaites({}); setMsg(null); setEtape(0); setListe(null);
  };

  const retirer = async (a: AvisSauvegarde) => {
    try { await supprimerAvis(a.id); setListe(l => (l ? l.filter(x => x.id !== a.id) : l)); if (avisId === a.id) setAvisId(undefined); } catch (e) { erreur(e); }
  };

  const verdictInfo = (() => {
    if (valeur.verdict === 'au_marche') return { titre: 'Prix cohérent avec le marché', classe: 'text-emerald-600' };
    if (valeur.verdict === 'au_dessus') return { titre: 'Prix au-dessus du marché', classe: 'text-red-600' };
    if (valeur.verdict === 'en_dessous') return { titre: 'Prix en dessous du marché', classe: 'text-amber-600' };
    return null;
  })();

  const classeNiveau = (n: Point['niveau']) => (n === 'prioritaire' ? 'text-red-600' : n === 'important' ? 'text-amber-600' : 'text-slate-500');

  return (
    <div className="glass-page glass-page-inner max-w-5xl mx-auto space-y-5 avis-ecran">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h1 className="glass-heading">Estimation</h1>
          <p className="glass-muted text-sm mt-1">Préparez votre appel à un vendeur particulier : avis de valeur, points à vérifier, argumentaire.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="glass-btn-secondary text-sm inline-flex items-center gap-1.5 min-h-[40px] px-3" onClick={ouvrirListe}><FolderOpen className="h-4 w-4" /> Mes avis</button>
          <button type="button" className="glass-btn-secondary text-sm inline-flex items-center gap-1.5 min-h-[40px] px-3" onClick={nouveau}><FilePlus2 className="h-4 w-4" /> Nouveau</button>
        </div>
      </div>

      {liste && (
        <section className="glass-card p-4">
          <div className="flex items-center mb-3"><h2 className="font-semibold mr-auto">Mes avis de valeur</h2><button className="glass-btn-secondary text-xs px-3 min-h-[34px]" onClick={() => setListe(null)}>Fermer</button></div>
          {liste.length === 0 ? <p className="glass-muted text-sm">Aucun avis enregistré.</p> : (
            <ul className="space-y-2">
              {liste.map(a => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200/60 p-3">
                  <button type="button" className="text-left mr-auto min-w-0" onClick={() => charger(a)}>
                    <div className="font-semibold truncate">{a.titre || 'Avis sans titre'}</div>
                    <div className="text-xs glass-muted">Modifié le {new Date(a.updated_at).toLocaleDateString('fr-FR')}</div>
                  </button>
                  <button type="button" className="est-suppr" aria-label="Supprimer cet avis" onClick={() => retirer(a)}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <nav className="grid grid-cols-4 gap-1.5" aria-label="Étapes">
        {ETAPES.map((nom, i) => (
          <button key={nom} type="button" onClick={() => setEtape(i)} className={`est-etape ${i === etape ? 'est-etape-actif' : ''}`}>
            <span className="est-etape-num">{i + 1}</span>
            <span className="est-etape-nom">{nom}</span>
          </button>
        ))}
      </nav>

      {msg && (
        <div role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.type === 'ok' ? 'est-msg-ok' : 'est-msg-err'}`}>{msg.texte}</div>
      )}

      {/* 1. Annonce */}
      {etape === 0 && (
        <section className="glass-card p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-semibold text-base mb-1">Collez l'annonce du vendeur</h2>
            <p className="glass-muted text-sm mb-3">Copiez tout le texte de l'annonce (Leboncoin, La Centrale…) : la fiche se remplit toute seule. Vous pouvez aussi tout saisir à la main.</p>
            <textarea className="glass-input w-full rounded-xl p-3 text-sm min-h-[120px]" placeholder="Collez ici le texte de l'annonce" value={texteAnnonce} onChange={e => setTexteAnnonce(e.target.value)} />
            <div className="flex flex-wrap gap-2 mt-2">
              <button type="button" className="glass-btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-4" disabled={texteAnnonce.trim().length < 20 || occupe === 'lire'} onClick={lire}>
                <Sparkles className="h-4 w-4" /> {occupe === 'lire' ? 'Lecture en cours…' : 'Lire l\'annonce'}
              </button>
            </div>
          </div>
          {resumeAnnonce && <p className="text-sm est-stat">Ce que dit l'annonce : {resumeAnnonce}</p>}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Champ label="Marque"><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={fiche.marque} onChange={e => majFiche('marque', e.target.value)} /></Champ>
            <Champ label="Modèle"><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={fiche.modele} onChange={e => majFiche('modele', e.target.value)} /></Champ>
            <Champ label="Année"><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={fiche.annee ?? ''} onChange={e => majFiche('annee', e.target.value)} /></Champ>
            <Champ label="Kilométrage"><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={fiche.kilometrage ?? ''} onChange={e => majFiche('kilometrage', e.target.value)} /></Champ>
            <Champ label="Version" large><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={fiche.version} onChange={e => majFiche('version', e.target.value)} /></Champ>
            <Champ label="Motorisation" large><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" placeholder="ex. 1.5 BlueHDi 130" value={fiche.motorisation} onChange={e => majFiche('motorisation', e.target.value)} /></Champ>
            <Champ label="Carburant">
              <select className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={fiche.carburant} onChange={e => majFiche('carburant', e.target.value)}>
                <option value="">À préciser</option><option>Essence</option><option>Diesel</option><option>Hybride</option><option>Électrique</option><option>GPL</option>
              </select>
            </Champ>
            <Champ label="Boîte">
              <select className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={fiche.boite} onChange={e => majFiche('boite', e.target.value)}>
                <option value="">À préciser</option><option>Manuelle</option><option>Automatique</option>
              </select>
            </Champ>
            <Champ label="Prix demandé par le vendeur (€)"><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={fiche.prix ?? ''} onChange={e => majFiche('prix', e.target.value)} /></Champ>
            <Champ label="Ville"><input className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={fiche.ville} onChange={e => majFiche('ville', e.target.value)} /></Champ>
            <Champ label="Lien de l'annonce" large>
              <div className="flex gap-2">
                <input className="glass-input w-full rounded-lg px-3 py-2 text-sm" placeholder="https://…" value={fiche.annonceUrl} onChange={e => majFiche('annonceUrl', e.target.value)} />
                {/^https?:\/\//.test(fiche.annonceUrl) && <a className="glass-btn-secondary grid place-items-center px-3 rounded-lg" href={fiche.annonceUrl} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir l'annonce"><ExternalLink className="h-4 w-4" /></a>}
              </div>
            </Champ>
          </div>
        </section>
      )}

      {/* 2. Comparables */}
      {etape === 1 && (
        <section className="glass-card p-4 sm:p-5 space-y-5">
          <div>
            <h2 className="font-semibold text-base mb-1">Annonces comparables</h2>
            <p className="glass-muted text-sm">Cherchez 3 à 5 véhicules proches (même modèle, année à 1 an près, kilométrage proche) puis ajoutez-les ici.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {liens.length === 0 ? <span className="text-sm glass-muted">Renseignez la marque et le modèle à l'étape 1 pour ouvrir les recherches.</span> :
              liens.map(l => (
                <a key={l.nom} href={l.url} target="_blank" rel="noopener noreferrer" className="glass-btn-secondary text-sm inline-flex items-center gap-1.5 min-h-[40px] px-3">
                  <Search className="h-4 w-4" /> {l.nom}
                </a>
              ))}
            <button type="button" className="glass-btn-secondary text-sm inline-flex items-center gap-1.5 min-h-[40px] px-3" disabled={!fiche.marque || !fiche.modele || occupe === 'ventes'} onClick={chargerVentes}>
              <Plus className="h-4 w-4" /> Nos ventes du même modèle
            </button>
          </div>
          {liens.length > 0 && <p className="text-xs glass-muted -mt-2">Les recherches s'ouvrent avec des filtres de départ : ajustez-les sur le site si besoin.</p>}

          <div>
            <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="texte-comp">Coller le texte d'une annonce comparable</label>
            <textarea id="texte-comp" className="glass-input w-full rounded-xl p-3 text-sm min-h-[80px]" value={texteComp} onChange={e => setTexteComp(e.target.value)} />
            <button type="button" className="glass-btn-secondary text-sm inline-flex items-center gap-1.5 min-h-[40px] px-3 mt-2" disabled={texteComp.trim().length < 20 || occupe === 'comp'} onClick={lireComparable}>
              <Sparkles className="h-4 w-4" /> {occupe === 'comp' ? 'Lecture en cours…' : 'Lire et ajouter'}
            </button>
          </div>

          <form onSubmit={ajouterManuel} className="grid grid-cols-2 md:grid-cols-[1.4fr_.6fr_.8fr_.8fr_auto] gap-3 items-end" autoComplete="off">
            <div className="col-span-2 md:col-span-1">
              <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="c-lib">Véhicule</label>
              <input id="c-lib" className="glass-input w-full rounded-lg px-3 py-2 text-sm" placeholder={nomVehicule || 'Marque et modèle'} value={ajout.libelle} onChange={e => setAjout(a => ({ ...a, libelle: e.target.value }))} />
            </div>
            <div><label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="c-annee">Année</label><input id="c-annee" className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={ajout.annee} onChange={e => setAjout(a => ({ ...a, annee: e.target.value }))} required /></div>
            <div><label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="c-km">Kilométrage</label><input id="c-km" className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={ajout.km} onChange={e => setAjout(a => ({ ...a, km: e.target.value }))} required /></div>
            <div><label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="c-prix">Prix (€)</label><input id="c-prix" className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={ajout.prix} onChange={e => setAjout(a => ({ ...a, prix: e.target.value }))} required /></div>
            <button type="submit" className="glass-btn-primary min-h-[42px] col-span-2 md:col-span-1 inline-flex items-center justify-center gap-1.5 px-4"><Plus className="h-4 w-4" /> Ajouter</button>
          </form>

          {valeur.ajustes.length > 0 && (
            <ul className="space-y-2">
              {valeur.ajustes.map(a => (
                <li key={a.id} className="rounded-xl border border-slate-200/60 p-3 flex items-start gap-3">
                  <div className="min-w-0 mr-auto">
                    <div className="font-semibold truncate">{a.libelle}</div>
                    <div className="text-xs glass-muted">{a.annee} · {(a.km ?? 0).toLocaleString('fr-FR')} km · {eur(a.prix ?? 0)} · ramené à votre véhicule : <strong>{eur(arrondi10(a.prixAjuste))}</strong></div>
                    {a.peuComparable && <div className="text-xs text-amber-600 mt-1">Écart important d'année ou de kilométrage : à prendre avec prudence.</div>}
                  </div>
                  <button type="button" className="est-suppr" aria-label="Retirer cette annonce" onClick={() => setComparables(c => c.filter(x => x.id !== a.id))}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          {comparables.length > valeur.ajustes.length && <p className="text-xs text-amber-600">Certaines annonces sont ignorées car l'année, le kilométrage ou le prix du véhicule du vendeur manque (étape 1).</p>}
        </section>
      )}

      {/* 3. Avis de valeur */}
      {etape === 2 && (
        <>
          <section className="glass-card p-4 sm:p-5">
            <h2 className="font-semibold text-base mb-3">Avis de valeur</h2>
            {!ficheComplete ? (
              <p className="glass-muted text-sm">Complétez la marque, le modèle, l'année, le kilométrage et le prix du vendeur (étape 1).</p>
            ) : valeur.n === 0 ? (
              <p className="glass-muted text-sm">Ajoutez des annonces comparables (étape 2) : la valeur apparaît ici.</p>
            ) : (
              <>
                {!valeur.fiable && <p className="text-sm text-amber-600 mb-3">Seulement {valeur.n} annonce{valeur.n > 1 ? 's' : ''} : ajoutez-en jusqu'à {MIN_COMPARABLES} au moins pour un avis fiable.</p>}
                <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-8">
                  <div>
                    {verdictInfo && <div className={`text-2xl font-bold ${verdictInfo.classe}`}>{verdictInfo.titre}</div>}
                    <p className="glass-muted text-sm mt-1">{fmtPct(valeur.ecartPct)} par rapport à la valeur centrale ({eur(Math.abs(Math.round(valeur.ecart)))} {valeur.ecart > 0 ? 'de plus' : 'de moins'}).</p>
                  </div>
                  <div className="sm:ml-auto sm:text-right">
                    <div className="text-xs glass-muted">Valeur estimée</div>
                    <div className="text-3xl font-bold">{eur(arrondi10(valeur.centrale))}</div>
                    <div className="text-xs glass-muted">entre {eur(arrondi10(valeur.basse))} et {eur(arrondi10(valeur.haute))}</div>
                  </div>
                </div>
                <BarreMarche min={valeur.basse} max={valeur.haute} centrale={valeur.centrale} prix={fiche.prix ?? 0} />
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-sm">
                  {[['Prix du vendeur', eur(fiche.prix ?? 0)], ['Valeur basse', eur(arrondi10(valeur.basse))], ['Valeur centrale', eur(arrondi10(valeur.centrale))], ['Valeur haute', eur(arrondi10(valeur.haute))]].map(([t, v]) => (
                    <div key={t} className="est-stat"><dt className="text-xs glass-muted">{t}</dt><dd className="font-semibold">{v}</dd></div>
                  ))}
                </dl>
                <p className="text-xs glass-muted mt-4">Valeur centrale = médiane des {valeur.n} annonces comparables, ramenées à l'âge et au kilométrage du véhicule (100 € par 1 000 km, 1 200 € par an). Estimation indicative, pas une expertise.</p>
              </>
            )}
          </section>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="glass-btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-4" disabled={occupe === 'save' || !nomVehicule} onClick={enregistrer}><Save className="h-4 w-4" /> {occupe === 'save' ? 'Enregistrement…' : avisId ? 'Mettre à jour' : 'Enregistrer'}</button>
            <button type="button" className="glass-btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-4" disabled={!valeur.fiable || !ficheComplete} onClick={versFeuVert}><Check className="h-4 w-4" /> Demander le feu vert</button>
            <button type="button" className="glass-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] px-4" disabled={valeur.n === 0} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer ou PDF</button>
          </div>
        </>
      )}

      {/* 4. Préparer l'appel */}
      {etape === 3 && (
        <>
          <section className="glass-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <h2 className="font-semibold text-base mr-auto">Points d'attention pour ce véhicule</h2>
              <button type="button" className="glass-btn-secondary text-sm inline-flex items-center gap-1.5 min-h-[38px] px-3" disabled={!fiche.marque || !fiche.modele || occupe === 'points'} onClick={chargerPointsIA}>
                <Sparkles className="h-4 w-4" /> {occupe === 'points' ? 'Recherche…' : 'Points connus du modèle'}
              </button>
            </div>
            {points.length === 0 ? <p className="glass-muted text-sm">Renseignez l'année et le kilométrage (étape 1).</p> : (
              <ul className="space-y-2.5">
                {points.map(p => (
                  <li key={p.id} className="rounded-xl border border-slate-200/60 p-3">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold uppercase tracking-wide ${classeNiveau(p.niveau)}`}>{LIBELLE_NIVEAU[p.niveau]}</span>
                      {p.origine === 'ia' && <span className="text-xs glass-muted">modèle</span>}
                      <span className="font-semibold">{p.titre}</span>
                    </div>
                    <p className="text-sm glass-muted mt-1">{p.pourquoi}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs glass-muted mt-3">Repères généraux selon l'âge, le kilométrage et le carburant : ils servent à orienter les questions, pas à poser un diagnostic.</p>
          </section>

          <section className="glass-card p-4 sm:p-5">
            <h2 className="font-semibold text-base mb-3">Questions à poser au vendeur</h2>
            <ul className="space-y-2">
              {questions.map((q, i) => (
                <li key={i}>
                  <label className="flex items-start gap-3 text-sm cursor-pointer">
                    <input type="checkbox" className="mt-1" checked={!!questionsFaites[i]} onChange={e => setQuestionsFaites(s => ({ ...s, [i]: e.target.checked }))} />
                    <span className={questionsFaites[i] ? 'line-through opacity-60' : ''}><strong>{q.theme} :</strong> {q.question}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-xs glass-muted mt-3">{Object.values(questionsFaites).filter(Boolean).length} sur {questions.length} posées</p>
          </section>

          <section className="glass-card p-4 sm:p-5">
            <h2 className="font-semibold text-base mb-3">Argumentaire pour proposer le mandat</h2>
            <div className="space-y-3">
              {arguments_.map(a => (
                <div key={a.titre} className="est-stat">
                  <div className="flex items-center gap-2 mb-1"><span className="text-xs font-bold uppercase tracking-wide glass-muted mr-auto">{a.titre}</span><BoutonCopier texte={a.texte} /></div>
                  <p className="text-sm">{a.texte}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="flex justify-between">
        <button type="button" className="glass-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] px-4" disabled={etape === 0} onClick={() => setEtape(e => Math.max(0, e - 1))}><ChevronLeft className="h-4 w-4" /> Précédent</button>
        <button type="button" className="glass-btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-4" disabled={etape === ETAPES.length - 1} onClick={() => setEtape(e => Math.min(ETAPES.length - 1, e + 1))}>Suivant <ChevronRight className="h-4 w-4" /></button>
      </div>

      {createPortal(
      <div className="avis-print" aria-hidden>
        <h1>Avis de valeur</h1>
        <p className="avis-print-sous">{nomVehicule} {fiche.annee ?? ''} · {aujourdhui()}{agent ? ` · ${agent.prenom ?? ''} ${agent.nom ?? ''}` : ''}</p>
        <table className="avis-print-tab">
          <tbody>
            <tr><th>Véhicule</th><td>{nomVehicule} {fiche.version} {fiche.motorisation}</td></tr>
            <tr><th>Année et kilométrage</th><td>{fiche.annee} · {(fiche.kilometrage ?? 0).toLocaleString('fr-FR')} km {fiche.carburant ? `· ${fiche.carburant}` : ''} {fiche.boite ? `· ${fiche.boite}` : ''}</td></tr>
            <tr><th>Prix demandé</th><td>{eur(fiche.prix ?? 0)}</td></tr>
            <tr><th>Valeur estimée</th><td><strong>{eur(arrondi10(valeur.centrale))}</strong> (entre {eur(arrondi10(valeur.basse))} et {eur(arrondi10(valeur.haute))})</td></tr>
            <tr><th>Position du prix</th><td>{verdictInfo?.titre} ({fmtPct(valeur.ecartPct)})</td></tr>
          </tbody>
        </table>
        <h2>Annonces comparables ({valeur.n})</h2>
        <table className="avis-print-tab">
          <thead><tr><th>Véhicule</th><th>Année</th><th>Km</th><th>Prix</th><th>Ramené à ce véhicule</th></tr></thead>
          <tbody>
            {valeur.ajustes.map(a => (<tr key={a.id}><td>{a.libelle}</td><td>{a.annee}</td><td>{(a.km ?? 0).toLocaleString('fr-FR')}</td><td>{eur(a.prix ?? 0)}</td><td>{eur(arrondi10(a.prixAjuste))}</td></tr>))}
          </tbody>
        </table>
        <h2>Points à vérifier</h2>
        <ul>{points.slice(0, 8).map(p => <li key={p.id}><strong>{p.titre}</strong> : {p.pourquoi}</li>)}</ul>
        <p className="avis-print-note">Estimation indicative établie par CarActif à partir d'annonces comparables, sans examen du véhicule. Elle ne constitue pas une expertise.</p>
      </div>
        , document.body)}
    </div>
  );
}
