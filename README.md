# Sachet Nepal

**Stay alert before disaster strikes**

Sachet Nepal is a community water-level monitoring prototype for Nepal. Its web app presents local sensor readings, configurable SAFE / ALERT / DANGER zones, nearby resource listings, and preparedness information. It is an add-on to local ESP32 behavior: on-site LCD and indicator logic should continue to work if the network is unavailable.

> **Important:** This prototype is not a certified flood forecast or official warning service. Thresholds require field calibration. Follow government and local-authority guidance. The nearby contact listings are editable placeholders and must be verified before use. Verify Nepal emergency numbers and local coverage before launch. Have qualified professionals handle mains-powered equipment; do not treat this software as electrical-safety guidance.

## Project structure

```text
client/                       React + Vite + Tailwind web application
  src/pages/                  Landing, auth, dashboard, support, admin pages
  src/components/             Navigation, map and dashboard shell
  public/                     PWA manifest and offline app-shell service worker
server/                       Express + Mongoose REST and Socket.IO API
  src/models/                 MongoDB models
  src/routes/api.js           REST endpoints and validation
  src/services/zoneService.js Server-side thresholds and hysteresis
  src/scripts/seed.js         Admin, regions, device and editable-place seed
  hardware/                   ESP32 HTTPS reading example
  rest-client.http            VS Code REST Client / Postman request examples
.env.example                  Root environment template
```

## Requirements

- Node.js 20 or newer and npm
- MongoDB 6+ locally or a MongoDB Atlas connection
- VS Code REST Client (optional, for `server/rest-client.http`)

## Local setup

From the repository root in PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set your MongoDB connection, a unique JWT secret (at least 32 characters), device API key, and administrator credentials. Generate secrets with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Use the output separately for `JWT_SECRET` and `DEVICE_API_KEY`; do not commit `.env` or use the example values in a deployment.

Install dependencies, create the initial data, and start both workspaces:

```powershell
npm install
npm run seed
npm run dev
```

- Web app: `http://localhost:5173`
- API health: `http://localhost:5000/api/health`
- Seeded administrator: the `ADMIN_EMAIL` / `ADMIN_PASSWORD` values in `.env`

The seed creates Rapti (live region), Koshi (demo-only region), the Rapti device `rapti-main-01`, default zone thresholds, an administrator, and editable placeholder locations around Bharatpur. Seeded location names, phone numbers, and coordinates are not verified emergency information. Re-running the seed does not reset an existing administrator password.

Registering from the public sign-up page creates a regular user. Administrator role is assigned only by the seed or another administrator.

## Commands

```powershell
npm run dev                         # Start Express API and Vite client
npm run build                       # Build the client for production
npm test                            # Unit tests for zone classification / hysteresis
npm run seed                        # Seed MongoDB from .env
npm run dev --workspace=client      # Start only Vite
npm run dev --workspace=server      # Start only Express
```

## Rapti device and zone behavior

Add a device in MongoDB using the seed device or the admin/device setup, then configure the same `DEVICE_API_KEY` in the ESP32 and `.env`. POST readings to `/api/readings` with `X-Device-Api-Key`, a `deviceId`, and a numeric `distanceCm`; `flow` is optional.

Thresholds are evaluated on the server:

- **DANGER** at or below 15 cm; a DANGER state returns to ALERT at 17 cm.
- **ALERT** at or below 30 cm; an ALERT state returns to SAFE at 32 cm.
- **SAFE** above the alert entry threshold when not held by hysteresis.

DANGER has priority. The administrator can change all four values; their ordering is validated. The dashboard shows “Awaiting reading” rather than treating missing data as SAFE. Rapti device online status expires after five minutes without a reading. Socket.IO pushes readings and zone changes to connected Rapti dashboards.

Water flow is labeled as a simulated estimate when no flow value is supplied by a sensor. Temperature, humidity, and AQI are fetched from Open-Meteo and cached in the API for five minutes. Weather provider failures are shown as unavailable rather than replaced with invented conditions.

`server/hardware/esp32-reading-example.ino` shows an HTTPS POST that includes the device key. Insert the verified CA certificate for your deployment host. Do not disable TLS validation. Keep the existing on-device LCD, classification, and indicator behavior independent of this website and network availability.

## API overview

All endpoints are under `/api`. Protected routes use `Authorization: Bearer <access-token>`. Device ingestion uses `X-Device-Api-Key`.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Public, rate-limited |
| GET | `/auth/me` | Signed-in user |
| POST | `/readings` | Device key |
| GET | `/regions/:id/status`, `/regions/:id/readings?range=24h\|7d`, `/regions/:id/alerts`, `/regions/:id/weather` | Public read |
| GET / POST / PUT / DELETE | `/places`, `/places/:id` | Read public; mutations admin |
| GET / POST | `/reviews` | Approved reviews public; submit signed-in |
| POST | `/contact`, `/subscribe` | Public |
| GET | `/settings` | Public thresholds |
| GET / PUT | `/admin/settings` | Administrator |
| GET / PATCH | `/admin/users`, `/admin/users/:id/role` | Administrator |
| GET / PATCH | `/admin/reviews`, `/admin/reviews/:id` | Administrator |
| GET | `/admin/messages`, `/admin/devices` | Administrator |

`server/rest-client.http` has sample calls. The notification dispatcher is an adapter interface in `server/src/services/notifications.js`; no SMS, email, or Telegram provider is enabled by default. Email subscriptions are stored, and a delivery provider must be configured before promising notifications.

## Weather, maps and offline mode

- Open-Meteo forecast and air-quality APIs need no API key; the server caches successful responses for five minutes.
- Map tiles use OpenStreetMap. Ensure deployment has internet access and comply with the tile provider's usage policy.
- The service worker caches the application shell and static GET assets, not API responses, private account data, or sensor readings. Authenticated dashboard data therefore requires a connection.

## Deployment checklist

1. Deploy MongoDB with backups, network restrictions, and a least-privilege application user.
2. Set production `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `DEVICE_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and exact `CLIENT_ORIGIN` values in the hosting provider's secret manager.
3. Use HTTPS end-to-end. Configure the reverse proxy for both `/api` and the Socket.IO WebSocket path `/socket.io`.
4. Configure the ESP32 with the production HTTPS host and verified CA certificate. Keep its local indication behavior independent of connectivity.
5. Verify the sensor installation, alert thresholds, nearby-place addresses and phone numbers, and emergency numbers with qualified local authorities and technical reviewers.
6. Connect and test notification-provider adapters before enabling public alert subscriptions. Monitor provider failures and delivery status.
7. Test failover, stale/offline states, mobile layouts, access control, backups, and emergency instructions before pilot use.

## Limitations

Rapti readings require a real registered device and are not simulated by the API. Koshi is static demo data and has no live connection. Thresholds and sensor placement are not field-calibrated. No external authority alert feed, prediction model, SMS gateway, or verified local resource directory is configured in this prototype.
