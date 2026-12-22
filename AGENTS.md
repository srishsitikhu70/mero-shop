# Mero Shop — AI Development Guidelines

## Repository

This is a pnpm monorepo.

- Applications live under `apps/` (`apps/api`, `apps/web`).
- Shared packages live under `packages/`.

## Architecture

The backend (`apps/api`) is a NestJS + Prisma modular monolith.
The frontend (`apps/web`) is a Next.js App Router storefront and admin dashboard.

## Commands

Run from the repository root:

- `pnpm lint` — Lint all workspace packages
- `pnpm build` — Build all workspace packages
- `pnpm test` — Run backend unit tests
- `pnpm dev:api` — Start API in watch mode
- `pnpm dev:web` — Start web app in dev mode
