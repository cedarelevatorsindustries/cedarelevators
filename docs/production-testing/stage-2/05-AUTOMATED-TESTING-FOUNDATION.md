# 05 — Automated Testing Foundation

**Status:** `LOCALLY VERIFIED`

---

## 1. Installed Testing Dependencies (`devDependencies`)

Installed via `pnpm add -D`:
- `vitest` (`^5.1.2`)
- `@vitest/coverage-v8` (`^5.1.2`)
- `vite-tsconfig-paths` (`^6.1.1`)
- `@testing-library/react` (`^16.3.3`)
- `jsdom` (`^31.0.1`)

No Jest packages were installed; Vitest is the single authoritative TypeScript unit/API/integration test runner, alongside Node's built-in `node:test` runner for existing `.mjs` structural contract tests.

---

## 2. Vitest Configuration (`vitest.config.ts`)

- Resolves `@/` TypeScript path aliases via `vite-tsconfig-paths`.
- Includes `src/**/__tests__/**/*.test.{ts,tsx}`, `tests/unit/**/*.test.{ts,tsx}`, `tests/security/**/*.test.{ts,tsx}`, and `tests/integration/**/*.test.{ts,tsx}`.
- Excludes `tests/*.test.mjs` (run by `pnpm run test:contracts`) and `tests/staging/**` (run explicitly by `pnpm run test:staging` against Staging only).
- Configures `v8` coverage (`text`, `json-summary`, `html`) over core business/security modules (`src/lib/auth/**`, `src/lib/utils/**`, `src/lib/quote-state-machine.ts`, `src/lib/catalog/filter-utils.ts`, `src/lib/media/upload-session.ts`).

---

## 3. Test Directory Structure

```text
src/
  lib/auth/__tests__/admin-three-layer-auth.test.ts   # Migrated to Vitest (9 tests)
  lib/catalog/__tests__/filter-utils.test.ts          # Migrated to Vitest (14 tests)
tests/
  *.test.mjs                                          # 9 existing Node contract suites (43 tests)
  unit/
    business-logic.test.ts                            # Pricing, GST, state machine, SKU, GSTIN, RBAC, secret, staging guard (18 tests)
  security/
    admin-api-auth-matrix.test.ts                     # 24 Admin API route cases x 3 identities + retired 410 + cron 401/200 (76 tests)
    server-actions-auth.test.ts                       # 27 Server Actions + sku-generator auth-before-DB proofs (56 tests)
  integration/
    guest-quotes-and-attachments.test.ts              # POST /api/quotes + POST/DELETE /api/media/quote-attachment (13 tests)
  staging/
    rls-and-rpc.staging.test.ts                       # Staging-only Supabase RLS & Storage bucket suite (4 tests, guarded)
```

---

## 4. Standardized PNPM Scripts (`package.json`)

| Script | Command | Purpose |
|---|---|---|
| `pnpm test` | `vitest run` | Run all local unit, security, and API integration tests |
| `pnpm run test:watch` | `vitest` | Watch mode during development |
| `pnpm run test:coverage` | `vitest run --coverage` | Run Vitest with V8 coverage report |
| `pnpm run test:contracts` | `node --test tests/*.test.mjs` | Run existing Node static/contract test suite |
| `pnpm run test:staging` | `vitest run tests/staging` | Run Staging-only Supabase RLS & Storage tests (guarded) |
| `pnpm run typecheck` | `tsc --noEmit` | Full TypeScript type verification |
| `pnpm run lint` | `eslint src` | ESLint verification across `src/` |
| `pnpm build` | `next build --webpack` | Production Next.js build verification |
