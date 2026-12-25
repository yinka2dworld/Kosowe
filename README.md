# Kosowe

**Kosowe** is a multi-tenant school management platform for Nigerian schools, built and operated by **RainIO Technologies Limited**. It combines a MERN API, a web app, and a React Native (Expo) app for school admins, teachers, and administrative staff.

```
server/  Express + Mongoose API (tenants, auth, academics, finance, billing)
web/     Vite + React PWA for admins, teachers and administrative staff
mobile/  Expo React Native app for admins, teachers and administrative staff
```

## First run

There is no seeded demo school. Start the API, then open the web or mobile app and create your school with the registration form. The first account becomes the school admin.

## Quick start

### 1. API

```bash
cd server
npm ci

# Set MONGODB_URI in server/.env to a reachable MongoDB instance
npm run dev
```

The API runs at `http://localhost:5000/api`. A health check is available at `/api/health`.

### Run the API container

Build the server image from the project root:

```bash
docker build -t kosowe-api ./server
```

Run it with your API environment file and a MongoDB URI reachable from the container:

```bash
docker run --rm -p 5000:5000 --env-file server/.env -e MONGODB_URI="<your-mongodb-uri>" kosowe-api
```

The API is available at `http://localhost:5000/api`. The server image excludes environment
files and runs as the non-root `node` user; MongoDB runs separately and is not included in
the image.

Copy `server/.env.example` (provided by RainIO Technologies Limited) to `server/.env` for local development. Do not commit `.env` files.

## Production deployment

The repository includes a Render Blueprint in `render.yaml`, a Netlify configuration in
`netlify.toml`, and EAS build profiles in `mobile/eas.json`. These configure the build and
health-check paths, but you must supply your own production URLs, credentials, and provider
accounts.

1. **Database:** create a production MongoDB database (for example, on MongoDB Atlas), use a
   dedicated database user with only the required permissions, and set its connection URI as
   `MONGODB_URI` in Render. Do not use the local development URI.
2. **Web on Netlify:** connect the repository; `netlify.toml` selects `web/`, builds with
   `npm ci && npm run build`, and provides SPA routing and response security headers. Set
   `VITE_API_URL` in Netlify's production environment to a valid HTTPS API URL ending in
   `/api` (for this project: `https://kosowe-server.onrender.com/api`). You can create the Netlify site first to get its final site origin; the static
   build does not call the API.
3. **API on Render:** create a Blueprint deployment from this repository. Render uses
   `server/` and its Dockerfile. Set the prompted variables: `MONGODB_URI`, `CLIENT_URL`,
   `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, matching live `PAYSTACK_SECRET_KEY` and
   `PAYSTACK_PUBLIC_KEY`, and the mobile Expo push configuration. Generate two different JWT
   secrets of at least 32 random bytes with
   `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
   Set `CLIENT_URL` to the exact Netlify HTTPS origin(s), comma-separated if you use a custom
   domain. Production startup rejects non-HTTPS client/API origins, weak or reused JWT
   secrets, missing required values, and Paystack test keys.
   Once Render provides its API URL, set Netlify's `VITE_API_URL` to that URL ending in
   `/api` (for example, `https://your-api.onrender.com/api`) and redeploy. This value is
   public and must not contain credentials.
4. **OAuth:** if enabling Google sign-in, set both `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET` in Render, plus `API_PUBLIC_URL` or an exact HTTPS
   `GOOGLE_REDIRECT_URI`. Register the production web origin and API callback URL in Google
   Cloud Console. Never put the client secret in a client app.
5. **Mobile release:** the app is already linked to the EAS project in `mobile/app.json`.
   Set `EXPO_PUBLIC_API_URL` in the EAS `preview` and `production` environments to the
   corresponding HTTPS API URL ending in `/api` (for this project:
   `https://kosowe-server.onrender.com/api`). Do not use `localhost` in a production build.
   The app intentionally fails a production build if this value is missing or invalid. Configure Apple/Google store signing and
   APNs/FCM push credentials before releasing. Build with
   `npx eas-cli@latest build --profile production --platform all`.

   EAS Update is configured with separate `preview` and `production` channels and an
   `appVersion` runtime policy. Install a new store build after enabling OTA; builds
   distributed before this configuration cannot receive EAS Updates. For JavaScript and
   asset-only changes, publish to preview and test before production:

   ```bash
   cd mobile
   npx eas-cli@latest update --channel preview --environment preview --message "Describe the update"
   npx eas-cli@latest update --channel production --environment production --message "Describe the update"
   ```

   Changes to native code, native dependencies, permissions, or app configuration still
   require a new EAS build and store release. Bump `expo.version` when changing the native
   runtime so older builds do not receive incompatible updates.

