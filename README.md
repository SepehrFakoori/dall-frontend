# Dall workspace

The React workspace includes role-based dashboards, user onboarding, department and team assignments, permission management, bank accounts, and separate registers for received and issued checks. The language switch persists the selection on the device and applies English LTR or Persian RTL across the interface.

## Run with Docker Compose

Run the command for your environment from the repository root. Each file uses the shared Dockerfile and defines its own Compose project, network, and host port. You can start or stop one environment independently, or run all three on the same machine.

| Environment | Start command                                              | Frontend                | Default API upstream               |
| ----------- | ---------------------------------------------------------- | ----------------------- | ---------------------------------- |
| Development | `docker compose -f compose.development.yaml up --build -d` | <http://127.0.0.1:5173> | `http://host.docker.internal:8000` |
| Staging     | `docker compose -f compose.staging.yaml up --build -d`     | <http://127.0.0.1:8081> | `https://staging.dall.ir`          |
| Production  | `docker compose -f compose.production.yaml up --build -d`  | <http://127.0.0.1:8080> | `https://api.dall.ir`              |

Use the same `-f` flag with `logs -f`, `ps`, or `down`. For example, `docker compose -f compose.staging.yaml down` stops staging. The production and staging ports bind to loopback by default for use behind a reverse proxy on the host.

Development runs Vite. For hot reload, run `docker compose -f compose.development.yaml up --build --watch`. Staging and production serve optimized assets through Nginx and keep API requests on the frontend origin. Each environment expects its own reachable Dall backend. [Docker Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/)

For overrides, copy `.env.example` to `.env` or pass an edited copy via `docker compose --env-file <path> -f <compose-file> up --build -d`. The `DALL_DEV_`, `DALL_STAGING_`, and `DALL_PROD_` prefixes identify the environment affected by each setting. Replace legacy `FRONTEND_PORT` and `BACKEND_BASE_URL` Compose settings with the corresponding prefixed keys. Use `*_API_MODE=django` for Django session authentication and rebuild staging or production after an API setting changes.

