FROM node:24-alpine AS base

FROM base AS deps
WORKDIR /app
ARG NPM_REGISTRY=https://repo.huaweicloud.com/repository/npm/
ARG NODE_DISTURL=https://repo.huaweicloud.com/nodejs
ENV npm_config_registry=$NPM_REGISTRY \
    NODEJS_ORG_MIRROR=$NODE_DISTURL
COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN apk add --no-cache python3 make g++ \
    && npm ci \
    && apk del python3 make g++

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY server/ ./server/
COPY client/ ./client/
COPY README.md README.zh.md ./
RUN npm run build \
    && npm prune --omit=dev

FROM base AS runner
RUN apk add --no-cache su-exec \
    && addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 appuser
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./server/
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/README.md /app/README.zh.md ./
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 3000
ENV PORT=3000
ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "server/dist/index.js"]
