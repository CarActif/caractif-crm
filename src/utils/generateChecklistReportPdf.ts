import pdfMake from 'pdfmake/build/pdfmake';
import vfsFonts from 'pdfmake/build/vfs_fonts';
import { type ChecklistCategory, type ChecklistPoint, type ChecklistResponse } from '../lib/checklist';

if (pdfMake) {
  pdfMake.vfs = vfsFonts.vfs;
}

type Vehicle = {
  marque?: string;
  modele?: string;
  version?: string;
  vin?: string;
  immatriculation?: string;
  annee?: number | string;
  kilometrage?: number | string;
};

type Agent = { prenom?: string | null; nom?: string | null; telephone?: string | null } | null | undefined;

type GroupedCategory = {
  category: ChecklistCategory;
  points: ChecklistPoint[];
};

const NAVY = '#0B2545';
const TEXT = '#1E293B';
const MUTED = '#64748B';
const LINE = '#E2E8F0';
const SOFT = '#F1F5F9';
const AMBER = '#B45309';
const RED = '#B91C1C';

const nombre = (n: number) => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
const pluriel = (n: number, mot: string) => `${nombre(n)} ${mot}${n > 1 ? 's' : ''}`;

/**
 * Principe du rapport : tous les points de la checklist sont contrôlés.
 * Seuls les points relevés comme anormaux (« à signaler » ou « défaut majeur ») sont détaillés ;
 * tout point non signalé est conforme.
 */
