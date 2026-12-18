# Image produksi (ACUAN bagian 10). Build: docker compose up -d --build
FROM node:22-alpine AS base
# Prisma butuh OpenSSL; tzdata supaya jam sistem/log juga WIB.
RUN apk add --no-cache openssl tzdata
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# CLI prisma (devDependency, tidak ikut output standalone) untuk
# `npx prisma migrate deploy` dan `npx prisma db seed` di container produksi.
# Versinya diambil dari package-lock.json supaya sama dengan @prisma/client.
# Harus ada di /app/node_modules: kalau tidak, npx mengunduh prisma versi
# terbaru dari npm (beda major, perintahnya ditolak).
FROM base AS prisma-cli
WORKDIR /opt/prisma-cli
COPY package-lock.json /tmp/package-lock.json
RUN npm init -y >/dev/null \
  && npm install --omit=dev --no-audit --no-fund \
     "prisma@$(node -p "require('/tmp/package-lock.json').packages['node_modules/prisma'].version")"

FROM base AS run
ENV NODE_ENV=production TZ=Asia/Jakarta PORT=3000 HOSTNAME=0.0.0.0 \
    NPM_CONFIG_UPDATE_NOTIFIER=false PRISMA_HIDE_UPDATE_MESSAGE=1
COPY --from=prisma-cli /opt/prisma-cli/node_modules ./node_modules
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=build /app/node_modules/bcryptjs ./node_modules/bcryptjs
USER node
EXPOSE 3000
CMD ["node", "server.js"]
