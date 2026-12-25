#!/bin/sh
# Publica a app na Cloudflare Pages (saladeespera.pages.dev).
# Copia só os ficheiros da app para .publicar/ (o README, os scripts e o código do servidor não vão
# como ficheiros do site); as funções do servidor saem de functions/. Precisa de CLOUDFLARE_API_TOKEN
# e CLOUDFLARE_ACCOUNT_ID no ambiente e do wrangler de package-lock.json (npm ci).
set -e
cd "$(dirname "$0")/.."
rm -rf .publicar && mkdir .publicar
cp -r index.html privacidade.html moderar.html manifest.webmanifest sw.js css js img sons fonts licencas _headers 404.html robots.txt cartao.jpg ./*.png .publicar/
# O resumo do que se publica entra no sw.js: qualquer alteração dá uma versão nova a quem já tem a app (ver sw.js).
resumo=$(cd .publicar && find . -type f ! -name sw.js -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum | cut -c1-10)
sed -i "s/CONTEUDO = \"\"/CONTEUDO = \"$resumo\"/" .publicar/sw.js
grep -q "CONTEUDO = \"$resumo\"" .publicar/sw.js
# Primeiro o Worker das salas de corridas (corridas/), porque o site liga-se a ele. A chave precisa também da permissão para Workers.
npx --no-install wrangler deploy -c corridas/wrangler.toml
npx --no-install wrangler pages deploy .publicar --project-name saladeespera --branch main --commit-dirty=true