export function buildChecklistReportDoc({
  vehicle,
  grouped,
  responsesByPoint,
  agent,
}: {
  agent?: Agent;
  vehicle: Vehicle;
  grouped: GroupedCategory[];
  responsesByPoint: Record<string, ChecklistResponse>;
}) {
  const dateStr = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  const agentNom = [agent?.prenom, agent?.nom ? String(agent.nom).toUpperCase() : null].filter(Boolean).join(' ');
  const parAgent = agentNom ? ` par ${agentNom}, conseiller CarActif, le ${new Date().toLocaleDateString('fr-FR')}` : '';
  const vehicleTitle = [vehicle.marque, vehicle.modele, vehicle.version].filter(Boolean).join(' ');

  type Anomalie = { label: string; status: 'a_signaler' | 'defaut_majeur'; comment?: string | null };
  type Mise = { label: string; comment?: string | null };

  const categories = grouped
    .filter((g) => g.points.length > 0)
    .map(({ category, points }) => {
      const anomalies: Anomalie[] = [];
      const mises: Mise[] = [];
      let na = 0;
      points.forEach((p) => {
        const r = responsesByPoint[p.id];
        const st = r?.status ?? null;
        if (st === 'a_signaler' || st === 'defaut_majeur') anomalies.push({ label: p.label, status: st, comment: r?.comment });
        else if (r?.highlighted) mises.push({ label: p.label, comment: r?.comment });
        if (st === 'na') na += 1;
      });
      return { label: category.label, total: points.length, anomalies, mises, na };
    });

  const total = categories.reduce((n, c) => n + c.total, 0);
  const nbAnomalies = categories.reduce((n, c) => n + c.anomalies.length, 0);
  const nbMajeurs = categories.reduce((n, c) => n + c.anomalies.filter((a) => a.status === 'defaut_majeur').length, 0);
  const nbNa = categories.reduce((n, c) => n + c.na, 0);
  const nbConformes = total - nbAnomalies - nbNa;

  const noBorders = { hLineWidth: () => 0, vLineWidth: () => 0 };
  const stat = (valeur: string, libelle: string, couleur: string) => ({
    stack: [
      { text: valeur, fontSize: 24, bold: true, color: couleur, alignment: 'center' },
      { text: libelle, fontSize: 9, color: MUTED, alignment: 'center', margin: [0, 2, 0, 0] },
    ],
    fillColor: SOFT,
    margin: [0, 10, 0, 10],
  });

  const info = (label: string, valeur: string) => ({
    text: [{ text: `${label}\n`, fontSize: 8, color: MUTED }, { text: valeur || '-', fontSize: 11, bold: true, color: TEXT }],
    margin: [0, 0, 0, 8],
  });

  const apercu = {
    table: {
      headerRows: 1,
      widths: ['*', 90, 90],
      body: [
        ['Catégorie', 'Points contrôlés', 'Points relevés'].map((t, i) => ({ text: t, bold: true, fontSize: 8.5, color: '#FFFFFF', fillColor: NAVY, alignment: i ? 'center' : 'left', margin: [6, 5, 6, 5] })),
        ...categories.map((c, idx) => {
          const bg = idx % 2 ? '#FFFFFF' : SOFT;
          return [
            { text: c.label, fontSize: 9.5, color: TEXT, fillColor: bg, margin: [6, 5, 6, 5] },
            { text: String(c.total), fontSize: 9.5, color: TEXT, alignment: 'center', fillColor: bg, margin: [0, 5, 0, 5] },
            c.anomalies.length
              ? { text: String(c.anomalies.length), fontSize: 9.5, bold: true, color: AMBER, alignment: 'center', fillColor: bg, margin: [0, 5, 0, 5] }
              : { text: 'Aucun', fontSize: 9.5, color: MUTED, alignment: 'center', fillColor: bg, margin: [0, 5, 0, 5] },
          ];
        }),
      ],
    },
    layout: { ...noBorders, hLineWidth: (i: number, n: any) => (i === n.table.body.length ? 0.5 : 0), hLineColor: () => LINE },
    margin: [0, 0, 0, 6],
  };

  const detailBlocks = categories
    .filter((c) => c.anomalies.length)
    .map((c) => ({
      unbreakable: true,
      stack: [
        { text: c.label, fontSize: 11, bold: true, color: NAVY, margin: [0, 14, 0, 4] },
        {
          table: {
            widths: ['*', 78, '*'],
            body: [
              ['Point contrôlé', 'Constat', 'Précision'].map((t) => ({ text: t, fontSize: 8, bold: true, color: MUTED, margin: [0, 2, 0, 3] })),
              ...c.anomalies.map((a) => [
                { text: a.label, fontSize: 9.5, color: TEXT, margin: [0, 4, 4, 4] },
                { text: a.status === 'defaut_majeur' ? 'Défaut majeur' : 'À signaler', fontSize: 9.5, bold: true, color: a.status === 'defaut_majeur' ? RED : AMBER, margin: [0, 4, 4, 4] },
                { text: a.comment || '-', fontSize: 9.5, italics: !!a.comment, color: a.comment ? '#334155' : MUTED, margin: [0, 4, 0, 4] },
              ]),
            ],
          },
          layout: { vLineWidth: () => 0, hLineWidth: (i: number, n: any) => (i === 0 || i === n.table.body.length ? 0 : 0.5), hLineColor: () => LINE },
        },
      ],
    }));

  const mises = categories.flatMap((c) => c.mises.map((m) => ({ ...m, cat: c.label })));

  const content: any[] = [
    { text: 'RAPPORT DE CONTRÔLE QUALITÉ', fontSize: 18, bold: true, color: NAVY, margin: [0, 0, 0, 2] },
    { text: 'CarActif, mandataire automobile', fontSize: 10.5, color: MUTED, margin: [0, 0, 0, 12] },
    { canvas: [{ type: 'rect', x: 0, y: 0, w: 523, h: 2.5, color: NAVY }], margin: [0, 0, 0, 16] },

    {
      columns: [
        { width: '*', stack: [info('Véhicule', vehicleTitle), info('Immatriculation', vehicle.immatriculation || ''), info('Contrôle réalisé par', agentNom || 'Conseiller CarActif')] },
        { width: '*', stack: [info('Année', String(vehicle.annee ?? '')), info('Kilométrage', vehicle.kilometrage != null && vehicle.kilometrage !== '' ? `${nombre(Number(vehicle.kilometrage))} km` : '')] },
        { width: '*', stack: [info('Numéro de série (VIN)', vehicle.vin || ''), info('Date du rapport', dateStr)] },
      ],
      margin: [0, 0, 0, 8],
    },

    { text: 'Résultat du contrôle', fontSize: 12, bold: true, color: NAVY, margin: [0, 6, 0, 8] },
    {
      table: { widths: ['*', '*', '*'], body: [[
        stat(nombre(total), 'points contrôlés', NAVY),
        stat(nombre(nbConformes), 'points conformes', TEXT),
        stat(nombre(nbAnomalies), nbAnomalies > 1 ? 'points relevés anormaux' : 'point relevé anormal', nbAnomalies ? AMBER : TEXT),
      ]] },
      layout: { ...noBorders, paddingLeft: () => 4, paddingRight: () => 4 },
      margin: [-4, 0, -4, 10],
    },
    {
      text: nbAnomalies === 0
        ? `Les ${nombre(total)} points de la checklist CarActif ont été contrôlés sur ce véhicule${parAgent}. Aucune anomalie n'a été relevée.`
        : [
            `Les ${nombre(total)} points de la checklist CarActif ont tous été contrôlés sur ce véhicule${parAgent}. `,
            { text: `${pluriel(nbAnomalies, 'point')} ${nbAnomalies > 1 ? 'ont été relevés' : 'a été relevé'} comme ${nbAnomalies > 1 ? 'anormaux' : 'anormal'}`, bold: true },
            nbMajeurs ? ` (dont ${nbMajeurs} défaut${nbMajeurs > 1 ? 's majeurs' : ' majeur'})` : '',
            '. Ils sont détaillés plus bas, tous les autres points sont conformes.',
            nbNa ? ` ${pluriel(nbNa, 'point')} ${nbNa > 1 ? 'ne sont pas applicables' : "n'est pas applicable"} à ce véhicule.` : '',
          ],
      fontSize: 10, color: TEXT, lineHeight: 1.3, margin: [0, 0, 0, 16],
    },

    { text: 'Détail par catégorie', fontSize: 12, bold: true, color: NAVY, margin: [0, 0, 0, 6] },
    apercu,
  ];

  if (nbAnomalies > 0) {
    content.push({ text: 'Points relevés anormaux', fontSize: 12, bold: true, color: NAVY, margin: [0, 18, 0, 0], keepWithNext: true }, ...detailBlocks);
  }
  if (mises.length) {
    content.push(
      { text: 'Points mis en avant', fontSize: 12, bold: true, color: NAVY, margin: [0, 18, 0, 4] },
      { ul: mises.map((m) => ({ text: [m.label, m.comment ? { text: `  (${m.comment})`, italics: true, color: '#475569' } : ''] })), fontSize: 9.5, color: TEXT },
    );
  }
  content.push({
    unbreakable: true,
    margin: [0, 24, 0, 0],
    stack: [
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 523, y2: 0, lineWidth: 0.5, lineColor: LINE }], margin: [0, 0, 0, 6] },
      { text: 'Mentions importantes', fontSize: 7.5, bold: true, italics: true, color: MUTED, margin: [0, 0, 0, 2] },
      {
        text: "Le présent rapport est établi à l'issue d'un audit visuel et fonctionnel du véhicule, réalisé sans démontage, à la date indiquée et avec les moyens dont dispose le conseiller CarActif. Il ne constitue ni une expertise mécanique ou technique, ni un contrôle technique réglementaire, ni une garantie de l'état du véhicule. Certains défauts, notamment ceux qui ne sont pas visibles, qui sont intermittents ou qui nécessitent un démontage ou un appareillage spécifique, peuvent ne pas avoir été détectés ou relevés. La responsabilité de CarActif, qui intervient en qualité de mandataire, ne saurait être engagée du seul fait de l'omission d'un défaut non décelable lors de cet examen. L'acheteur est invité à faire procéder, s'il le souhaite, à toute expertise complémentaire avant l'achat. Le détail complet des points contrôlés est disponible sur simple demande auprès de CarActif.",
        fontSize: 7.5, italics: true, color: MUTED, lineHeight: 1.25, alignment: 'justify',
      },
    ],
  });

  return {
    pageSize: 'A4',
    pageMargins: [36, 40, 36, 48],
    defaultStyle: { fontSize: 10, color: TEXT },
    info: { title: `Rapport de contrôle qualité ${vehicleTitle}`.trim(), author: 'CarActif' },
    footer: (page: number, pages: number) => ({
      columns: [
        { text: `CarActif, rapport de contrôle qualité${vehicleTitle ? ` : ${vehicleTitle}` : ''}`, fontSize: 8, color: MUTED },
        { text: `Page ${page}/${pages}`, fontSize: 8, color: MUTED, alignment: 'right' },
      ],
      margin: [36, 16, 36, 0],
    }),
    content,
  };
}

export function generateChecklistReportPdf({
  vehicle,
  grouped,
  responsesByPoint,
  agent,
}: {
  agent?: Agent;
  vehicle: Vehicle;
  grouped: GroupedCategory[];
  responsesByPoint: Record<string, ChecklistResponse>;
  progress?: { verified: number; total: number; percent: number };
}) {
  const doc = buildChecklistReportDoc({ vehicle, grouped, responsesByPoint, agent });
  const fileName = `RAPPORT_QUALITE_${vehicle.marque || ''}_${vehicle.modele || ''}_${vehicle.immatriculation || ''}.pdf`;
  pdfMake.createPdf(doc as any).download(fileName);
}
