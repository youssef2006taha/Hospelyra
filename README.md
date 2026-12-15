# Hospelyra

Hospelyra is a hospital-management platform for hospital applicants, platform administrators, and hospital teams. It provides hospital onboarding and administration alongside tools for managing employees, patients, and sessions.

## Main Features

- Hospital applications with platform approval and rejection workflows.
- Role-based platform and hospital-employee authentication.
- Hospital employee and patient management.
- Session scheduling and review, including status, service type, and online or offline sessions.
- Plans, subscriptions, and subscription-based access to registered features.
- Platform and hospital dashboards with operational summaries.
- Private hospital and patient document workflows backed by Cloudinary.

## Technologies

- **Backend:** Node.js, Express, MongoDB, Mongoose, Joi, JWT, bcryptjs, and Cloudinary integration for private documents.
- **Main Website:** React, Vite, Redux Toolkit, Axios, and Material UI.
- **Admin Dashboard:** React, Vite, Redux Toolkit, and Axios.
- **Hospital Dashboard:** React, Vite, Redux Toolkit, Axios, and GSAP.

## Architecture

This repository contains separate npm projects; it does not use npm workspaces.

- `Hospelyra-Backend` serves the API, authentication, hospital workflows, management resources, and dashboard data.
- `Hospelyra-Frontend/main-website` contains the public-facing website and hospital application experience.
- `Hospelyra-Frontend/admin-dashboard` contains the platform administration interface.
- `Hospelyra-Frontend/hospital/hospital-dashboard` contains the hospital team interface.
- `Hospelyra-Frontend/hospital/patient-portal` is a **legacy, inactive** application. It is not included in the startup command.
- `Plan & Design` contains project planning and design materials.

## Repository Structure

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

## Installation & Local Setup

Follow these steps to install and run Hospelyra locally.

### 1. Prerequisites

Install the following tools:

- Node.js and npm.
- MongoDB Community Server.
- Git.

Make sure MongoDB is running locally on its default port `27017`.

### 2. Clone the Repository

```bash
git clone https://github.com/youssef2006taha/Hospelyra.git
cd Hospelyra
```

### 3. Install Dependencies

Run `npm install` in each of the following directories:

```text
/
Hospelyra-Backend/
Hospelyra-Frontend/main-website/
Hospelyra-Frontend/admin-dashboard/
Hospelyra-Frontend/hospital/hospital-dashboard/
```

Each directory contains its own `package.json`.

Use the following commands from the repository root:

```bash
npm install

cd Hospelyra-Backend
npm install
cd ..

cd Hospelyra-Frontend/main-website
npm install
cd ../..

cd Hospelyra-Frontend/admin-dashboard
npm install
cd ../..

cd Hospelyra-Frontend/hospital/hospital-dashboard
npm install
cd ../../..
```

The inactive Patient Portal is not required to run the active project.

### 4. Configure Environment Variables

Create a `.env` file inside `Hospelyra-Backend/` with the following configuration:

```env
NODE_ENV=development
PORT=5000
MONGO_URL=mongodb://127.0.0.1:27017/hospelyra
TOKEN_SECRET=your_private_development_secret
```

Replace `your_private_development_secret` with a private development secret.

Keep your `.env` file and its secrets private. Do not commit it to Git.

### 5. Seed the Database

Make sure MongoDB is running, then execute:

```bash
cd Hospelyra-Backend
npm run seed
```

This creates the demo accounts and sample data required to explore the application.

Run the seeder in the development environment against your local development database only.

### 6. Start the Project

Return to the repository root:

```bash
cd ..
npm start
```

The root startup command launches the Backend and all three active Frontend applications.

The root process labels each application's output and stops the other applications if one exits.

Press `Ctrl + C` to stop all applications.

## Local Application URLs