The API health check is `/api/health`. Keep the Render, Netlify, MongoDB, Google, Paystack,
and EAS credentials in their respective provider secret/environment settings, not in source
control. Run the CI checks and verify sign-in, billing, and native push in staging before
switching real users to production.

Subscription checkout uses Paystack only; there is no simulated or alternate subscription payment path. Set both Paystack keys from the same mode. Test keys are for non-production verification and do not charge real money. Production startup requires matching live keys, and subscription checkout is disabled if Paystack is not configured. Keep the secret key only in the API environment.

For production, set Paystack's webhook URL to `https://<your-api-domain>/api/billing/webhook`. The webhook signature is checked against the raw request body, then the transaction is verified directly with Paystack before the subscription is activated. The browser return also verifies the transaction server-side; never activate a subscription from the redirect alone. Keep the secret key only in the API environment.

### Google sign-in and sign-up

Google OAuth for the basic `openid email profile` scopes has no Google usage fee. Google sign-in and school sign-up are implemented in the web and mobile apps and verified by the API. The buttons appear only after both OAuth credentials are configured on the API; never put the client secret in either app.

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), configure the OAuth consent screen. While the app is in Testing, add the Google accounts you will use as test users.
2. Create an **OAuth client ID → Web application**. Use this same client ID and secret for the web and mobile apps.
3. Add authorized JavaScript origins: `http://localhost:5173` for local web development and your production web origin.
4. Add authorized redirect URIs:
   - `http://localhost:5000/api/auth/google/callback` for local web development.
   - `https://<your-api-domain>/api/auth/google/callback` for production and mobile OAuth.
5. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` only in the API environment. Set `API_PUBLIC_URL` to the exact API origin (no `/api` suffix) used in the callback. For mobile development on a device or emulator, expose the local API through an HTTPS tunnel, set `API_PUBLIC_URL` to that tunnel origin, and register `https://<tunnel-host>/api/auth/google/callback` as an authorized redirect URI. The mobile app shows the Google button disabled with setup guidance until the callback is HTTPS. Google cannot reach a phone's or computer's private LAN address.
6. Restart/redeploy the API, then open the web or mobile sign-in/sign-up screen. The API's `/api/auth/config` response should report `google.enabled: true`. If using OAuth consent-screen Testing mode, sign in with an account listed as a test user.

The web app uses Google Identity Services. The mobile app opens Google in the system browser and returns through the `kosowe://auth` deep link (or an `exp://` link in Expo Go); each mobile attempt is bound to a random app-side state value so an unsolicited deep link cannot be exchanged for a session. The API verifies the Google response, creates a school when the user is new, and then issues the same short-lived access token and rotating refresh token pair as password auth.

Existing password accounts are never silently linked to a Google account by email. Sign in with the password instead. Accounts created through Google do not have a password.

### Real-time and background announcements

Announcements update immediately in signed-in web and mobile sessions over an authenticated, school-scoped Socket.IO connection. The web app plays a short sound after browser interaction. Browser background push notifications are not supported.

The mobile app shows an in-app alert for real-time foreground announcements. Registered native devices can also receive foreground and background push alerts with the device's default sound.

For native background notifications:

1. Link the mobile app to an Expo EAS project (`npx eas-cli@latest init`) and provide its project ID as `EXPO_PUBLIC_EAS_PROJECT_ID` in the mobile build environment. The app asks for permission from **My account → Notifications**.
2. Configure Android FCM and Apple Push Notification service credentials for that EAS project using `eas credentials`, then rebuild the app with EAS. The `expo-notifications` config plugin and Android `announcements` channel are already included.
3. Use an EAS development or production build to verify remote push. Expo Go is not a production push environment.

The API stores mobile device subscriptions by authenticated user and school, sends Expo announcement pushes only to recipients of the announcement, removes expired subscriptions, and unregisters a device on sign-out. Socket.IO updates work independently.

### 2. Web app

```bash
cd web
npm ci
npm run dev
```

Open `http://localhost:5173`. In development Vite proxies `/api` to `http://localhost:5000`.

Production build: `npm run build` (outputs `web/dist`). Set `VITE_API_URL` to the deployed
HTTPS API URL ending in `/api`; production builds fail when it is missing or invalid.

### 3. Mobile app

```bash
cd mobile
npm ci
npm start
```

Scan the QR code with Expo Go (SDK 58) or run an emulator build. During development, the API
URL is inferred from the Expo dev server host so a phone on the same Wi-Fi can reach your
computer. To override it, set `EXPO_PUBLIC_API_URL`, for example
`https://api.kosowe.ng/api`. Production builds require this variable to be a valid HTTPS
API URL ending in `/api`. In development, a `localhost` API override is redirected to the
Expo host so physical phones reach the computer running the API.

The mobile app supports the same staff roles as the web app: admins manage the whole school, teachers manage assigned attendance and results, and administrative staff handle fees and announcements.

## Roles and access

