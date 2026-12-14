# Hospelyra

Hospelyra is a hospital-management platform for hospital applicants, platform
administrators, and hospital teams. It provides hospital onboarding and
administration alongside tools for managing employees, patients, and sessions.

## Main features

- Hospital applications with platform approval and rejection workflows.
- Role-based platform and hospital-employee authentication.
- Hospital employee and patient management.
- Session scheduling and review, including status, service type, and online or
  offline sessions.
- Plans, subscriptions, and subscription-based access to registered features.
- Platform and hospital dashboards with operational summaries.
- Private hospital and patient document workflows backed by Cloudinary.

## Technologies

- **Backend:** Node.js, Express, MongoDB, Mongoose, Joi, JWT, bcryptjs, and
  Cloudinary integration for private documents.
- **Main Website:** React, Vite, Redux Toolkit, Axios, and Material UI.
- **Admin Dashboard:** React, Vite, Redux Toolkit, and Axios.
- **Hospital Dashboard:** React, Vite, Redux Toolkit, Axios, and GSAP.

## Architecture

This repository contains separate npm projects; it does not use npm workspaces.

- `Hospelyra-Backend` serves the API, authentication, hospital workflows,
  management resources, and dashboards.
- `Hospelyra-Frontend/main-website` contains the public-facing website and
  hospital application experience.
- `Hospelyra-Frontend/admin-dashboard` contains the platform administration
  interface.
- `Hospelyra-Frontend/hospital/hospital-dashboard` contains the hospital team
  interface.
- `Hospelyra-Frontend/hospital/patient-portal` is a **legacy, inactive**
  application. It is not included in the four-application startup command.
- `Plan & Design` contains project planning and design materials.

## Repository structure

```text
Hospelyra/
├── Hospelyra-Backend/
│   ├── config/       # Runtime and integration configuration
│   ├── controllers/  # HTTP request handlers
│   ├── models/       # Mongoose schemas
│   ├── routes/       # API routes
│   ├── services/     # Application and data-access logic
│   └── tests/        # Backend tests
├── Hospelyra-Frontend/
│   ├── main-website/
│   ├── admin-dashboard/
│   └── hospital/
│       ├── hospital-dashboard/
│       └── patient-portal/  # Legacy/inactive
├── Plan & Design/
├── DEVELOPMENT.md
└── package.json      # Root multi-application startup
```

## Prerequisites

- Node.js and npm.
- MongoDB, configured for local backend development.
- Cloudinary credentials only when using private document upload and retrieval.

## Installation

Install root orchestration dependencies and each active application separately.
Nested projects have their own package manifests and lockfiles; root
installation does not install their dependencies.

```powershell
# From the repository root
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

The inactive Patient Portal is not needed to run the active project. Its
dependencies can be installed separately from
`Hospelyra-Frontend/hospital/patient-portal` if required.

## Environment configuration

Backend environment configuration belongs in
`Hospelyra-Backend/.env`. Use
[`Hospelyra-Backend/.env.example`](Hospelyra-Backend/.env.example) as a
template and provide the required `MONGO_URL` and `TOKEN_SECRET` values. Keep
real environment files and secrets private; do not commit them. The backend
uses port `3000` by default, while the root startup command sets its port to
`5000`.

Cloudinary configuration is needed only for private document operations. See
the [backend guide](Hospelyra-Backend/BACKEND_GUIDE.md) for environment and API
details.

## Running the project

After installing dependencies and configuring the backend environment, start
all four active applications from the repository root:

```powershell
npm start
```

The root process labels each application's output and stops the other
applications if one exits. Press Ctrl+C to stop the group.

To run one application by itself, use its existing `npm run dev` command from
that application's directory:

```powershell
# Backend (set PORT to match the frontend API proxy)
Set-Location Hospelyra-Backend
$env:PORT = "5000"
npm run dev
```

```powershell
# Main Website
Set-Location Hospelyra-Frontend/main-website
npm run dev
```

```powershell
# Admin Dashboard
Set-Location Hospelyra-Frontend/admin-dashboard
npm run dev
```

```powershell
# Hospital Dashboard
Set-Location Hospelyra-Frontend/hospital/hospital-dashboard
npm run dev
```

## Local URLs

| Application | URL |
| --- | --- |
| Main Website | [http://localhost:5173](http://localhost:5173) |
| Admin Dashboard | [http://localhost:5174](http://localhost:5174) |
| Hospital Dashboard | [http://localhost:5175](http://localhost:5175) |
| Backend API | [http://localhost:5000/api](http://localhost:5000/api) |

The Vite applications proxy `/api` requests to the backend on port `5000`.

## Documentation

- [Local development and installation details](DEVELOPMENT.md)
- [Project team guide (Arabic)](TEAM_GUIDE_AR.md)
- [Backend API and development guide](Hospelyra-Backend/BACKEND_GUIDE.md)
- [Backend team guide (Arabic)](Hospelyra-Backend/TEAM_GUIDE_AR.md)
- [Backend OpenAPI/Swagger configuration](Hospelyra-Backend/docs/swagger.js)

The backend API documentation is also served by the running backend at
`/api-docs`.