For a development walkthrough without a backend, set `DALL_DEV_API_MODE=mock`, or build the standalone demo image. Sign in with one of the [sample accounts](#sample-accounts).

```sh
docker build --build-arg FRONTEND_ENV=demo -t dall-frontend:demo .
docker run --rm -p 127.0.0.1:8080:8080 dall-frontend:demo
```

## Run with your backend

1. Start your Dall backend. The frontend defaults to `http://127.0.0.1:8000`.
2. Open PowerShell in the extracted frontend folder. Use Node.js 24 and pnpm 11.25.0. If needed, install pnpm with `npm install --global pnpm@11.25.0`.
3. Install dependencies and start the frontend.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Open the address printed by Vite, usually `http://127.0.0.1:5173`, and sign in with an account from your backend. For a backend at another address or under a URL prefix, run `Copy-Item env/.env.sample env/.env.dev`, then uncomment and set `BACKEND_BASE_URL` before starting Vite.

## Frontend architecture

- `src/app` owns routing, the workspace shell, and role-based navigation. Route modules load on demand. The signed-in workspace has an account-scoped React Query cache for feature data.
- `src/features` owns the account, People, Finance, and Settings screens. People and Finance keep their API adapters, input schemas, and demo records beside their screens.
- `src/shared` owns session handling, the HTTP client, reusable controls, and preferences. `src/styles/tokens.css` provides shared design tokens, and `src/shared/i18n` provides the English and Persian labels.
- `config/api-proxy.ts` defines how Vite and Nginx forward same-origin API requests. The app selects the authentication adapter at startup. Staging and production build with JWT or Django authentication.

## Date and time handling

The calendar preference controls both display and date entry. Check due dates support Gregorian (Miladi) and Solar Hijri (Shamsi). The Shamsi field accepts Latin, Persian, and Arabic-Indic digits. The browser's native date picker is used for Gregorian dates.

- **Date-only fields** such as check due dates use ISO `YYYY-MM-DD` on the wire and in demo storage. The client converts the selected calendar to its ISO equivalent on save. A time zone change leaves this date unchanged.
- **Date-time fields** represent exact instants. `toUtcTimestamp` converts a local date and clock time in the selected calendar and time zone to a UTC timestamp ending in `Z`. Skipped and repeated local times at daylight-saving transitions return a validation failure. `formatApiTimestamp` converts an incoming timestamp with an explicit offset into the user's calendar and time zone. The Settings preview uses this path. The current Finance forms have no editable timestamp fields.

Shared date conversion lives in `src/shared/date-time.ts` and uses the [Temporal polyfill](https://github.com/fullcalendar/temporal-polyfill/tree/main/polyfill). Check the calendar and time zone conversions using the tests in that directory.

## Rial and toman amounts

Choose **Rial** or **Toman** under **Settings → Currency**. The choice is saved for each signed-in account in this browser and applies to check lists, check forms, and the settings preview. Check amounts travel as rial decimal strings with up to 8 whole digits and 2 decimal places. One toman represents 10 rials, and exact conversion preserves up to 3 decimal places in toman. Persian and Arabic-Indic digits are accepted for entry. [Bundesbank exchange rate statistics](https://www.bundesbank.de/resource/blob/991446/a426de828c12534f30069276619a7d00/472B63F073F071307366337C94F8C870/2026-03-16-11-03-23-wechselkursstatistik-data.pdf)

## Sample accounts

For a standalone walkthrough, run `pnpm demo`. The sample accounts all use `Dall-Demo-2026`.

| Username       | Dashboard                       |
| -------------- | ------------------------------- |
| `demo`         | Organization administrator      |
| `hr-demo`      | HR                              |
| `finance-demo` | Finance department chief        |
| `member-demo`  | Finance member with view access |

Use **Sign out** to switch roles while testing onboarding and grants in the same tab. The demo keeps test accounts, credential verifiers, and changes to their memberships and grants in memory until a full reload. Finance sample records are stored in the browser.

## People and permission API

**Organization members** uses the DEV tenant API. Select a tenant from `GET /tenant/`, add an existing user from `GET /users/` with `POST /tenant/{tenantId}/memberships/`, or create a user and membership together with `POST /tenant/{tenantId}/memberships/create-user/`.

The People and Permissions screens use the following contract for department assignments and grants when the session supplies `workspace_access.version: 1`.

- In `GET /users/me/` or the authenticated Django session user, supply `workspace_access` as defined in `src/shared/workspace-access.ts`. Roles select a dashboard. `permissions` and `manage_permissions` control which links and actions are available. An administrator or CEO maps to the `admin` dashboard.
- `GET /organizations/{organizationId}/people/` returns the authorized roster, visible departments and teams, and assignable department IDs. Each member includes their organization and department grants and the grant codes the actor may change, as defined in `src/features/people/model.ts`.
- `POST /organizations/{organizationId}/people/` accepts `username`, `password`, `department_id` and `team_id`. Create the account and its membership in one transaction. Return the member view.
- `PATCH /organizations/{organizationId}/people/{memberId}/membership/` accepts `department_id` and `team_id` and returns the member view. Clear department grants when the department changes.
- `PATCH /organizations/{organizationId}/people/{memberId}/permissions/` accepts the expected `department_id` and `changes`. Each change identifies the `organization` or `department` scope and includes `grant` and `revoke` arrays. Apply the set changes atomically and reject conflicting department updates. Return the member view.

The backend must authorize the actor, organization, target membership, scope and each grant on every write. Department chiefs can delegate only permitted finance grants to members of their own department. HR onboarding and membership rights are organization grants. Passwords are write-only. The React route and action guards reflect server capabilities.

## Finance API

Finance tables request one Django page at a time with the `page` parameter and use the API's `count`, `next`, `previous`, and `results` fields. Selectors and text search load the additional pages they need.

The bank account adapter uses `/finance/bank-accounts/` for list, detail, create, update and delete. The form sends `bank_name`, `branch_name`, `account_number`, `iban`, `tenant` and `account_type`. It loads tenants from `/tenant/` and account types from `/finance/accounts-types/`. **Bank accounts → Account types** manages those types by tenant.

The received and issued registers use `/finance/checks/` and `/finance/checks/{id}/` for list, detail, create, update and delete. The registers send the selected `type` and `status` IDs and the inclusive `date_from` and `date_to` bounds as Gregorian ISO dates. The date pickers default to Solar Hijri and follow the calendar selected in Settings. The form sends `drawer` for received checks and `payee` for issued checks. The API accepts amounts from 1 through 999,999,999,999,999,999 as JSON integers in rials. The form converts toman entries to whole rials and preserves the integer through the request and response.

**Finance → Check management → Check setup** manages the records served by `/finance/checks-types/` and `/finance/checks-status/`. Create at least one type and one status for each tenant and direction that records checks. A check's type determines its register, and the form offers statuses from the same tenant and direction.

The DEV API uses bearer tokens from `POST /login/`, `POST /refresh/` and `POST /logout/`, and exposes the signed-in profile at `/users/me/`. The frontend keeps the access token in memory and the refresh token in tab-scoped session storage. A reload uses the refresh token to restore the session. Deployments that expose the existing Django session endpoints can opt into `VITE_API_MODE=django`.

## Vite environments outside Compose

| Environment | Override file      | Default upstream          | Build                    |
| ----------- | ------------------ | ------------------------- | ------------------------ |
| Development | `env/.env.dev`     | `http://127.0.0.1:8000`   | `pnpm build:development` |
| Staging     | `env/.env.staging` | `https://staging.dall.ir` | `pnpm build:staging`     |
| Production  | `env/.env.prod`    | `https://api.dall.ir`     | `pnpm build:production`  |

Copy `env/.env.sample` to the corresponding location to override a default. Process environment values take precedence. The same-origin API mount defaults to `/api`. Vite and the packaged Nginx server strip this mount when forwarding to the upstream. For example, `/api/finance/bank-accounts/` forwards to `/finance/bank-accounts/`. For a static host, configure the gateway to forward API requests before the SPA fallback. Use `pnpm preview --mode dev`, `pnpm preview --mode staging`, or `pnpm preview --mode prod` to preview the matching build.

`docker build` uses production by default. To select staging, run `docker build --build-arg FRONTEND_ENV=staging -t dall-frontend .`. The container serves the app on port 8080.

## Verification

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm test:e2e
pnpm build
```

Browser tests use installed Google Chrome and include the demo and intercepted DEV API workflows. Finance code lives in `src/features/finance`, including API adapters, form schemas, and register screens. Shared preferences and the typed English and Persian dictionaries live in `src/shared`.
