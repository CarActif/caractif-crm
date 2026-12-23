// Logique de l'avis de valeur (page Estimation). Aucun appel réseau ici : tout est calculé dans le navigateur.
// Les coefficients d'ajustement (100 € par 1 000 km, 1 200 € par an) sont ceux déjà utilisés par CarActif
// dans computeScores.ts : ils servent à ramener chaque annonce comparable au kilométrage et à l'âge du véhicule estimé.

export const COEF_KM_PAR_1000 = 100;
export const COEF_AN = 1200;
export const SEUIL_AU_MARCHE = 0.05; // même seuil de 5 % que l'ancienne page
export const MIN_COMPARABLES = 3;

export type Fiche = {
  marque: string;
  modele: string;
  version: string;
  motorisation: string;
  carburant: string;
  boite: string;
  annee: number | null;
  kilometrage: number | null;
  prix: number | null; // prix demandé par le vendeur
  ville: string;
  annonceUrl: string;
};

export type Comparable = {
  id: string;
  source: 'annonce' | 'vente';
  libelle: string;
  annee: number | null;
  km: number | null;
  prix: number | null;
  url?: string;
};

export const FICHE_VIDE: Fiche = {
  marque: '', modele: '', version: '', motorisation: '', carburant: '', boite: '',
  annee: null, kilometrage: null, prix: null, ville: '', annonceUrl: '',
};

export type ComparableAjuste = Comparable & { prixAjuste: number; ecartAnnee: number; ecartKm: number; peuComparable: boolean };

export type Verdict = 'au_marche' | 'au_dessus' | 'en_dessous' | 'inconnu';

export type Valeur = {
  n: number;
  fiable: boolean;
  basse: number;
  centrale: number;
  haute: number;
  ajustes: ComparableAjuste[];
  verdict: Verdict;
  ecart: number; // prix demandé moins valeur centrale
  ecartPct: number;
};

