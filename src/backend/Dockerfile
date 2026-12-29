FROM node:22 AS build

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .
RUN npm run build

FROM node:22-slim AS run

WORKDIR /app

ENV MALLOC_ARENA_MAX=2

RUN apt-get update && apt-get install -y --no-install-recommends \
      libheif-examples \
      libraw-bin \
    && if apt-cache show libheif-plugin-libde265 >/dev/null 2>&1; then \
         apt-get install -y --no-install-recommends libheif-plugin-libde265; \
       fi \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/package.json /app/package-lock.json* ./
RUN npm ci --omit=dev && chown -R node:node /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/scripts ./scripts

USER 1000:1000

EXPOSE 8080

CMD ["sh", "-c", "node scripts/database.js && exec node dist/server.js"]
