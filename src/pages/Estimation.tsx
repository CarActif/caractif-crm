import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trash2, Plus, Download, RotateCcw } from 'lucide-react';
import { eur, median } from '../utils/formatEuro';
import { computeScores, VehicleInput } from '../utils/computeScores';
import { fetchMesVehicules } from '../lib/fetchMesVehicules';

type Mandat = {
  id: string;
  marque: string;
  modele: string;
  annee: number;
  year?: number;
  mise_en_circulation?: string;
  version: string;
  kilometrage: number;
  prix_affiche: number;
};

type Comparatif = {
  marqueModele: string;
  annee: number | string;
  kilometrage: number | string;
  prix: number | string;
};

type Fiche = {
  marque: string;
  modele: string;
  annee: number | string;
  version: string;
  kilometrage: number | string;
  prix_affiche: number | string;
};

const FICHE_VIDE: Fiche = { marque: '', modele: '', annee: '', version: '', kilometrage: '', prix_affiche: '' };

function anneeSur4(v: number | string | undefined): number {
  if (typeof v === 'string') {
    const m = v.match(/\d{4}/);
    return m ? Number(m[0]) : Number(v);
  }
  return Number(v);
}

const fmtPct = (n: number) => `${n > 0 ? '+' : ''}${(Math.round(n * 10) / 10).toString().replace('.', ',')} %`;

