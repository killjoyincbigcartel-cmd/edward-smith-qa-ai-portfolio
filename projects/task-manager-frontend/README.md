# Task Manager Frontend

A React + Vite JavaScript frontend for a task manager. Users can register, log in, view their own tasks, create and edit tasks, mark tasks complete, filter tasks, and delete tasks.

## Requirements

- Node.js 18 or newer
- npm
- The Task Manager API running locally

## Install and run

```bash
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Build

```bash
npm run build
npm run preview
```

## API configuration

The frontend uses `/api` as its development API base URL. `vite.config.js` proxies `/api` to the backend configured by `VITE_API_PROXY_TARGET` and removes the `/api` prefix.

The default backend target is `http://127.0.0.1:5000`. If your backend runs on another host or port, update `.env`.

The frontend expects the API routes and JSON structures documented in [`docs/api-contract.md`](docs/api-contract.md). The backend must implement those routes. The Vite proxy is for local development; production deployment needs a real API URL and appropriate backend CORS configuration.

## Project documentation

- [`docs/route-map.md`](docs/route-map.md): application routes
- [`docs/user-stories.md`](docs/user-stories.md): user stories and acceptance criteria
- [`docs/api-contract.md`](docs/api-contract.md): frontend/backend contract

## Authentication

After login, the access token is stored in `localStorage` under the key `token`. Protected pages send it as a Bearer token in the `Authorization` header.

## Git milestone

```bash
git status
git add .
git commit -m "Build Task Manager frontend foundation"
git log -1
```
