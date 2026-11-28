import { useMemo } from 'react';
import { supabase } from "@/supabaseClient";
import { fetchMesVehicules } from "@/lib/fetchMesVehicules";
import { enrichirMandatCommission, agregerFacturation } from "@/lib/commission";
import { enrichValidationRequise } from "@/lib/commissionForm";
import { MANDAT_FACTURATION_SELECT } from "@/lib/mandatSelect";
import { isDateVenteInPeriod } from "@/lib/mandatDates";
import { useQuery } from '@tanstack/react-query';

/** Mandats dont la date_vente tombe dans la période [startDate, endDate). */
export function filterMandatsByVentePeriod(
  rows: any[],
  startDate: string,
  endDate: string
) {
  return (rows ?? []).filter((row) =>
    isDateVenteInPeriod(row.date_vente, startDate, endDate)
  );
}

export async function fetchSoldMandates(
  startDate: string,
  endDate: string,
  userId?: string,
  isAdmin = false
) {
  let data: any[] = [];

  if (!isAdmin) {
    const all = await fetchMesVehicules();
    data = filterMandatsByVentePeriod(all, startDate, endDate);
  } else {
    const res = await supabase
      .from('mandats')
      .select(MANDAT_FACTURATION_SELECT)
      .not('date_vente', 'is', null)
      .gte('date_vente', startDate)
      .lt('date_vente', endDate);
    if (res.error) throw res.error;
    data = filterMandatsByVentePeriod(res.data ?? [], startDate, endDate);
  }

  return data;
}

export function mapRowsEnrichis(rows: any[]) {
  return rows.map((r) => enrichirMandatCommission(enrichValidationRequise(r)));
}

export function aggregateTotals(rows: ReturnType<typeof enrichirMandatCommission>[]) {
  const agg = agregerFacturation(rows);
  return {
    totalCommissionTtc: agg.totalCommissionSaisieTtc,
    totalCaHt: agg.totalCaHt,
    totalCommissionCommercialeHt: agg.totalCommissionCommercialeHt,
    totalCommissionSaisieHt: agg.totalCommissionSaisieHt,
    totalCommissionBaremeHt: agg.totalCommissionBaremeHt,
    totalCommissionBaremeTtc: agg.totalCommissionBaremeTtc,
    tauxEffectifHt: agg.tauxEffectifHt,
    validationsRequises: agg.validationsRequises,
    nbVentes: agg.nbVentes,
  };
}

export function useFacturation(
  startDate: string,
  endDate: string,
  userId?: string,
  isAdmin = false
) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['facturation', startDate, endDate, userId, isAdmin],
    queryFn: () => fetchSoldMandates(startDate, endDate, userId, isAdmin),
  });

  const rows = useMemo(() => (data ? mapRowsEnrichis(data) : []), [data]);
  const totals = useMemo(() => aggregateTotals(rows), [rows]);

  return { rows, totals, isLoading, error };
}
