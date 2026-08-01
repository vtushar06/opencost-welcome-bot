# syntax=docker/dockerfile:1.7

# ---------- builder ----------------------------------------------------------
# Compiles TypeScript and prunes dev dependencies. Pinned to a current LTS
# Alpine image; the runtime stage below is distroless so we trade Alpine's
# musl quirks only inside the build sandbox.
FROM node:25-alpine AS builder

WORKDIR /app

# Install dependencies in a separate layer so source changes do not bust the
# npm cache.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Build the TypeScript sources, then drop dev dependencies before copying the
# node_modules tree forward to the runtime stage.
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---------- runtime ----------------------------------------------------------
# Distroless: no shell, no package manager, no extraneous binaries, and a
# non-root default user. Shrinks the CVE surface to roughly libc + Node.
FROM gcr.io/distroless/nodejs20-debian12:nonroot AS runtime

WORKDIR /app

# Copy only what the runtime needs.
COPY --from=builder --chown=nonroot:nonroot /app/node_modules ./node_modules
COPY --from=builder --chown=nonroot:nonroot /app/dist ./dist
COPY --from=builder --chown=nonroot:nonroot /app/package.json ./package.json

USER nonroot

# Health server defaults to 3000; container orchestrators expect it exposed
# even though Socket Mode means there is no public inbound traffic.
EXPOSE 3000

ENV NODE_ENV=production \
    LOG_LEVEL=info

# Distroless images use node as the entrypoint, so we pass only the script.
CMD ["dist/index.js"]
