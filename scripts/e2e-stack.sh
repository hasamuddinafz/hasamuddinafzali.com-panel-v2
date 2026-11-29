#!/bin/sh
# Builds the production images of the API and this panel, starts the whole stack on this
# machine and runs the end to end tests against it. The API repository must be next to this
# one, or set API_DIR. The data of this test stack is removed first and last.
set -eu

panel="$(cd "$(dirname "$0")/.." && pwd)"
api="$(cd "$panel" && cd "${API_DIR:-../api}" && pwd)"

compose() {
  # A project name of its own, so a real stack on the same machine is never touched.
  docker compose --project-name afzali-e2e \
    -f "$api/deploy/docker-compose.yml" -f "$api/deploy/docker-compose.ci.yml" \
    --env-file "$api/deploy/ci.env" "$@"
}

finish() {
  status=$?
  if [ "$status" -ne 0 ]; then compose logs --tail 100 api admin || true; fi
  compose down --volumes --remove-orphans || true
  exit "$status"
}

compose down --volumes --remove-orphans
trap finish EXIT

compose build api
# The tag the test settings of the API repository ask for.
docker build --tag ghcr.io/local/afzali-admin:ci \
  --build-arg VITE_API_URL=http://localhost:5080 \
  --build-arg VITE_WEBSITE_URL=http://localhost:3000 "$panel"
compose up -d --wait db
compose run --rm api migrate
compose run --rm api create-owner
compose up -d --wait

cd "$panel"
E2E_EXTERNAL=1 E2E_ADMIN_URL=http://localhost:5081 E2E_API_URL=http://localhost:5080 corepack pnpm exec playwright test
