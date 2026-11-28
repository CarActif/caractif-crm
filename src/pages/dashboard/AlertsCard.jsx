import React from "react";

function daysSince(dateString) {
	const date = new Date(dateString);
	const now = new Date();
	const diff = Math.floor((now - date) / (1000 * 60 * 60 * 24));
	return diff;
}

export default function AlertsCard({ mandats = [] }) {
	const alerts = mandats.filter(m => {
		if (m.statut !== "Publié") return false;
		const datePub = m.date_publication || m.created_at;
		if (!datePub) return false;
		return daysSince(datePub) > 60;
	});

	return (
		<div className="glass-card p-4 max-h-80 overflow-auto">
			<h3 className="font-bold text-orange-700 mb-2 text-lg">Mandats en retard</h3>
			{alerts.length === 0 ? (
				<div className="glass-muted text-sm">Aucun mandat en retard.</div>
			) : (
				<ul className="space-y-2">
					{alerts.map(m => (
						<li key={m.id} className="glass-mandat-row text-xs sm:text-base">
							<div>
								<span className="font-bold text-slate-800">{m.marque} {m.modele}</span>
							</div>
							<div className="glass-muted text-xs sm:text-sm">
								en ligne depuis {daysSince(m.date_publication || m.created_at)} jours
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
