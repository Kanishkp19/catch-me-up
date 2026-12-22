#!/bin/sh
# Puts the film together in dist/. Run after changing anything in src/.
set -e
cd "$(dirname "$0")"
mkdir -p dist
npx esbuild src/film.js --bundle --minify --outfile=dist/film.js --log-level=warning
cp node_modules/gsap/dist/gsap.min.js node_modules/@fontsource/nunito/files/nunito-latin-[78]00-normal.woff2 dist/
cp ../video/assets/*.jpg dist/
ffmpeg -v error -y -i sound/mix-raw.wav -af loudnorm=I=-16:TP=-1.5 -ar 48000 -ac 2 sound/mix.wav
cp sound/mix.wav dist/
length=$(node -p "require('./src/timing.json').length")
images=$(cd ../video/assets && for f in *.jpg; do printf '<img data-shot="%s" src="%s" alt="">' "${f%.jpg}" "$f"; done)
awk -v l="$length" -v i="$images" '{ gsub(/@LENGTH@/, l); gsub(/@IMAGES@/, i); print }' page.tmpl > dist/index.html
