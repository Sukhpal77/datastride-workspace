FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build \
    && npm prune --omit=dev \
    && mkdir -p /data/files \
    && chown -R node:node /app /data/files

ENV NODE_ENV=production
EXPOSE 3000
USER node

CMD ["node", "dist/apps/api/src/server.js"]
