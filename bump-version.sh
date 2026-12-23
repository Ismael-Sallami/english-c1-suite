#!/usr/bin/env bash
# Pone la misma versión (?v=AAAAMMDDHHMM) a las hojas de estilo y a los módulos del simulador ISE, de los exámenes
# de formato Cambridge y de la guía de IA, para que el navegador no mezcle archivos nuevos con otros de la caché.
set -euo pipefail
cd "$(dirname "$0")/site"
V=$(date +%Y%m%d%H%M)
sed -i -E "s#((href|src)=\"[^\":]*\.(css|js))(\?v=[0-9]+)?\"#\1?v=$V\"#g" ise-digital/index.html ise-digital/recursos.html cambridge/*.html ia/*.html
sed -i -E "s#(from \"\.\.?/[a-z./-]+\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" ise-digital/js/*.js cambridge/app.js ia/*.html
echo "versión $V"
