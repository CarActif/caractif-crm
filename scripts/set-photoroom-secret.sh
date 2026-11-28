#!/usr/bin/env bash
set -euo pipefail

PROJECT_REF="tylvvlzyqiafqgptqxdr"

if [[ -z "${PHOTOROOM_API_KEY:-}" ]]; then
  echo "Définissez PHOTOROOM_API_KEY avant d'exécuter ce script."
  echo "Exemple: PHOTOROOM_API_KEY=sandbox_sk_... ./scripts/set-photoroom-secret.sh"
  exit 1
fi

npx --yes supabase@2.101.0 secrets set \
  "PHOTOROOM_API_KEY=${PHOTOROOM_API_KEY}" \
  --project-ref "${PROJECT_REF}"

echo "Secret PHOTOROOM_API_KEY enregistré sur le projet ${PROJECT_REF}."
