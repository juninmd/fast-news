FROM node:22-alpine AS builder
# better-sqlite3 compila se nao houver binario pronto (igual ao Dockerfile da raiz)
RUN apk add --no-cache python3 make g++
RUN npm install -g pnpm@10

WORKDIR /app
COPY package.json pnpm-lock.yaml .npmrc ./
# GitHub Packages token for @juninmd/*: a BuildKit secret, never a layer.
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc pnpm install --frozen-lockfile

COPY tsconfig.json ./
COPY src ./src
RUN pnpm run build && pnpm prune --prod

# ─── Runtime ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime

WORKDIR /app
COPY package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

ENV NODE_ENV=production

EXPOSE 3001

CMD ["node", "dist/index.js"]

USER node
 # DS-0002
