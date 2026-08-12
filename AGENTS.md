<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Budgeting IFGF

Three parts that only connect over HTTP: the Next.js UI (root), an Express API in `backend/`, and a MySQL DB. They share no dependencies — the root and `backend/` each have their own `node_modules`.

## Commands
- Frontend (root): `npm run dev` → http://localhost:3000; `npm run lint` (eslint flat config); `npm run build`. No tests exist.
- Backend (`backend/`): `node index.js` or `npm start` → http://localhost:5000. Needs MySQL up and `backend/.env` (DB_HOST/DB_USER/DB_PASSWORD/DB_NAME, plus optional Mailjet keys). The UI calls a hardcoded `http://localhost:5000/api` (`src/context/AppContext.tsx:79`).
- DB setup: load `database/schema.sql` once, then `node database/migrate_roles_v2.js` (reads `backend/.env`). The backend additionally auto-creates `user_departments` and reseeds the 7 departments on startup.

## Architecture
- Single-page app: `src/app/page.tsx` swaps sections by `activeMenu` (dashboard/po/lpj/profile/users/role/settings). All shared state and API calls live in `src/context/AppContext.tsx`; components are dumb.
- Login is client-side only: plaintext email/password matched against users fetched from `/api/users`. The backend has no auth. UI copy is Indonesian; money formats via `formatRupiah`.
- Role names are exact strings stored in both `users.role` and the `roles` table: `Super Admin`, `Admin`, `Budget Manager`, `Approval`, `Requester`. PO approval and approver emails depend on these exact values plus department membership (`user_departments`).
- PO email notification is a **fixed 4-step sequential chain** (regardless of department): `pending_1` → `drew.handsome@gmail.com`, `pending_2` → `saptomoandre@gmail.com`, `pending_3` → `andre.saptomo@ifgfsemarang.org`, `pending_4` → `registration@ifgfsemarang.org`, then `approved`. Defined in `APPROVAL_CHAIN` in `backend/index.js`.
- Stack: Tailwind CSS v4 (no `tailwind.config`; PostCSS via `@tailwindcss/postcss`), `cn()` in `src/lib/utils.ts`, React Compiler enabled (`next.config.ts`), path alias `@/*` → `src/*`, `use client` everywhere.

## Gotchas
- `database/schema.sql` is stale vs. `backend/index.js`: schema still has `users.departemen_id INT NOT NULL` and `purchase_orders.status ENUM('pending','approved','rejected')`, but the backend inserts users without `departemen_id` and writes statuses `pending_1/2/3/4`. Sourcing schema.sql verbatim and then hitting the API can fail — keep schema edits consistent with backend behavior.
- Mailjet emails are skipped with a console warning (not an error) when keys are placeholder/absent — don't treat that as a bug.
