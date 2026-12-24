# Task Manager Frontend

A React + Vite JavaScript frontend for a task manager. Users can register, log in, view their own tasks, create and edit tasks, mark tasks complete, filter tasks, and delete tasks.

## Requirements

- Node.js 18 or newer
- npm
- The Task Manager API running locally

## Run the full app locally

Start the API first in one terminal:

~~~bash
cd projects/task-manager-api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
flask --app wsgi:app run --host 127.0.0.1 --port 5000
~~~

Then start the frontend in a second terminal:

~~~bash
cd projects/task-manager-frontend
npm install
cp .env.example .env
npm run dev
~~~

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Build

~~~bash
npm run build
npm run preview
~~~

## API configuration

The frontend uses `/api` as its development API base URL. `vite.config.js` proxies `/api` to the backend configured by `VITE_API_PROXY_TARGET` and removes the `/api` prefix.

The default backend target is `http://127.0.0.1:5000`. If your backend runs on another host or port, update `.env`.

The frontend expects the API routes and JSON structures documented in [`docs/api-contract.md`](docs/api-contract.md). The matching Flask API is in [`../task-manager-api`](../task-manager-api). The production Render Blueprint is [`../task-manager-api/render.yaml`](../task-manager-api/render.yaml); it connects the frontend to the API and provisions a dedicated PostgreSQL database.

## Project documentation

- [`docs/route-map.md`](docs/route-map.md): application routes
- [`docs/user-stories.md`](docs/user-stories.md): user stories and acceptance criteria
- [`docs/api-contract.md`](docs/api-contract.md): frontend/backend contract

## Authentication behavior

- The access token is stored in `localStorage` under the key `token`.
- Protected API requests send `Authorization: Bearer <access-token>`.
- On startup, the AuthProvider checks a stored token with `GET /auth/me` before protected routes render.
- While the check is running, protected routes show a loading state. No token redirects directly to login.
- A protected-request `401` clears the stored token and shared user state, then the protected route redirects to login.
- A `403` does not log the user out; the API's not-allowed message is shown and the user stays signed in.
- Login and registration requests do not send a stored token and do not invoke the global `401` handler.
- Logout clears the local token and shared auth state. The API is stateless, so the client does not need a server-side logout request.

### Security trade-offs

This project stores the access token in `localStorage`, which keeps the implementation simple, but malicious JavaScript running in the app (for example, through an XSS vulnerability) could read the token. In a production system, an `HttpOnly`, `Secure`, appropriately `SameSite` cookie is a safer option because JavaScript cannot read it; cookie-based authentication should also include CSRF protections.

The matching API implements `GET /auth/me`. If its route has a different name, set `VITE_AUTH_PROFILE_PATH` in `.env`.
