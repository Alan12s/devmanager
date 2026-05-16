#!/usr/bin/env bash
# migrate.sh — Limpia archivos de DevManager v1 y prepara para v2
# Ejecutar DESDE la carpeta del proyecto: bash migrate.sh

set -euo pipefail

echo ""
echo "DevManager — Migración v1 → v2"
echo "================================"
echo ""

# Archivos v1 que ya no existen en v2
OLD_FILES=(
  "src/index.html"
)

# Directorios que v1 no tenía y v2 necesita (se crean solos, solo info)
echo "Eliminando archivos de v1..."
for f in "${OLD_FILES[@]}"; do
  if [ -f "$f" ]; then
    rm "$f"
    echo "  Eliminado: $f"
  fi
done

echo ""
echo "Instalando dependencias..."
npm install --silent

echo ""
echo "OK — Proyecto listo. Ejecuta: npm start"
echo ""