// Barre de fourchette de marché : min, max, moyenne et prix affiché
function BarreMarche({ min, max, moyenne, prix }: { min: number; max: number; moyenne: number; prix: number }) {
  const bas = Math.min(min, prix || min);
  const haut = Math.max(max, prix || max);
  const etendue = haut - bas || 1;
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - bas) / etendue) * 100))}%`;
  return (
    <div className="mt-5 mb-2" aria-hidden>
      <div className="est-track">
        <div className="est-plage" style={{ left: pos(min), width: `calc(${pos(max)} - ${pos(min)})` }} />
        <div className="est-mark est-mark-moy" style={{ left: pos(moyenne) }}><span>Moyenne</span></div>
        {prix > 0 && <div className="est-mark est-mark-prix" style={{ left: pos(prix) }}><span>Votre prix</span></div>}
      </div>
      <div className="flex justify-between text-xs text-slate-500 mt-6">
        <span>{eur(bas)}</span>
        <span>{eur(haut)}</span>
      </div>
    </div>
  );
}

export default function Estimation() {
  const { data: mandats = [] } = useQuery<Mandat[]>({ queryKey: ['mandats'], queryFn: fetchMesVehicules });
  const [selectedId, setSelectedId] = useState('');
  const [fiche, setFiche] = useState<Fiche>(FICHE_VIDE);
  const [comparatifs, setComparatifs] = useState<Comparatif[]>([]);
  const [ajout, setAjout] = useState({ marqueModele: '', annee: '', kilometrage: '', prix: '' });

  const marqueModeleRef = fiche.marque && fiche.modele ? `${fiche.marque} ${fiche.modele}` : (fiche.marque || '');

  const choisir = (id: string) => {
    setSelectedId(id);
    const m = mandats.find(v => String(v.id) === id);
    if (m) {
      setFiche({
        marque: m.marque ?? '',
        modele: m.modele ?? '',
        annee: m.annee ?? m.year ?? '',
        version: m.version ?? '',
        kilometrage: m.kilometrage ?? '',
        prix_affiche: m.prix_affiche ?? '',
      });
      setAjout(a => ({ ...a, marqueModele: `${m.marque ?? ''} ${m.modele ?? ''}`.trim() }));
    } else {
      setFiche(FICHE_VIDE);
    }
  };

  const modifierFiche = (k: keyof Fiche, v: string) => {
    setFiche(f => ({ ...f, [k]: v }));
    if (k === 'marque' || k === 'modele') {
      const next = { ...fiche, [k]: v };
      setAjout(a => ({ ...a, marqueModele: `${next.marque} ${next.modele}`.trim() }));
    }
  };

  const ajouter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ajout.marqueModele.trim() || !ajout.annee || !ajout.kilometrage || !ajout.prix) return;
    setComparatifs(c => [...c, {
      marqueModele: ajout.marqueModele,
      annee: Number(ajout.annee),
      kilometrage: Number(ajout.kilometrage),
      prix: Number(ajout.prix),
    }]);
    setAjout({ marqueModele: marqueModeleRef, annee: '', kilometrage: '', prix: '' });
    // retour au premier champ pour enchaîner les saisies
    setTimeout(() => document.getElementById('ajout-annee')?.focus(), 0);
  };

  const prixAffiche = Number(fiche.prix_affiche) || 0;

  // Résumé : mêmes formules qu'avant
  const resume = useMemo(() => {
    const prixArr = comparatifs.map(r => Number(r.prix) || 0).filter(n => n > 0);
    const moyenne = prixArr.length ? prixArr.reduce((a, b) => a + b, 0) / prixArr.length : 0;
    const deltaMoyen = moyenne - prixAffiche;
    const auMarche = Math.abs(deltaMoyen) < 0.05 * prixAffiche;
    return {
      n: prixArr.length,
      moyenne,
      mediane: prixArr.length ? median(prixArr) : 0,
      min: prixArr.length ? Math.min(...prixArr) : 0,
      max: prixArr.length ? Math.max(...prixArr) : 0,
      deltaMoyen,
      auMarche,
      prixSuggere: Math.round(prixAffiche + deltaMoyen),
      suggestion: prixArr.length ? (auMarche ? 'Position OK (au marché)' : `Suggéré : ${eur(Math.round(prixAffiche + deltaMoyen))}`) : '',
    };
  }, [comparatifs, prixAffiche]);

  // Scores d'attractivité (véhicule de base + comparatifs), calcul inchangé
  const lignes = useMemo(() => {
    const base: VehicleInput = {
      id: 'base',
      marque: String(fiche.marque || ''),
      modele: String(fiche.modele || ''),
      annee: anneeSur4(fiche.annee),
      km: Number(fiche.kilometrage),
      prix: Number(fiche.prix_affiche),
    };
    const autres: VehicleInput[] = comparatifs.map((row, i) => ({
      id: String(i),
      marque: String(row.marqueModele).split(' ')[0] || '',
      modele: String(row.marqueModele).split(' ').slice(1).join(' ') || '',
      annee: anneeSur4(row.annee),
      km: Number(row.kilometrage),
      prix: Number(row.prix),
    }));
    const tous = [base, ...autres];
    const ok = (v: VehicleInput) => [v.annee, v.km, v.prix].every(Number.isFinite) && v.prix > 0;
    const scores = new Map(computeScores(tous.filter(ok)).map(r => [r.id, r.score]));
    return tous.map(v => ({ ...v, score: scores.has(v.id) ? (scores.get(v.id) as number) : NaN }));
  }, [fiche, comparatifs]);

  const changerCellule = (idx: number, key: 'annee' | 'kilometrage' | 'prix', value: string) => {
    if (idx === 0) {
      const cle = key === 'prix' ? 'prix_affiche' : key;
      setFiche(f => ({ ...f, [cle]: value }));
    } else {
      setComparatifs(cs => cs.map((c, i) => (i === idx - 1 ? { ...c, [key]: value } : c)));
    }
  };

  const supprimer = (idx: number) => setComparatifs(cs => cs.filter((_, j) => j !== idx - 1));

  const exporter = () => {
    let csv = 'Fiche véhicule\n';
    Object.entries(fiche).forEach(([k, v]) => { csv += `${k};${v}\n`; });
    csv += '\nComparatifs\nMarque/Modèle;Année;Km;Prix;€/km;Écart\n';
    comparatifs.forEach(r => {
      const prix = Number(r.prix) || 0;
      const km = Number(r.kilometrage) || 0;
      csv += `${r.marqueModele};${r.annee};${r.kilometrage};${r.prix};${eur(km > 0 ? prix / km : 0)};${eur(prix - prixAffiche)}\n`;
    });
    csv += '\nRésumé\n';
    const { moyenne, mediane, min, max, deltaMoyen, suggestion } = resume;
    Object.entries({ moyenne, mediane, min, max, deltaMoyen, suggestion }).forEach(([k, v]) => { csv += `${k};${v}\n`; });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'estimation.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const verrouille = !!selectedId;
  const pctEcart = prixAffiche > 0 ? (resume.deltaMoyen / prixAffiche) * 100 : 0;

  let verdictTitre = '';
  let verdictClasse = '';
  let verdictTexte = '';
  if (resume.n > 0 && prixAffiche > 0) {
    if (resume.auMarche) {
      verdictTitre = 'Au prix du marché';
      verdictClasse = 'text-emerald-600';
      verdictTexte = `Votre prix est à moins de 5 % de la moyenne des ${resume.n} annonces comparées.`;
    } else if (resume.deltaMoyen < 0) {
      verdictTitre = 'Au-dessus du marché';
      verdictClasse = 'text-red-600';
      verdictTexte = `Les ${resume.n} annonces comparées sont en moyenne ${eur(Math.abs(resume.deltaMoyen))} moins chères.`;
    } else {
      verdictTitre = 'Sous le marché';
      verdictClasse = 'text-amber-600';
      verdictTexte = `Les ${resume.n} annonces comparées sont en moyenne ${eur(resume.deltaMoyen)} plus chères.`;
    }
  }

  const champs: { k: keyof Fiche; label: string; type: string; large?: boolean }[] = [
    { k: 'marque', label: 'Marque', type: 'text' },
    { k: 'modele', label: 'Modèle', type: 'text' },
    { k: 'annee', label: 'Année', type: 'number' },
    { k: 'kilometrage', label: 'Kilométrage', type: 'number' },
    { k: 'version', label: 'Version', type: 'text', large: true },
    { k: 'prix_affiche', label: 'Prix affiché (€)', type: 'number', large: true },
  ];

  const scoreClasse = (s: number) => (s >= 85 ? 'text-emerald-600' : s >= 75 ? 'text-amber-600' : 'text-red-600');
  const scoreValide = (s: number) => Number.isFinite(s);

  return (
    <div className="glass-page glass-page-inner max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="glass-heading">Estimation</h1>
        <p className="glass-muted text-sm mt-1">Comparez un véhicule à des annonces similaires pour fixer le bon prix.</p>
      </div>

      {/* 1. Véhicule */}
      <section className="glass-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <h2 className="font-semibold text-base sm:mr-auto">1. Votre véhicule</h2>
          <select
            className="glass-input w-full sm:w-80 p-2 rounded-xl"
            value={selectedId}
            onChange={e => choisir(e.target.value)}
            aria-label="Choisir un de vos véhicules"
          >
            <option value="">Saisie libre (aucun mandat)</option>
            {mandats.map(v => (
              <option key={v.id} value={v.id}>
                {v.marque} {v.modele} {v.annee ?? v.year} ({eur(v.prix_affiche)})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {champs.map(({ k, label, type, large }) => (
            <div key={k} className={large ? 'col-span-2' : ''}>
              <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor={`f-${k}`}>{label}</label>
              <input
                id={`f-${k}`}
                className="glass-input w-full rounded-lg px-3 py-2 text-sm"
                type={type}
                inputMode={type === 'number' ? 'numeric' : undefined}
                min={0}
                value={fiche[k]}
                readOnly={verrouille}
                onChange={e => modifierFiche(k, e.target.value)}
              />
            </div>
          ))}
        </div>
        {verrouille && (
          <button type="button" className="glass-btn-secondary text-xs mt-3 inline-flex items-center gap-1.5 min-h-[36px] px-3" onClick={() => choisir('')}>
            <RotateCcw className="h-3.5 w-3.5" /> Passer en saisie libre
          </button>
        )}
      </section>

      {/* 2. Résultat */}
      <section className="glass-card p-4 sm:p-5" aria-live="polite">
        <h2 className="font-semibold text-base mb-3">2. Résultat</h2>
        {resume.n === 0 || prixAffiche <= 0 ? (
          <p className="glass-muted text-sm">
            {prixAffiche <= 0
              ? 'Renseignez le prix affiché de votre véhicule.'
              : 'Ajoutez au moins une annonce comparable ci-dessous : le verdict et le prix conseillé apparaissent ici.'}
          </p>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-8">
              <div>
                <div className={`text-2xl font-bold ${verdictClasse}`}>{verdictTitre}</div>
                <p className="glass-muted text-sm mt-1">{verdictTexte}</p>
              </div>
              {!resume.auMarche && (
                <div className="sm:ml-auto sm:text-right">
                  <div className="text-xs glass-muted">Prix conseillé</div>
                  <div className="text-3xl font-bold">{eur(resume.prixSuggere)}</div>
                </div>
              )}
            </div>
            <BarreMarche min={resume.min} max={resume.max} moyenne={resume.moyenne} prix={prixAffiche} />
            <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-3 text-sm">
              {[
                ['Moyenne', eur(resume.moyenne)],
                ['Médiane', eur(resume.mediane)],
                ['Le moins cher', eur(resume.min)],
                ['Le plus cher', eur(resume.max)],
                ['Écart avec vous', `${eur(resume.deltaMoyen)} (${fmtPct(pctEcart)})`],
              ].map(([t, v]) => (
                <div key={t} className="est-stat">
                  <dt className="text-xs glass-muted">{t}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </section>

      {/* 3. Comparables */}
      <section className="glass-card p-4 sm:p-5">
        <div className="flex items-center gap-3 mb-3">
          <h2 className="font-semibold text-base mr-auto">3. Annonces comparables</h2>
          {comparatifs.length > 0 && (
            <button type="button" className="glass-btn-secondary text-xs min-h-[36px] px-3" onClick={() => setComparatifs([])}>Tout effacer</button>
          )}
        </div>

        <form onSubmit={ajouter} autoComplete="off" className="grid grid-cols-2 md:grid-cols-[1.6fr_.7fr_.9fr_.9fr_auto] gap-3 items-end">
          <div className="col-span-2 md:col-span-1">
            <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="ajout-mm">Marque et modèle</label>
            <input id="ajout-mm" className="glass-input w-full rounded-lg px-3 py-2 text-sm" value={ajout.marqueModele} onChange={e => setAjout(a => ({ ...a, marqueModele: e.target.value }))} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="ajout-annee">Année</label>
            <input id="ajout-annee" className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={ajout.annee} onChange={e => setAjout(a => ({ ...a, annee: e.target.value }))} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="ajout-km">Kilométrage</label>
            <input id="ajout-km" className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" value={ajout.kilometrage} onChange={e => setAjout(a => ({ ...a, kilometrage: e.target.value }))} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1 glass-muted" htmlFor="ajout-prix">Prix (€)</label>
            <input id="ajout-prix" className="glass-input w-full rounded-lg px-3 py-2 text-sm" type="number" inputMode="numeric" step="any" value={ajout.prix} onChange={e => setAjout(a => ({ ...a, prix: e.target.value }))} required />
          </div>
          <button type="submit" className="glass-btn-primary min-h-[42px] col-span-2 md:col-span-1 inline-flex items-center justify-center gap-1.5 px-4">
            <Plus className="h-4 w-4" /> Ajouter
          </button>
        </form>

        {/* Liste : cartes sur téléphone, tableau sur ordinateur */}
        <div className="mt-5 hidden md:block overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr>
                <th className="text-left font-semibold px-3 py-2">Véhicule</th>
                <th className="text-left font-semibold px-3 py-2">Année</th>
                <th className="text-left font-semibold px-3 py-2">Km</th>
                <th className="text-right font-semibold px-3 py-2">Prix (€)</th>
                <th className="text-right font-semibold px-3 py-2">Écart avec vous</th>
                <th className="text-right font-semibold px-3 py-2" title="Compare le prix une fois corrigé du kilométrage et de l'âge : plus il est bas par rapport aux autres, plus le score est haut">Attractivité</th>
                <th className="px-3 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((row, i) => {
                const base = i === 0;
                const prix = Number(row.prix) || 0;
                return (
                  <tr key={i} className={base ? 'est-ligne-base' : ''}>
                    <td className="px-3 py-2 border-t border-slate-200/50 font-medium">{base ? `${fiche.marque} ${fiche.modele}`.trim() || 'Votre véhicule' : comparatifs[i - 1]?.marqueModele}{base && <span className="ml-2 text-xs glass-muted">votre véhicule</span>}</td>
                    <td className="px-3 py-2 border-t border-slate-200/50"><input type="number" className="glass-input w-20 rounded px-2 py-1 text-sm" value={base ? fiche.annee : comparatifs[i - 1]?.annee} onChange={e => changerCellule(i, 'annee', e.target.value)} /></td>
                    <td className="px-3 py-2 border-t border-slate-200/50"><input type="number" className="glass-input w-28 rounded px-2 py-1 text-sm" value={base ? fiche.kilometrage : comparatifs[i - 1]?.kilometrage} onChange={e => changerCellule(i, 'kilometrage', e.target.value)} /></td>
                    <td className="px-3 py-2 border-t border-slate-200/50 text-right"><input type="number" className="glass-input w-28 rounded px-2 py-1 text-sm text-right" value={base ? fiche.prix_affiche : comparatifs[i - 1]?.prix} onChange={e => changerCellule(i, 'prix', e.target.value)} /></td>
                    <td className="px-3 py-2 border-t border-slate-200/50 text-right">{base ? '—' : eur(prix - prixAffiche)}</td>
                    <td className={`px-3 py-2 border-t border-slate-200/50 text-right font-bold ${scoreValide(row.score) ? scoreClasse(row.score) : ''}`}>{scoreValide(row.score) ? `${Math.round(row.score)} %` : '—'}</td>
                    <td className="px-3 py-2 border-t border-slate-200/50 text-right">
                      {!base && <button type="button" className="est-suppr" onClick={() => supprimer(i)} aria-label="Supprimer cette annonce"><Trash2 className="h-4 w-4" /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <ul className="mt-5 space-y-3 md:hidden">
          {lignes.map((row, i) => {
            const base = i === 0;
            const prix = Number(row.prix) || 0;
            return (
              <li key={i} className={`rounded-2xl border border-slate-200/60 p-3 ${base ? 'est-ligne-base' : ''}`}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 mr-auto">
                    <div className="font-semibold truncate">{base ? (`${fiche.marque} ${fiche.modele}`.trim() || 'Votre véhicule') : comparatifs[i - 1]?.marqueModele}</div>
                    <div className="text-xs glass-muted">{base ? 'Votre véhicule' : `Écart avec vous : ${eur(prix - prixAffiche)}`}</div>
                  </div>
                  <div className={`font-bold ${scoreValide(row.score) ? scoreClasse(row.score) : ''}`}>{scoreValide(row.score) ? `${Math.round(row.score)} %` : '—'}</div>
                  {!base && <button type="button" className="est-suppr shrink-0" onClick={() => supprimer(i)} aria-label="Supprimer cette annonce"><Trash2 className="h-4 w-4" /></button>}
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <label className="text-xs glass-muted">Année<input type="number" inputMode="numeric" className="glass-input w-full rounded px-2 py-1.5 text-sm mt-1" value={base ? fiche.annee : comparatifs[i - 1]?.annee} onChange={e => changerCellule(i, 'annee', e.target.value)} /></label>
                  <label className="text-xs glass-muted">Km<input type="number" inputMode="numeric" className="glass-input w-full rounded px-2 py-1.5 text-sm mt-1" value={base ? fiche.kilometrage : comparatifs[i - 1]?.kilometrage} onChange={e => changerCellule(i, 'kilometrage', e.target.value)} /></label>
                  <label className="text-xs glass-muted">Prix (€)<input type="number" inputMode="numeric" className="glass-input w-full rounded px-2 py-1.5 text-sm mt-1" value={base ? fiche.prix_affiche : comparatifs[i - 1]?.prix} onChange={e => changerCellule(i, 'prix', e.target.value)} /></label>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex justify-end mt-4">
          <button type="button" className="glass-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-4 text-sm" onClick={exporter}>
            <Download className="h-4 w-4" /> Exporter en CSV
          </button>
        </div>
      </section>
    </div>
  );
}