| Application | URL |
|---|---|
| Main Website | http://localhost:5173 |
| Admin Dashboard | http://localhost:5174 |
| Hospital Dashboard | http://localhost:5175 |
| Backend API | http://localhost:5000/api |
| API Documentation | http://localhost:5000/api-docs |

The Vite applications proxy `/api` requests to the Backend on port `5000`.

## Demo Accounts

All demo accounts use the following password:

`Hospelyra@123`

### 1. Platform Accounts

**Super Admin**

- Email: `seed.superadmin@example.com`
- Password: `Hospelyra@123`

**Platform Admin**

- Email: `seed.platformadmin@example.com`
- Password: `Hospelyra@123`

### 2. Hospital Accounts

**Cedar Grove Hospital**

- Email: `seed.hospital@example.com`
- Password: `Hospelyra@123`

**Harborview Medical Center**

- Email: `seed.empty-hospital@example.com`
- Password: `Hospelyra@123`

### 3. Employee Accounts

All employee accounts below belong to Cedar Grove Hospital unless stated otherwise.

**Admin**

- Hospital Code: `HSP-A10000000001`
- Email: `seed.admin@example.com`
- Password: `Hospelyra@123`

**Supervisor**

- Hospital Code: `HSP-A10000000001`
- Email: `seed.supervisor@example.com`
- Password: `Hospelyra@123`

**Receptionist**

- Hospital Code: `HSP-A10000000001`
- Email: `seed.receptionist@example.com`
- Password: `Hospelyra@123`

**Receptionist — Harborview Medical Center**

- Hospital Code: `HSP-B20000000002`
- Email: `seed.empty-receptionist@example.com`
- Password: `Hospelyra@123`

**Doctor 1**

- Hospital Code: `HSP-A10000000001`
- Email: `seed.doctor.one@example.com`
- Password: `Hospelyra@123`

**Doctor 2**

- Hospital Code: `HSP-A10000000001`
- Email: `seed.doctor.two@example.com`
- Password: `Hospelyra@123`

> **Note:** Demo accounts and sample data are intended for local development and testing only. Do not use these credentials in production.

## Environment Configuration

The Backend requires the following environment variables:

| Variable | Required | Description |
|---|---|---|
| `MONGO_URL` | Yes | MongoDB connection string. |
| `TOKEN_SECRET` | Yes | Secret used to sign and verify JWTs. |
| `NODE_ENV` | No | Runtime environment; defaults to `development`. |
| `PORT` | No | Backend port; defaults to `3000` if not specified. |

Cloudinary credentials are only required for private document upload and retrieval:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

The Backend can start without Cloudinary credentials, but document-storage operations require them.

See [`Hospelyra-Backend/.env.example`](Hospelyra-Backend/.env.example) and the [Backend Guide](Hospelyra-Backend/BACKEND_GUIDE.md) for more details.

## Running Individual Applications

You can also run each application separately using its existing `npm run dev` command.

**Backend**

```bash
cd Hospelyra-Backend
npm run dev
```

**Main Website**

```bash
cd Hospelyra-Frontend/main-website
npm run dev
```

**Admin Dashboard**

```bash
cd Hospelyra-Frontend/admin-dashboard
npm run dev
```

**Hospital Dashboard**

```bash
cd Hospelyra-Frontend/hospital/hospital-dashboard
npm run dev
```

When running the Backend separately, make sure its `PORT` is set to `5000` to match the frontend API proxy configuration.

## Documentation

- [Local Development and Installation Guide](DEVELOPMENT.md)
- [Project Team Guide (Arabic)](TEAM_GUIDE_AR.md)
- [Backend API and Development Guide](Hospelyra-Backend/BACKEND_GUIDE.md)
- [Backend Team Guide (Arabic)](Hospelyra-Backend/TEAM_GUIDE_AR.md)
- [Backend OpenAPI/Swagger Configuration](Hospelyra-Backend/docs/swagger.js)

The API documentation is also available at `/api-docs` when the Backend is running.