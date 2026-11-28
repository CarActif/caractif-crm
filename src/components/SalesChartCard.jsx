import React from "react";
import StockListCard from "../pages/dashboard/StockListCard";
import LastSoldListCard from "../pages/dashboard/LastSoldListCard";

/** Bloc dashboard : listes stock & dernières ventes. */
export default function SalesChartCard({ mandats = [] }) {
  return (
    <div className="grid md:grid-cols-2 gap-4 w-full">
      <StockListCard mandats={mandats} />
      <LastSoldListCard mandats={mandats} />
    </div>
  );
}
