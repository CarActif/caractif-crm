
import { useState, useMemo } from "react";
// @ts-ignore
import { useFacturation } from "@/hooks/useFacturation";
// @ts-ignore
import { useParametres } from "@/hooks/useParametres";
import CommissionCommercialeDetail from "@/components/mandate/CommissionCommercialeDetail";
import {
  BAREME_COMMISSION_LABELS,
  TRANCHES_COMMISSION_COMMERCIALE,
  getCommissionRecommandeeTtc,
  getCommissionRecommandeeHt,
  getCommissionCommercialeCumuleeDetail,
  baseHtDepuisCommissionSaisieTtc,
  ttcVersHt,
} from "@/lib/commission";

const LABEL_COMMISSION_COMMERCIALE = "Ma commission (brut)";

function firstOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function firstOfNextMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 1);
}
function toISO(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function FacturationPage() {
  const params: any = useParametres();
  const netDe = (brut: number) => brut * (1 - (Number(params.taux_charges_commercial) || 0) / 100);
  const [start, setStart] = useState(toISO(firstOfMonth()));
  const [end, setEnd] = useState(toISO(firstOfNextMonth()));

  const [prixNetSimu, setPrixNetSimu] = useState<string>("");
  const [caHtSimu, setCaHtSimu] = useState<string>("");
  const [commissionTtcSimu, setCommissionTtcSimu] = useState<string>("");

  const parsedPrixNet =
    parseFloat(prixNetSimu.replace(/\s/g, "").replace(",", ".")) || 0;
  const commissionSimuleeTtc = getCommissionRecommandeeTtc(parsedPrixNet);
  const commissionSimuleeHt = getCommissionRecommandeeHt(parsedPrixNet);

  const parsedCaHtSimu =
    parseFloat(caHtSimu.replace(/\s/g, "").replace(",", ".")) || 0;
  const parsedCommissionTtcSimu =
    parseFloat(commissionTtcSimu.replace(/\s/g, "").replace(",", ".")) || 0;
  const baseHtDepuisTtcSimu = baseHtDepuisCommissionSaisieTtc(parsedCommissionTtcSimu);
  const baseHtSimuEffective =
    parsedCaHtSimu > 0 ? parsedCaHtSimu : baseHtDepuisTtcSimu;

  const paieSimu = useMemo(
    () => getCommissionCommercialeCumuleeDetail(baseHtSimuEffective),
    [baseHtSimuEffective],
  );

  let rows: any[] = [];
  let totals = {
    totalCommissionTtc: 0,
    totalCaHt: 0,
    totalCommissionSaisieHt: 0,
    totalCommissionCommercialeHt: 0,
    totalCommissionBaremeHt: 0,
    totalCommissionBaremeTtc: 0,
    tauxEffectifHt: 0,
    validationsRequises: 0,
    nbVentes: 0,
  };
  let isLoading = false;
  let error: null | any = null;

  try {
    // @ts-ignore
    const res = useFacturation?.(start, end) || {};
    rows = res.rows ?? rows;
    totals = res.totals ?? totals;
    isLoading = res.isLoading ?? false;
    error = res.error ?? null;
  } catch (e) {
    error = e;
  }

  const paiePeriode = useMemo(
    () => getCommissionCommercialeCumuleeDetail(totals.totalCaHt),
    [totals.totalCaHt],
  );

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading text-xl">Mes commissions</h1>
      <p className="text-sm glass-muted">
        Les commissions affichées sur tes véhicules sont en <strong>TTC</strong> (ce que paie le client, TVA de 20 % comprise).
        Ton chiffre d&apos;affaires est calculé <strong>hors taxe</strong> : on retire simplement la TVA (÷ 1,20), qui est reversée à l&apos;État.
        Tu touches ensuite un pourcentage de ce chiffre d&apos;affaires HT selon le barème ci-dessous.
      </p>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
        <div className="flex flex-col">
          <label className="glass-label">Début</label>
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="glass-input w-full"
          />
        </div>
        <div className="flex flex-col">
          <label className="glass-label">Fin (exclusive)</label>
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="glass-input w-full"
          />
        </div>
      </div>

      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Mon chiffre d'affaires HT" v={totals.totalCaHt} />
        <StatCard
          label="Ma commission (brut)"
          v={paiePeriode.total}
          hi
        />
        <StatCard
          label={`Net estimé (après ~${String(params.taux_charges_commercial).replace(".", ",")} % de charges)`}
          v={netDe(paiePeriode.total)}
        />
        <StatCard
          label="Taux moyen obtenu (brut / CA HT)"
          v={totals.tauxEffectifHt}
          suffix="%"
        />
        <StatCard
          label="Commissions TTC sur mes véhicules (payées par les clients)"
          v={totals.totalCommissionTtc}
        />
        <StatCard label="Nb ventes" v={rows.length} suffix="nb" />
        <StatCard
          label="Validations requises"
          v={totals.validationsRequises}
          suffix="nb"
        />
      </section>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">
          Barème de commission client (affiché sur les véhicules)
        </h2>
        <BaremeTable />
      </div>

      <div className="glass-card p-4 space-y-3 max-w-xl">
        <h2 className="font-semibold text-lg text-slate-800">Simulateur barème</h2>
        <div className="flex flex-col gap-2">
          <label htmlFor="simu-prix-net" className="glass-label">
            Prix net vendeur TTC (€)
          </label>
          <input
            id="simu-prix-net"
            type="number"
            inputMode="decimal"
            className="glass-input text-lg w-full"
            placeholder="Ex: 22000"
            value={prixNetSimu}
            onChange={(e) => setPrixNetSimu(e.target.value)}
            min={0}
            step="any"
          />
        </div>
        <p className="text-lg font-semibold">
          <span className="glass-commission-chip">
            Commission recommandée (TTC) : {fmt(commissionSimuleeTtc)}
          </span>
        </p>

      </div>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">
          Ma commission (brut) — tranches progressives
        </h2>
        <p className="text-sm glass-muted">
          Calcul sur le <strong>CA HT cumulé</strong> du commercial sur la période
          ({fmt(totals.totalCaHt)} — somme des bases HT des ventes). Montant affiché
          en <strong>brut</strong>.
        </p>
        {totals.totalCaHt > 0 ? (
          <CommissionCommercialeDetail
            baseHt={paiePeriode.baseHt}
            total={paiePeriode.total}
            breakdown={paiePeriode.breakdown}
          />
        ) : (
          <p className="text-sm glass-muted py-4 text-center">
            Aucun CA HT sur cette période — le tableau des tranches apparaîtra
            dès qu&apos;une vente est enregistrée.
          </p>
        )}
      </div>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">
          Tranches commission commerciale (CA HT)
        </h2>
        <TranchesCommercialeTable />
      </div>

      <div className="glass-card p-4 space-y-3 max-w-2xl">
        <h2 className="font-semibold text-lg text-slate-800">
          Simulateur {LABEL_COMMISSION_COMMERCIALE.toLowerCase()}
        </h2>
        <p className="text-sm glass-muted">
          Saisissez un <strong>CA HT</strong> ou une{" "}
          <strong>commission totale TTC</strong> (Base HT = TTC / 1,20) pour
          estimer ta commission en <strong>brut</strong>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="simu-ca-ht" className="glass-label">
              CA HT (€)
            </label>
            <input
              id="simu-ca-ht"
              type="number"
              inputMode="decimal"
              className="glass-input text-lg w-full"
              placeholder="Ex: 3500"
              value={caHtSimu}
              onChange={(e) => {
                setCaHtSimu(e.target.value);
                if (e.target.value) setCommissionTtcSimu("");
              }}
              min={0}
              step="any"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="simu-commission-ttc" className="glass-label">
              ou Commission totale TTC (€)
            </label>
            <input
              id="simu-commission-ttc"
              type="number"
              inputMode="decimal"
              className="glass-input text-lg w-full"
              placeholder="Ex: 1490"
              value={commissionTtcSimu}
              onChange={(e) => {
                setCommissionTtcSimu(e.target.value);
                if (e.target.value) setCaHtSimu("");
              }}
              min={0}
              step="any"
            />
          </div>
        </div>
        {parsedCommissionTtcSimu > 0 && !parsedCaHtSimu && (
          <p className="text-sm glass-muted">
            Base HT calculée : {fmt(baseHtDepuisTtcSimu)}
          </p>
        )}
        {baseHtSimuEffective > 0 ? (
          <>
            <p className="text-lg font-semibold">
              <span className="glass-commission-chip">
                {LABEL_COMMISSION_COMMERCIALE} : {fmt(paieSimu.total)}
              </span>
            </p>
            <CommissionCommercialeDetail
              baseHt={paieSimu.baseHt}
              total={paieSimu.total}
              breakdown={paieSimu.breakdown}
            />
          </>
        ) : (
          <p className="text-sm glass-muted">
            Entrez un montant pour afficher le détail par tranches.
          </p>
        )}
      </div>

      {isLoading && <p>Chargement…</p>}
      {error && (
        <p className="text-red-600">Erreur: {String(error?.message || error)}</p>
      )}
      {!isLoading && (rows?.length ?? 0) === 0 && (
        <p>Aucune vente sur cette période.</p>
      )}

      <ul className="space-y-2">
        {(rows || []).map((r: any) => (
          <li
            key={r.id}
            className="glass-mandat-row"
          >
            <div className="text-sm glass-muted">
              Vente :{" "}
              {r.date_vente
                ? new Date(r.date_vente).toLocaleDateString("fr-FR")
                : "—"}
            </div>
            <div className="font-medium flex-1">{r.modele ?? "Véhicule"}</div>
            <div className="text-sm">
              CA HT de la vente : {fmt(r.base_ht)}
            </div>
            <div className="text-sm text-commission">
              Commission TTC (client) : {fmt(r.commission_ttc)}
            </div>
            <div className="text-sm glass-muted">
              Barème recommandé (TTC) : {fmt(r.commission_recommandee_ttc)}
            </div>
            {r.validation_requise && (
              <span className="glass-badge-alert">
                Validation requise
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BaremeTable() {
  return (
    <div className="overflow-x-auto">
      <table className="glass-table min-w-full mt-2">
        <thead>
          <tr>
            <th>Prix net vendeur TTC</th>
            <th className="text-right">Commission (TTC)</th>
          </tr>
        </thead>
        <tbody>
          {BAREME_COMMISSION_LABELS.map((row) => (
            <tr key={row.label} className="glass-table-row">
              <td className="whitespace-nowrap">{row.label}</td>
              <td className="text-right text-commission">{fmt(row.montantTtc)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TranchesCommercialeTable() {
  return (
    <div className="overflow-x-auto">
      <table className="glass-table min-w-full mt-2">
        <thead>
          <tr>
            <th>Tranche CA HT (base cumulée)</th>
            <th className="text-right">Taux commission</th>
          </tr>
        </thead>
        <tbody>
          {TRANCHES_COMMISSION_COMMERCIALE.map((row) => (
            <tr key={row.label} className="glass-table-row">
              <td className="whitespace-nowrap">{row.label}</td>
              <td className="text-right text-commission font-medium">
                {Math.round(row.rate * 100)} %
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatCard({
  label,
  v,
  hi,
  suffix,
}: {
  label: string;
  v: number;
  hi?: boolean;
  suffix?: string;
}) {
  return (
    <div className="glass-kpi items-start text-left">
      <div className="text-xs glass-muted">{label}</div>
      <div
        className={`text-xl font-semibold ${hi ? "text-commission-glow" : "text-slate-800"}`}
      >
        {suffix === "%" ? `${v.toFixed(1)} %` : suffix === "nb" ? String(v) : fmt(v)}
      </div>
    </div>
  );
}

function fmt(n: any) {
  const num = Number.isFinite(n) ? Number(n) : 0;
  return Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(num);
}