const mediane = (v: number[]) => {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Ramène le prix d'une annonce comparable à l'âge et au kilométrage du véhicule estimé. */
export function ajuster(c: Comparable, fiche: Fiche): ComparableAjuste | null {
  if (!c.prix || c.prix <= 0 || c.annee == null || c.km == null || fiche.annee == null || fiche.kilometrage == null) return null;
  const ecartKm = c.km - fiche.kilometrage; // positif : le comparable a plus de km
  const ecartAnnee = fiche.annee - c.annee; // positif : le comparable est plus ancien
  const prixAjuste = c.prix + (COEF_KM_PAR_1000 * ecartKm) / 1000 + COEF_AN * ecartAnnee;
  return { ...c, prixAjuste, ecartAnnee, ecartKm, peuComparable: Math.abs(ecartKm) > 40000 || Math.abs(ecartAnnee) > 2 };
}

export function calculerValeur(fiche: Fiche, comparables: Comparable[]): Valeur {
  const ajustes = comparables.map(c => ajuster(c, fiche)).filter((x): x is ComparableAjuste => x !== null);
  const prix = ajustes.map(a => a.prixAjuste);
  const n = prix.length;
  const centrale = mediane(prix);
  const basse = n ? Math.min(...prix) : 0;
  const haute = n ? Math.max(...prix) : 0;
  const demande = fiche.prix ?? 0;
  let verdict: Verdict = 'inconnu';
  let ecart = 0;
  let ecartPct = 0;
  if (n > 0 && demande > 0) {
    ecart = demande - centrale;
    ecartPct = centrale > 0 ? (ecart / centrale) * 100 : 0;
    verdict = Math.abs(ecart) < SEUIL_AU_MARCHE * centrale ? 'au_marche' : ecart > 0 ? 'au_dessus' : 'en_dessous';
  }
  return { n, fiable: n >= MIN_COMPARABLES, basse, centrale, haute, ajustes, verdict, ecart, ecartPct };
}

// ---------------------------------------------------------------------------------------------
// Points d'attention : règles génériques selon l'âge, le kilométrage, le carburant et la boîte.
// Ce sont des repères pour orienter les questions du commercial, pas un diagnostic.
// ---------------------------------------------------------------------------------------------

export type Niveau = 'prioritaire' | 'important' | 'a_verifier';
export type Point = { id: string; titre: string; niveau: Niveau; pourquoi: string; question: string; origine: 'regle' | 'ia' };

export type Energie = 'diesel' | 'essence' | 'hybride' | 'electrique' | 'autre';

export function energieDe(carburant: string): Energie {
  const c = (carburant || '').toLowerCase();
  if (/(diesel|gazole)/.test(c)) return 'diesel';
  if (/(electr|électr)/.test(c) && !/hybrid/.test(c)) return 'electrique';
  if (/hybrid/.test(c)) return 'hybride';
  if (/(essence|sp95|sp98|e85|gpl)/.test(c)) return 'essence';
  return 'autre';
}

export const estAuto = (boite: string) => /(auto|dsg|edc|bva|cvt|s tronic|tiptronic|dct)/i.test(boite || '');

export function pointsAttention(fiche: Fiche, anneeCourante = new Date().getFullYear()): Point[] {
  const out: Point[] = [];
  const km = fiche.kilometrage ?? 0;
  const annee = fiche.annee;
  const age = annee != null ? Math.max(0, anneeCourante - annee) : 0;
  const energie = energieDe(fiche.carburant);
  const auto = estAuto(fiche.boite);
  const thermique = energie !== 'electrique';
  const ajoute = (p: Omit<Point, 'origine'>) => out.push({ ...p, origine: 'regle' });
  if (!annee && !km) return out;

  if (thermique && (km >= 90000 || age >= 6)) {
    ajoute({
      id: 'distribution',
      titre: 'Distribution (courroie ou chaîne)',
      niveau: km >= 150000 || age >= 9 ? 'prioritaire' : 'important',
      pourquoi: 'Courroie : à remplacer selon le constructeur, souvent entre 100 000 et 240 000 km ou 5 à 10 ans. Chaîne : pas d\'intervalle fixe, un bruit à froid est une alerte. Une rupture détruit le moteur.',
      question: 'Courroie ou chaîne ? Quand la distribution a-t-elle été changée (date et kilométrage), et avez-vous la facture ?',
    });
  }
  if (km >= 60000 || age >= 4) {
    ajoute({
      id: 'entretien',
      titre: 'Carnet d\'entretien et factures',
      niveau: km >= 120000 ? 'important' : 'a_verifier',
      pourquoi: 'Sans historique d\'entretien daté, impossible de savoir ce qui a été fait. C\'est aussi un argument de prix.',
      question: 'Avez-vous le carnet d\'entretien à jour et les factures, avec les dates et les kilométrages ?',
    });
  }
  if (thermique && !auto && km >= 100000) {
    ajoute({
      id: 'embrayage',
      titre: 'Embrayage',
      niveau: 'a_verifier',
      pourquoi: 'Pièce d\'usure fréquente passé 100 000 km selon l\'usage (ville, remorquage).',
      question: 'L\'embrayage a-t-il déjà été changé ? Y a-t-il des patinages ou une pédale dure ?',
    });
  }
  if (thermique && auto && km >= 80000) {
    ajoute({
      id: 'boite_auto',
      titre: 'Boîte automatique',
      niveau: 'important',
      pourquoi: 'Les boîtes automatiques demandent une vidange à intervalle régulier et coûtent cher en cas de panne.',
      question: 'La boîte automatique a-t-elle été vidangée ? Y a-t-il des à-coups ou des changements de rapport lents ?',
    });
  }
  if (energie === 'diesel' && km >= 100000) {
    ajoute({
      id: 'depollution',
      titre: 'Dépollution diesel (FAP, vanne EGR, injecteurs)',
      niveau: 'important',
      pourquoi: 'Ces organes s\'encrassent surtout avec des trajets courts et peuvent coûter cher passé 100 000 km.',
      question: 'Quel usage (trajets courts ou longs) ? Le voyant moteur ou FAP s\'est-il déjà allumé ? Régénération ou nettoyage fait ?',
    });
  }
  if (energie === 'diesel' && !auto && km >= 120000) {
    ajoute({
      id: 'bimasse',
      titre: 'Volant moteur (bimasse)',
      niveau: 'a_verifier',
      pourquoi: 'Sur beaucoup de diesels, un bruit ou des vibrations au démarrage et au ralenti annoncent un volant moteur fatigué.',
      question: 'Y a-t-il des vibrations ou des claquements au démarrage ou au ralenti ?',
    });
  }
  if ((energie === 'essence' || energie === 'diesel') && km >= 100000) {
    ajoute({
      id: 'huile',
      titre: 'Consommation d\'huile',
      niveau: 'a_verifier',
      pourquoi: 'Une consommation d\'huile entre deux vidanges peut signaler une usure moteur selon le modèle.',
      question: 'Faut-il rajouter de l\'huile entre deux vidanges ? Quand a eu lieu la dernière vidange ?',
    });
  }
  if (energie === 'hybride' || energie === 'electrique') {
    ajoute({
      id: 'batterie_traction',
      titre: 'Batterie de traction',
      niveau: 'important',
      pourquoi: 'C\'est la pièce la plus chère du véhicule. Son état de santé et la garantie restante influencent fortement la valeur.',
      question: 'Quel est l\'état de santé de la batterie (attestation possible) et jusqu\'à quand ou quel kilométrage est-elle garantie ?',
    });
  }
  if (km >= 80000) {
    ajoute({
      id: 'trains',
      titre: 'Amortisseurs et trains roulants',
      niveau: 'a_verifier',
      pourquoi: 'Usure normale à partir de 80 000 km environ : bruits, tenue de route, pneus usés de façon inégale.',
      question: 'Des bruits de suspension ou des vibrations ? Un contrôle des trains roulants a-t-il été fait récemment ?',
    });
  }
  ajoute({
    id: 'freins_pneus',
    titre: 'Freins et pneus',
    niveau: 'a_verifier',
    pourquoi: 'Pièces d\'usure : leur état pèse sur le prix. Un pneu de plus de 6 à 10 ans doit être changé même s\'il est peu usé.',
    question: 'Quand ont été changés les plaquettes, les disques et les pneus ? Les pneus sont-ils de la même marque ?',
  });
  if (age >= 5) {
    ajoute({
      id: 'batterie_12v',
      titre: 'Batterie 12 V et climatisation',
      niveau: 'a_verifier',
      pourquoi: 'La batterie classique dure souvent 5 à 7 ans, et la climatisation perd en efficacité avec l\'âge.',
      question: 'La batterie a-t-elle été changée ? La climatisation souffle-t-elle froid ?',
    });
  }
  if (age >= 4) {
    ajoute({
      id: 'controle_technique',
      titre: 'Contrôle technique',
      niveau: 'important',
      pourquoi: 'À la vente, le contrôle technique doit dater de moins de 6 mois (2 mois si une contre-visite est exigée). Les défauts relevés pèsent sur le prix.',
      question: 'Quelle est la date du dernier contrôle technique et son résultat ? Y a-t-il eu une contre-visite ?',
    });
  }
  if (annee != null && age >= 1 && km > 0) {
    const parAn = km / age;
    if (parAn < 6000) {
      ajoute({
        id: 'compteur_bas',
        titre: 'Kilométrage très bas pour l\'âge',
        niveau: 'important',
        pourquoi: `Environ ${Math.round(parAn).toLocaleString('fr-FR')} km par an : à confirmer avec les contrôles techniques et les factures pour écarter un compteur modifié.`,
        question: 'Pouvez-vous montrer des preuves du kilométrage (contrôles techniques, factures datées) ?',
      });
    } else if (parAn > 25000) {
      ajoute({
        id: 'gros_rouleur',
        titre: 'Gros rouleur',
        niveau: 'a_verifier',
        pourquoi: `Environ ${Math.round(parAn).toLocaleString('fr-FR')} km par an : usure plus rapide, entretien à bien suivre.`,
        question: 'Quel usage (professionnel, autoroute) ? L\'entretien a-t-il suivi le rythme ?',
      });
    }
  }
  if (km >= 200000) {
    ajoute({
      id: 'km_eleve',
      titre: 'Kilométrage élevé',
      niveau: 'important',
      pourquoi: 'Au-delà de 200 000 km, la valeur dépend surtout de l\'historique d\'entretien et du type de moteur.',
      question: 'Les gros entretiens (distribution, embrayage, boîte) ont-ils été faits ? Avez-vous les factures ?',
    });
  }
  if (age >= 12) {
    ajoute({
      id: 'age',
      titre: 'Véhicule ancien',
      niveau: 'a_verifier',
      pourquoi: 'Corrosion, durites, silentblocs et joints vieillissent avec le temps, même avec peu de kilomètres.',
      question: 'Y a-t-il des traces de rouille, des fuites ou des pièces en caoutchouc fatiguées ?',
    });
  }
  if (annee != null && ((energie === 'diesel' && annee < 2011) || (energie === 'essence' && annee < 2006))) {
    ajoute({
      id: 'zfe',
      titre: 'Zones à faibles émissions (ZFE)',
      niveau: 'important',
      pourquoi: 'D\'après l\'année et le carburant, la vignette Crit\'Air est probablement 3 ou plus : accès restreint dans certaines villes. À confirmer sur la carte grise et la vignette.',
      question: 'Quelle est la vignette Crit\'Air du véhicule ?',
    });
  }
  ajoute({
    id: 'historique',
    titre: 'Propriétaires, sinistres, origine',
    niveau: 'important',
    pourquoi: 'Le nombre de propriétaires, un sinistre ou une origine étrangère changent la valeur. Seul le titulaire de la carte grise peut générer le rapport HistoVec, qui est gratuit et officiel.',
    question: 'Combien de propriétaires ? Y a-t-il eu un accident ou une expertise ? Le véhicule vient-il de l\'étranger ? Pouvez-vous m\'envoyer le rapport HistoVec ?',
  });

  const ordre: Record<Niveau, number> = { prioritaire: 0, important: 1, a_verifier: 2 };
  return out.sort((a, b) => ordre[a.niveau] - ordre[b.niveau]);
}

export const LIBELLE_NIVEAU: Record<Niveau, string> = {
  prioritaire: 'Prioritaire',
  important: 'Important',
  a_verifier: 'À vérifier',
};

// ---------------------------------------------------------------------------------------------
// Questions au vendeur et argumentaire de démarchage
// ---------------------------------------------------------------------------------------------

export function questionsVendeur(points: Point[]): { theme: string; question: string }[] {
  const base = [
    { theme: 'Projet de vente', question: 'Pourquoi vendez-vous, et pour quand souhaitez-vous que ce soit vendu ?' },
    { theme: 'Projet de vente', question: 'Depuis combien de temps l\'annonce est-elle en ligne, et combien de contacts ou d\'offres avez-vous reçus ?' },
    { theme: 'Prix', question: 'Sur quelle base avez-vous fixé votre prix, et quel est le prix minimum que vous accepteriez ?' },
  ];
  const specifiques = points.map(p => ({ theme: p.titre, question: p.question }));
  return [...base, ...specifiques];
}

const arrondi = (n: number) => Math.round(n / 10) * 10;
const fmt = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

export type Argument = { titre: string; texte: string };

export function argumentaire(fiche: Fiche, v: Valeur): Argument[] {
  const nom = `${fiche.marque} ${fiche.modele}`.trim() || 'votre véhicule';
  const args: Argument[] = [];
  args.push({
    titre: 'Accroche',
    texte: `Bonjour, je vous appelle au sujet de votre ${nom}${fiche.annee ? ` ${fiche.annee}` : ''} en vente. Je travaille chez CarActif : nous vendons les véhicules de particuliers à leur place. Avez-vous deux minutes ?`,
  });
  if (v.n > 0 && v.verdict !== 'inconnu') {
    const base = `D'après ${v.n} annonce${v.n > 1 ? 's' : ''} comparable${v.n > 1 ? 's' : ''}, ce véhicule se situe entre ${fmt(arrondi(v.basse))} et ${fmt(arrondi(v.haute))}, avec une valeur centrale d'environ ${fmt(arrondi(v.centrale))}.`;
    if (v.verdict === 'au_dessus') {
      args.push({
        titre: 'Argument prix',
        texte: `${base} Votre prix de ${fmt(fiche.prix ?? 0)} est environ ${Math.abs(Math.round(v.ecartPct))} % au-dessus. À ce niveau, la vente risque d'être longue et de vous coûter des visites pour rien. Je peux vous proposer un prix de mise en vente autour de ${fmt(arrondi(v.centrale))}.`,
      });
    } else if (v.verdict === 'en_dessous') {
      args.push({
        titre: 'Argument prix',
        texte: `${base} Votre prix de ${fmt(fiche.prix ?? 0)} est environ ${Math.abs(Math.round(v.ecartPct))} % en dessous : vous pourriez demander davantage, autour de ${fmt(arrondi(v.centrale))}, sans pénaliser la vente.`,
      });
    } else {
      args.push({
        titre: 'Argument prix',
        texte: `${base} Votre prix de ${fmt(fiche.prix ?? 0)} est cohérent avec le marché : il se vend, à condition d'être bien présenté et défendu face aux acheteurs.`,
      });
    }
  }
  args.push({
    titre: 'Valeur ajoutée CarActif',
    texte: 'Nous nous occupons de la mise en vente, des acheteurs et des visites, et le paiement passe par un séquestre sécurisé : vous n\'avez plus à gérer les curieux ni le risque de paiement.',
  });
  args.push({
    titre: 'Conclusion',
    texte: 'Je vous propose un rendez-vous court pour voir le véhicule, prendre les photos et signer le mandat. Quel jour vous arrange cette semaine ?',
  });
  return args;
}

// ---------------------------------------------------------------------------------------------
// Liens de recherche d'annonces similaires (ouvrent la recherche : les filtres sont à ajuster sur le site)
// ---------------------------------------------------------------------------------------------

export function liensRecherche(f: Fiche): { nom: string; url: string }[] {
  const marque = f.marque.trim();
  const modele = f.modele.trim();
  if (!marque || !modele) return [];
  const anMin = f.annee ? f.annee - 1 : null;
  const anMax = f.annee ? f.annee + 1 : null;
  const kmMin = f.kilometrage != null ? Math.max(0, Math.round((f.kilometrage - 30000) / 5000) * 5000) : null;
  const kmMax = f.kilometrage != null ? Math.round((f.kilometrage + 30000) / 5000) * 5000 : null;
  const q = encodeURIComponent(`${marque} ${modele}`);
  const lbc = new URLSearchParams({ category: '2', text: `${marque} ${modele}` });
  if (anMin && anMax) lbc.set('regdate', `${anMin}-${anMax}`);
  if (kmMin != null && kmMax != null) lbc.set('mileage', `${kmMin}-${kmMax}`);
  const lc = new URLSearchParams({ makesModelsCommercialNames: `${marque.toUpperCase()}:${modele.toUpperCase()}` });
  if (anMin && anMax) { lc.set('yearMin', String(anMin)); lc.set('yearMax', String(anMax)); }
  if (kmMin != null && kmMax != null) { lc.set('mileageMin', String(kmMin)); lc.set('mileageMax', String(kmMax)); }
  const as24 = new URLSearchParams();
  if (anMin && anMax) { as24.set('fregfrom', String(anMin)); as24.set('fregto', String(anMax)); }
  if (kmMin != null && kmMax != null) { as24.set('kmfrom', String(kmMin)); as24.set('kmto', String(kmMax)); }
  return [
    { nom: 'Leboncoin', url: `https://www.leboncoin.fr/recherche?${lbc.toString()}` },
    { nom: 'La Centrale', url: `https://www.lacentrale.fr/listing?${lc.toString()}` },
    { nom: 'AutoScout24', url: `https://www.autoscout24.fr/lst/${encodeURIComponent(marque.toLowerCase())}/${encodeURIComponent(modele.toLowerCase())}?${as24.toString()}` },
    { nom: 'Recherche web', url: `https://www.google.com/search?q=${q}${f.annee ? '+' + f.annee : ''}+occasion` },
  ];
}
