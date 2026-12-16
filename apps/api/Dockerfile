# Multi-stage Dockerfile for NestJS API
FROM node:24-alpine AS base
RUN npm install -g pnpm
WORKDIR /app

# Development stage
FROM base AS development
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm --filter api install --frozen-lockfile
COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN pnpm exec prisma generate --config prisma7.config.ts
EXPOSE 4000
CMD ["pnpm", "start:dev"]

# # Build stage
# FROM base AS build
# COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# COPY apps/api/package.json ./apps/api/
# RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm --filter api install --frozen-lockfile
# COPY apps/api ./apps/api
# WORKDIR /app/apps/api
# RUN pnpm exec prisma generate --config prisma7.config.ts
# RUN pnpm run build

# # Production stage
# FROM base AS production
# RUN npm install -g pnpm
# WORKDIR /app
# ENV NODE_ENV=production
# COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# COPY apps/api/package.json ./apps/api/
# RUN pnpm --filter api install --prod --frozen-lockfile
# COPY --from=build /app/apps/api/dist ./apps/api/dist
# COPY --from=build /app/apps/api/prisma ./apps/api/prisma
# COPY --from=build /app/apps/api/prisma7.config.ts ./apps/api/prisma7.config.ts
# WORKDIR /app/apps/api
# EXPOSE 4000
# CMD ["node", "dist/main.js"]