| Role      | Capabilities |
| --------- | ------------ |
| `admin`   | Everything for one school: profile setup, students, staff, academics, attendance, results, fees, announcements, settings, billing. |
| `teacher` | Dashboard, assigned classes/students, attendance, results entry, announcements. |
| `adminStaff` | Fees and invoices, plus creating and managing school announcements. |
| `superadmin` | Platform-level account (no school tenant); web-focused for now. |

Every model carries a `school` reference and every query is scoped to the signed-in user's tenant. When a trial or paid subscription expires, school data routes and realtime announcements are blocked with HTTP 402 `SUBSCRIPTION_REQUIRED`; authentication and billing remain available so administrators can renew.

Authentication is real email/password or Google OAuth, never demo credentials. Passwords are hashed with bcrypt. Access tokens are short-lived JWTs; refresh tokens are stored hashed, rotated on every use, and the whole token family is revoked when a used token is replayed. `requireAuth` loads the live user and school on every request so deactivated accounts and suspended schools lose access immediately, and `requireRole` enforces admin, teacher and admin-staff permissions per route.

## Plans and billing

Plans are defined in `server/src/utils/plans.js`:

- **Growth** — up to 500 students: ₦7,500/term or ₦20,250/year.
- **Scale** — unlimited students: ₦15,000/term or ₦40,500/year.

New schools get a **one-session (three-term) free trial** — one full academic session of **270 days** — so a school can run a complete Nigerian school year before choosing a plan. A term is 90 days and a yearly billing period is 365 days; legacy trial accounts keep their original computed duration. The API checks trial and paid-period expiry on every protected operation. After expiry, school data access is blocked for web, mobile, and realtime sessions; authentication and billing remain available so school admins can renew. Subscription checkout is Paystack-only: when configured, checkout returns an authorization URL, the client opens it in the browser, and payment is verified server-side. Without Paystack keys, checkout is unavailable; production startup requires matching live keys. Payment history and successful totals come from `/api/billing`.

## API overview

Authentication uses short-lived access tokens and rotating refresh tokens:

- `POST /api/auth/register-school`, `POST /api/auth/login`
- `POST /api/auth/refresh`, `POST /api/auth/logout`
- `GET /api/auth/me`, `PATCH /api/auth/password`
- `GET /api/auth/config` exposes public auth capabilities (including whether Google is configured, plus `trialDays: 270`, `trialTerms: 3`, `trialSessions: 1`)
- `POST /api/auth/google` verifies a Google ID token from the web app
- `GET /api/auth/google/start` and `GET /api/auth/google/callback` run the browser OAuth flow for mobile; the start request needs `returnTo` and a per-attempt `appState`
- `POST /api/auth/google/exchange` takes `{ code, appState }` and turns the mobile OAuth hand-off into API tokens; the code is single-use and expires after two minutes

Resource routes are described in `server/src/routes/index.js`. List endpoints return `{ items, pagination }`. Errors use `{ message, code, errors }`.

Key mobile-facing endpoints:

- `GET /api/attendance?classId&date`, `POST /api/attendance`
- `GET /api/results/sheet?classId&subjectId&termId`, `POST /api/results/save`
- `GET /api/results/class-report?classId&termId` returns a complete class report set when every active student has a result for each class subject; teachers need published results, while administrators may include drafts.
- `GET /api/fees/invoices`, `POST /api/fees/invoices`, `POST /api/fees/invoices/:id/payments`
- `GET /api/billing`, `POST /api/billing/checkout`, `POST /api/billing/verify`

## Project notes

- **Brand**: Kosowe is a product of RainIO Technologies Limited. Support and billing correspondence should reference RainIO Technologies Limited.
- **Web**: React Router with role guards, TanStack Query, Tailwind CSS v4, Recharts, PWA manifest.
- **Results**: Teachers can print/save a combined class PDF after all student-subject results are published; administrators can include drafts. Individual student reports remain available.
- **Mobile**: React Navigation (native stack + role-specific bottom tabs), TanStack Query, Expo SecureStore for tokens, native UI kit, report-card PDF sharing/printing, Paystack browser checkout.
- **Money** is stored in naira as integers; formatting helpers live in each client.
- **Dates** are handled in the school's `Africa/Lagos` timezone by the API.

## Verification

Run the API unit tests:

```bash
cd server
npm test
```

The web app has been exercised with Playwright (login, all routes, student profile tabs, report card, attendance, results, fees, billing and role restrictions). For the mobile bundle:

```bash
cd mobile
npm run check:production-env
npx expo export --platform android
```

`check:production-env` fails if the production API URL is missing or invalid. Release EAS
builds perform the same validation. The export catches missing modules and syntax errors
without needing a device; run both checks after changing navigation or adding screens.

---

© RainIO Technologies Limited. Kosowe is a product of RainIO Technologies Limited.
