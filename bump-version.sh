#!/usr/bin/env bash
# Pone la misma versión (?v=AAAAMMDDHHMM) a style.css, app.js y todos los imports del simulador,
# para que el navegador no mezcle archivos nuevos con otros antiguos de la caché.
set -euo pipefail
cd "$(dirname "$0")/site/ise-digital"
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(href=\"style\.css)(\?v=[0-9]+)?\"#\1?v=$V\"#; s#(src=\"js/app\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#" index.html recursos.html
sed -i -E "s#(from \"\./[a-z]+\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" js/*.js
echo "versión $V"
