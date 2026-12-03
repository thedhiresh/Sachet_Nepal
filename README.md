# Sachet Nepal

**Stay alert before disaster strikes**

Sachet Nepal is a community water-level monitoring prototype for Nepal. It combines a React web application, an Express API, MongoDB persistence, and an optional ESP32 sensor integration. The website presents readings, SAFE / ALERT / DANGER zones, nearby resource listings, weather information, and preparedness content.

> **Safety notice:** This prototype is not a certified flood forecast or official warning service. Readings and thresholds require field calibration. Follow government and local-authority guidance. Seeded contact details and map locations are editable placeholders and must be verified before use. Keep the ESP32's on-device display and indicators working independently of the website and network. Have qualified professionals handle electrical equipment.

## Contents

- [Features and limitations](#features-and-limitations)
- [Technology and architecture](#technology-and-architecture)
- [Requirements](#requirements)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Run and verify](#run-and-verify)
- [Project directory guide](#project-directory-guide)
- [Pages and navigation](#pages-and-navigation)
- [Database](#database)
- [API reference](#api-reference)
- [Sensor and alert behavior](#sensor-and-alert-behavior)
- [Typography and color theme](#typography-and-color-theme)
- [How to change the website](#how-to-change-the-website)
- [Tests and production build](#tests-and-production-build)
- [Troubleshooting](#troubleshooting)
- [Deploy on Vercel](#deploy-on-vercel)
- [Deployment checklist](#deployment-checklist)

## Features and limitations

- Public landing and support pages, account registration and login, a signed-in dashboard, and an administrator area.
- Rapti status, history, alerts, and editable nearby places. Local development uses Socket.IO updates; Vercel uses periodic polling.
- A Koshi demo region with static example status. It is not connected to a live sensor.
- Server-side threshold configuration with hysteresis to reduce rapid state changes near a boundary.
- Current weather and air quality from Open-Meteo, cached in memory by the API for five minutes.
- OpenStreetMap tiles via Leaflet.
- A service worker that can serve the cached application shell when offline. API data, private account information, and sensor readings are not cached.
- An adapter interface for notification providers. No email, SMS, or Telegram delivery provider is configured by default.

Live Rapti readings require a registered device. The application does not predict floods or consume an official authority alert feed. Verify sensor placement, thresholds, emergency numbers, contact details, and local coverage before any real-world pilot.

## Technology and architecture

| Area | Technology |
|---|---|
| Client | React, Vite, React Router, Axios |
| Styling | CSS in `client\src\index.css`, Tailwind configuration in `client\tailwind.config.js` |
| Maps and charts | Leaflet / React Leaflet, Recharts |
| Realtime client | Socket.IO client locally; periodic API polling on Vercel |
| API | Node.js, Express, Socket.IO |
| Data and validation | MongoDB, Mongoose, Zod |
| Authentication | bcrypt password hashing, JWT bearer access tokens |
| Weather | Open-Meteo forecast and air-quality APIs |

During development, Vite serves the client on port `5173` and proxies `/api` and `/socket.io` to the Express API on port `5000`. Express connects to MongoDB using `MONGODB_URI`. The browser never connects directly to MongoDB.

## Requirements

- Node.js 20.19+ or 22.12+ and npm (Vite 8 requirement; newer compatible releases are also suitable).
- MongoDB 6+ running locally, or a MongoDB Atlas database.
- Internet access for Open-Meteo weather/AQI data and OpenStreetMap tiles.
- Optional: an ESP32 sensor, VS Code REST Client extension, and the example requests in `server\rest-client.http`.

Check installed versions:

```powershell
node --version
npm --version
```

## Local setup

Run commands from the repository root (`Sachet_Nepal`).

### 1. Configure the environment

Create the root `.env` file once. It is intentionally ignored by Git:

```powershell
if (-not (Test-Path .env)) { Copy-Item server\.env.example .env }
```

Open `.env` and replace the example values. See [Environment variables](#environment-variables). Generate separate secrets for `JWT_SECRET` and `DEVICE_API_KEY`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Run the command twice and use each result for only one variable. Do not commit `.env` or use example secrets in production.

### 2. Start MongoDB

If MongoDB is installed as a Windows service, check and start it in an elevated PowerShell window if necessary:

```powershell
Get-Service MongoDB
Start-Service MongoDB
```

If you use MongoDB Atlas instead, set `MONGODB_URI` to its connection string, ensure the database user has appropriate access, and allow your development machine in the Atlas network access rules. Do not paste database credentials into source files or share them publicly.

### 3. Install packages and seed initial data

```powershell
npm install
npm run seed
```

The seed creates or updates the Rapti and Koshi regions, the `rapti-main-01` device, default thresholds, the administrator account (only on first creation), and editable placeholder locations. It is safe to re-run for seed data, but it does **not** reset an existing administrator password. It updates the seeded device's API-key hash, so keep `DEVICE_API_KEY` consistent with the key configured on the device.

### 4. Start the website and API

```powershell
npm run dev
```

Open the site at <http://localhost:5173>. Keep the terminal open while using the app; press `Ctrl+C` to stop both development processes.

To run either workspace on its own, use two terminals:

```powershell
npm run dev --workspace=server
npm run dev --workspace=client
```

The server runs on `http://localhost:5000` by default. The Vite proxy is configured for that port. If you change the API port, also update the proxy target in `client\vite.config.js`.

## Environment variables

The template is `server\.env.example`; the application reads the actual configuration from the repository-root `.env`.

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | API port; defaults to `5000`. Keep it aligned with the Vite proxy. |
| `CLIENT_ORIGIN` | No | Comma-separated allowed browser origins for API and Socket.IO CORS. Local default: `http://localhost:5173`. |
| `MONGODB_URI` | Yes | MongoDB connection string, e.g. `mongodb://127.0.0.1:27017/sachet-nepal`. |
| `JWT_SECRET` | Yes | Secret used to sign access tokens; must be at least 32 characters. Use a unique random value. |
| `JWT_EXPIRES_IN` | No | JWT lifetime understood by `jsonwebtoken`; defaults to `1h`. |
| `DEVICE_API_KEY` | Required for seed/device | Shared secret for sensor ingestion. The database stores a bcrypt hash of the key. |
| `ADMIN_EMAIL` | Required for seed | Email for the initial administrator account. |
| `ADMIN_PASSWORD` | Required for seed | Initial administrator password; at least 12 characters. The seed does not change it for an existing account. |
| `ADMIN_NAME` | No | Display name for the initial administrator; defaults to `Site Administrator`. |
| `VITE_REALTIME_ENABLED` | No | Frontend build-time flag. Set to `false` on Vercel to use polling instead of Socket.IO. |

The values in `.env.example` are documentation placeholders, not secure credentials. Replace them before seeding or running outside an isolated local development setup.

## Run and verify

Check API and database connectivity:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

When MongoDB is connected, the response is similar to:

```json
{"status":"ok","database":1}
```

`database: 1` is Mongoose's connected state. A `503` response means the API cannot currently use MongoDB. Check that the database is running and `MONGODB_URI` points to the correct database.

Useful URLs:

| URL | Purpose |
|---|---|
| `http://localhost:5173` | Website |
| `http://localhost:5000/api/health` | API and MongoDB health |
| `http://localhost:5000/api/settings` | Current public alert thresholds |
| `http://localhost:5000/api/regions/rapti/status` | Rapti status |
| `http://localhost:5000/api/regions/koshi/status` | Static Koshi demo status |

The API root (`http://localhost:5000/`) is not a website route and may return `404`; use port `5173` for the frontend.

## Project directory guide

```text
Sachet_Nepal\
|-- client\                         React + Vite frontend workspace
|   |-- public\                     Manifest, service worker, static icons
|   |-- src\
|   |   |-- assets\                 Images and imported static assets
|   |   |-- components\             Shared navigation, map, dashboard layout
|   |   |-- lib\                    API client, auth, map helpers, hooks, content
|   |   |-- pages\                  Landing, auth, dashboard, support, admin pages
|   |   |-- App.jsx                 Route definitions and theme/language state
|   |   |-- index.css               Global styles, design tokens, responsive rules
|   |   `-- main.jsx                React entry point and service-worker registration
|   |-- index.html                  HTML shell and page metadata
|   |-- vite.config.js              React plugin and API/Socket.IO development proxy
|   |-- tailwind.config.js          Tailwind scan paths and semantic colors
|   `-- package.json                Frontend dependencies and scripts
|-- server\
|   |-- hardware\                   ESP32 HTTPS reading example
|   |-- src\
|   |   |-- middleware\             JWT authentication and role checks
|   |   |-- models\                 Mongoose schemas and model exports
|   |   |-- routes\                 REST routes, validation, access control
|   |   |-- scripts\                Database seed script
|   |   |-- services\               Zone logic, weather, notifications
|   |   `-- server.js               Express, Socket.IO, CORS, MongoDB startup
|   |-- test\                       Server tests
|   |-- rest-client.http            Sample API requests
|   |-- .env.example                Environment template (copy to root `.env`)
|   `-- package.json                API dependencies and scripts
|-- .env                            Local secrets/configuration; do not commit
|-- package.json                    npm workspaces and root-level scripts
`-- package-lock.json               Locked npm dependency versions
```

`node_modules\` and `client\dist\` are generated and ignored. `client\dist\` is created by the production build.

## Pages and navigation

| Path | Page | Access |
|---|---|---|
| `/` | Landing page | Public |
| `/login` | Sign in | Signed out |
| `/signup` | Create regular account | Signed out |
| `/support` | Support and preparedness information | Public |
| `/dashboard` | Dashboard overview | Signed in |
| `/dashboard/rapti` | Rapti live region dashboard | Signed in |
| `/dashboard/koshi` | Koshi demo dashboard | Signed in |
| `/dashboard/places` | Nearby help directory; supports `?region=koshi` for Koshi demo listings | Signed in |
| `/dashboard/profile` | User profile | Signed in |
| `/admin` | User, settings, review, device and message management | Administrator |

Public registration creates a regular user. Administrator access is assigned by the seed or by an existing administrator. The application has no password-reset endpoint.

## Database

MongoDB stores application records. Mongoose schemas are defined in `server\src\models\index.js`.

| Model | Purpose |
|---|---|
| `User` | Name, normalized email, password hash, role |
| `Region` | Region name, slug, coordinates, and demo/live flag |
| `Device` | Device ID, hashed API key, region link, last-seen and telemetry metadata |
| `Reading` | Distance, optional flow, classified zone, timestamp |
| `Alert` | Region/device and zone-transition history |
| `Settings` | Global alert thresholds |
| `Place` | Region resource name, category, address, phone, coordinates, placeholder flag |
| `Review` | User-submitted rating/comment and administrator approval state |
| `ContactMessage` | Contact form messages and processing status |
| `Subscription` | Region notification contact preferences |

The app does not use a separate migration framework. Schema changes should be backwards-compatible where possible; plan and test any data transformation before applying it to an existing database. Back up production data before schema or seed changes.

The seed is in `server\src\scripts\seed.js`. It creates these demo entities:

- **Rapti · Bharatpur**: configured as a live region, initially awaiting a real reading.
- **Koshi**: demo-only region with static example status.
- **`rapti-main-01`**: seeded Rapti device.
- **Nearby places**: editable placeholder data. Names, numbers, addresses, and coordinates are not verified emergency listings.

The dashboard's **Places → Nearby help** directory supports police stations, hospitals, ambulance services, hotels, NGOs, volunteer groups, petrol pumps, and other resources. Administrators can add, edit, and remove entries from **Admin tools → Places**. Each record stores its region, name, category, address, optional phone number, and map coordinates. Only add real emergency contacts after verifying them locally; new categories do not automatically create or imply verified service listings.

## API reference

All routes are prefixed with `/api`. JSON request bodies are validated on the server. Protected routes use `Authorization: Bearer <access-token>`. Sensor ingestion uses `X-Device-Api-Key: <device-key>`.

| Method | Path | Access / use |
|---|---|---|
| `GET` | `/api/health` | Public health and MongoDB connection state |
| `POST` | `/api/auth/register` | Public, rate-limited user registration |
| `POST` | `/api/auth/login` | Public, rate-limited login |
| `GET` | `/api/auth/me` | Signed-in user's profile |
| `POST` | `/api/readings` | Device API key; ingest a sensor reading |
| `GET` | `/api/regions/:id/status` | Public current status and thresholds |
| `GET` | `/api/regions/:id/readings?range=24h` | Public reading history; `range` can be `24h` or `7d` |
| `GET` | `/api/regions/:id/alerts` | Public recent alert history |
| `GET` | `/api/regions/:id/weather` | Public weather and AQI |
| `GET` | `/api/places` | Public; optional `region` and `category` filters |
| `POST`, `PUT`, `DELETE` | `/api/places`, `/api/places/:id` | Administrator place management |
| `GET` | `/api/reviews` | Public approved reviews |
| `POST` | `/api/reviews` | Signed-in review submission; pending approval |
| `POST` | `/api/contact` | Public contact form |
| `POST` | `/api/subscribe` | Public subscription registration |
| `GET` | `/api/settings` | Public thresholds |
| `PUT` | `/api/admin/settings` | Administrator threshold update |
| `GET` | `/api/admin/users` | Administrator user list |
| `PATCH` | `/api/admin/users/:id/role` | Administrator role change |
| `GET` | `/api/admin/reviews` | Administrator review queue |
| `PATCH` | `/api/admin/reviews/:id` | Administrator review approval |
| `GET` | `/api/admin/messages` | Administrator contact messages |
| `GET` | `/api/admin/devices` | Administrator device status |

See `server\rest-client.http` for example requests. General API and authentication rate limits are applied in the server. Local development emits region reading updates over Socket.IO to clients that join the `rapti` or `koshi` room. Vercel Functions are request-based and do not provide the persistent Socket.IO connection used by the local server; the Vercel client refreshes Rapti status, history, and alerts periodically instead.

## Sensor and alert behavior

The device submits a numeric `distanceCm`, a `deviceId`, and its API key to `POST /api/readings`. An optional `flow` value can also be sent. The server validates the key against the stored hash, classifies the reading, writes it to MongoDB, records zone transitions, and broadcasts updates.

Default thresholds:

| State transition | Distance |
|---|---:|
| Enter DANGER | `distanceCm <= 15` |
| Leave DANGER for ALERT | `distanceCm >= 17` |
| Enter ALERT | `distanceCm <= 30` |
| Leave ALERT for SAFE | `distanceCm >= 32` |

Threshold ordering must remain `danger enter < danger exit < alert enter < alert exit`. DANGER has priority. Hysteresis holds an existing DANGER or ALERT state until its exit threshold is reached. Missing readings are shown as awaiting data, not SAFE. A device is considered online for five minutes after its last reading.

The Koshi status is example data and must not be interpreted as a live alert. Flow may be labelled as an estimate when the sensor omits it. The ESP32 example is `server\hardware\esp32-reading-example.ino`; configure the real key and verified server certificate for a deployment. Do not disable TLS validation.

## Typography and color theme

### Font

The global font stack in `client\src\index.css` is:

```css
Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif
```

Inter is preferred when installed or otherwise available; the project does not download or bundle a web font. Browsers fall back to their native system fonts. Use this same stack for new interface styles. A small decorative quotation mark uses Georgia.

### Light theme

The default palette is defined by CSS custom properties near the top of `client\src\index.css`:

| Token | Value | Use |
|---|---|---|
| `--surface` | `#ffffff` | Cards and form surfaces |
| `--soft` | `#f6f8fb` | Page background |
| `--soft-blue` | `#edf4fa` | Hover and secondary backgrounds |
| `--text` | `#172a3d` | Main text |
| `--muted` | `#6f7f8e` | Supporting text |
| `--line` | `#e4eaf0` | Borders and dividers |
| `--navy` | `#153b5c` | Primary brand color |
| `--navy-light` | `#235a83` | Lighter brand accents |
| `--safe` | `#26855b` | SAFE state |
| `--alert` | `#bd7816` | ALERT state |
| `--danger` | `#c64242` | DANGER state |

The main primary button uses `#174e78`. Tailwind semantic colors (`navy`, `safe`, `alert`, `danger`) are configured separately in `client\tailwind.config.js`; that file's `alert` value is `#c27b16`, while the global CSS `--alert` token is `#bd7816`. Prefer the CSS tokens for global styles and keep the two definitions aligned when changing the alert color.

### Dark theme

The app adds a `.dark` class to the document root and saves the selection in `localStorage` as `sachet.theme`. Dark-theme surface, text, border, brand, and shadow values are defined in the `.dark` block in `client\src\index.css`. Use the existing variables (`var(--surface)`, `var(--text)`, `var(--muted)`, `var(--line)`) in new styles so both themes remain readable.

Theme and language selection are managed in `client\src\App.jsx`. The selected language preference is persisted as `sachet.language`; update page copy and translations separately when adding translated content.

## How to change the website

### Change text, navigation, or a page

- Landing-page sections: `client\src\pages\LandingPage.jsx`.
- Shared public navigation: `client\src\components\PublicNav.jsx`.
- Dashboard navigation and shell: `client\src\components\DashboardLayout.jsx`.
- Individual views: `client\src\pages\`.
- Routes and access guards: `client\src\App.jsx`.
- Shared/static copy: `client\src\lib\content.js`.

For a new page, create a component in `client\src\pages\`, add a route in `App.jsx`, and add navigation links where appropriate. Protect private routes with the existing route guard rather than relying only on hiding links.

### Change styles, fonts, or colors

Edit `client\src\index.css` for global layout, responsive rules, component classes, and light/dark theme variables. Use existing custom properties instead of introducing new one-off colors. `client\tailwind.config.js` defines Tailwind's source scan paths and semantic color utilities. Do not add a remote font dependency unless its network and licensing requirements are understood.

### Change API behavior or add an endpoint

1. Implement or update the route in `server\src\routes\api.js`.
2. Validate input with the existing Zod patterns and apply the correct authentication/administrator middleware.
3. Add or update a Mongoose schema in `server\src\models\index.js` if persistent data is needed.
4. Call the route from the client through `client\src\lib\api.js` (Axios base URL `/api`).
5. Add a focused test under `server\test\` or the existing server tests, and update this API table.

Do not expose database access or secrets in frontend code. Keep status and authorization checks on the server.

### Change thresholds, regions, or seed data

- Default zone behavior and validation: `server\src\services\zoneService.js`.
- Administrator-editable thresholds: `/api/admin/settings`; values are stored in MongoDB.
- Seeded regions, initial admin, device, and sample places: `server\src\scripts\seed.js`.
- Region map centers and map helpers: `client\src\lib\map.js`.

Changing the defaults in code does not necessarily overwrite existing MongoDB settings. Review the seed's update behavior and existing database records before changing production data.

### Change device or third-party integrations

- Sensor request example: `server\hardware\esp32-reading-example.ino`.
- Reading validation and zone processing: `POST /api/readings` in `server\src\routes\api.js`.
- Weather provider and cache: `server\src\services\weatherService.js`.
- Notification provider adapter: `server\src\services\notifications.js`.
- Map configuration and coordinates: `client\src\lib\map.js`, `client\src\components\MapView.jsx`.

Weather failures are reported as unavailable; they are not replaced with invented conditions. Notification delivery is not active until a provider is registered and configured.

## Tests and production build

Run the server tests and build the client:

```powershell
npm test
npm run build
```

The tests cover zone threshold ordering and hysteresis behavior. The production client files are written to `client\dist\`.

Optional client lint:

```powershell
npm run lint --workspace=client
```

Preview the production build locally after building:

```powershell
npm run preview --workspace=client
```

The Vite preview serves the static client; it does not start the Express API or MongoDB. For Vercel deployment, see [Deploy on Vercel](#deploy-on-vercel).

## Troubleshooting

| Symptom | Checks |
|---|---|
| Browser cannot reach the API | Open the site at `http://localhost:5173`, not by opening `index.html` directly or browsing the API root. Check that both `npm run dev` processes are running. |
| `/api/health` returns `503` | Start MongoDB, confirm `.env` is at the repository root, and check `MONGODB_URI`. |
| Port already in use | Stop the existing process using the port or change `PORT`; if the API port changes, update `client\vite.config.js` proxy target too. |
| Login says email/password is incorrect | Confirm the account exists and the email is correct. Seeded admin login uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the first seed; re-running the seed does not reset that password. |
| Admin page redirects or returns forbidden | Sign in with an account whose database role is `admin`. Public registration creates only regular users. |
| Rapti says awaiting reading or offline | Confirm the device ID/key, network access, and last reading. A device is online only for five minutes after its latest reading. |
| Koshi shows a reading without a sensor | This is static demo data, not a live sensor feed. |
| Weather or AQI is unavailable | Check API server internet access and Open-Meteo availability. The API caches successful responses for five minutes. |
| Map tiles are blank | Check browser internet access and OpenStreetMap tile availability/policy. |
| UI looks stale after a deploy | In production, the service worker may have a cached app shell; reload after clearing the site cache if needed. |
| Vercel API cannot connect to MongoDB | Confirm `MONGODB_URI` uses the hosted Atlas address, Atlas permits the Vercel deployment's network access, and all required secrets are set in Vercel. |

## Deploy on Vercel

The root `vercel.json` builds the Vite client into `client\dist`, routes `/api/*` to the Express API function, and sends frontend routes such as `/login` and `/dashboard/rapti` to the SPA entry point. The API function reuses the Express routes and lazily connects to MongoDB.

### 1. Prepare MongoDB Atlas

Create a production Atlas cluster and database user with only the permissions the app needs. Copy its connection URI; replace the placeholder username/password and URL-encode special characters in credentials. Configure Atlas Network Access for Vercel using an appropriate static egress IP or private networking option for your plan. Avoid opening the database to all IP addresses as a shortcut.

### 2. Import the repository

In Vercel, import the Git repository containing this project. Set the project **Root Directory** to the repository root (`Sachet_Nepal`), not `client` or `server`. The checked-in `vercel.json` defines the build command (`npm run build`) and output directory (`client/dist`). Keep the npm workspaces and root `package-lock.json` available to the build.

### 3. Add Vercel environment variables

In **Project Settings → Environment Variables**, set the following for **Production** and **Preview** as appropriate:

| Variable | Value |
|---|---|
| `MONGODB_URI` | Atlas connection URI for that environment |
| `JWT_SECRET` | Unique random secret of at least 32 characters |
| `JWT_EXPIRES_IN` | Optional; defaults to `1h` |
| `CLIENT_ORIGIN` | Production site origin, e.g. `https://your-project.vercel.app`; comma-separate additional trusted origins |
| `VITE_REALTIME_ENABLED` | Set to `false` so the Vercel client uses polling rather than attempting a Socket.IO connection |

`CLIENT_ORIGIN` is used for API CORS checks. The API also allows the current Vercel deployment hostname via Vercel's `VERCEL_URL` environment variable. `VITE_REALTIME_ENABLED` is a **build-time** client setting; redeploy after changing it. Never add server secrets with the `VITE_` prefix.

`DEVICE_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` are needed only when running the one-time seed command; the deployed API does not need these plaintext seed values. Keep them in the protected local `.env` used for seeding rather than adding them to Vercel.

### 4. Seed the production database once

The seed script runs from your own machine and uses the root `.env`; it is not run automatically during Vercel builds. In a protected local `.env`, temporarily set the production `MONGODB_URI`, `DEVICE_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `ADMIN_NAME`, then run:

```powershell
npm run seed
```

Confirm the command connected to the intended Atlas database. Do not commit `.env`, put credentials in source code, or paste secrets into deployment logs. Running the seed again does not reset an existing administrator password.

### 5. Deploy and verify

Deploy using the Vercel dashboard or the CLI from the repository root:

```powershell
npx vercel
npx vercel --prod
```

After deployment, verify `https://your-domain/api/health` reports `status: "ok"` and `database: 1`; also open `/login` and `/dashboard/rapti` directly to verify SPA deep-link routing. Check Vercel Function logs if an API request returns an error.

### Vercel runtime notes

- MongoDB must be reachable from Vercel Functions; `127.0.0.1` and local MongoDB services are not reachable from the cloud.
- Vercel functions can scale to multiple instances. The API reuses a MongoDB connection within a warm instance, but MongoDB Atlas connection limits should account for function concurrency.
- Persistent Socket.IO/WebSocket hosting is not provided by this deployment. The local development server still supports Socket.IO; the Vercel client polls Rapti status, history, and alerts every minute. Use a separate persistent backend or managed realtime provider if near-real-time push updates are required.
- Weather is fetched by the API function from Open-Meteo. Map tiles are fetched by the user's browser from OpenStreetMap.
- Vercel does not replace a production database backup plan, verified device installation, or emergency-response review.

## Deployment checklist

1. Use a supported Node.js release and production-managed MongoDB with backups, network restrictions, and a least-privilege database user.
2. Provide production environment variables through the hosting provider's secret manager; use unique `JWT_SECRET` and `DEVICE_API_KEY` values.
3. Set the exact browser origin(s) in `CLIENT_ORIGIN`; configure the reverse proxy for both `/api` and `/socket.io`, including WebSocket upgrades.
4. Use HTTPS end-to-end. Configure the ESP32 with the production HTTPS hostname and verified CA certificate.
5. Validate sensor installation, alert thresholds, nearby-place data, emergency numbers, and coverage with local authorities and technical reviewers.
6. Configure, test, and monitor notification-provider adapters before advertising alert delivery.
7. Test backups and restore, access control, offline/stale states, mobile layouts, rate limits, and production health monitoring.
8. Do not describe the prototype as a certified warning, forecast, or emergency-response system.
