# Local development

The root `npm start` command runs the backend, main website, admin dashboard,
and hospital dashboard concurrently. Output is prefixed with each application's
name; Ctrl+C stops the concurrently-managed child processes. If one child exits,
the remaining processes are stopped as well.

## Install dependencies

The repository does not use npm workspaces. Installing the root dependencies
installs only the process runner, not any application's dependencies. Run each
install from its application directory:

```powershell
# From the monorepo root
npm install

Set-Location Hospelyra-Backend
npm ci
Set-Location ..

Set-Location Hospelyra-Frontend/main-website
npm ci
Set-Location ../..

Set-Location Hospelyra-Frontend/admin-dashboard
npm ci
Set-Location ../..

Set-Location Hospelyra-Frontend/hospital/hospital-dashboard
npm ci
Set-Location ../../..
```

The patient portal is a separate frontend package and is not one of the four
applications launched by the root command. To install it, run:

```powershell
Set-Location Hospelyra-Frontend/hospital/patient-portal
npm ci
```

## Start all four applications

From the monorepo root, after configuring the backend's required local
environment (`MONGO_URL` and `TOKEN_SECRET`):

```powershell
npm start
```

The root launcher supplies `PORT=5000` to the backend without editing its
environment files. Frontend `/api` requests are proxied to `http://localhost:5000`.

## Start an application individually

Run the existing development script from the relevant application directory.
The backend needs its required local environment values (`MONGO_URL` and
`TOKEN_SECRET`) before starting.

```powershell
# Backend
Set-Location Hospelyra-Backend
$env:PORT = "5000"
npm run dev
```

```powershell
# Main website
Set-Location Hospelyra-Frontend/main-website
npm run dev
```

```powershell
# Admin dashboard
Set-Location Hospelyra-Frontend/admin-dashboard
npm run dev
```

```powershell
# Hospital dashboard
Set-Location Hospelyra-Frontend/hospital/hospital-dashboard
npm run dev
```

The backend's existing fallback port is `3000`; set `PORT=5000` as above when
running it individually to match the frontend proxy target. The root launcher
sets it automatically.

## Local URLs

| Application | URL |
| --- | --- |
| Main website | <http://localhost:5173> |
| Admin dashboard | <http://localhost:5174> |
| Hospital dashboard | <http://localhost:5175> |
| Backend API | <http://localhost:5000/api> |

The three launched Vite configurations already pin their respective ports and
set `strictPort: true`; they will fail rather than switch ports when a port is
occupied. Their `/api` proxies default to the backend on port `5000`.
