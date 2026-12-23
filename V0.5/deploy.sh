#!/bin/bash
# deploy.sh — build the SAPUI5 frontend and push PowerMap to BTP CF. Usage: bash deploy.sh
set -e
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"

echo "→ Build frontend (webapp/dist)..."
npm run build

echo "→ cf push..."
cf push

cf app powermap | grep routes
