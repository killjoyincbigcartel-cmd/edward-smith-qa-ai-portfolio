# Recipe API — JWT Auth, Ownership & Admin Authorization

A Flask + SQLite recipe API built as a security-focused project.

## What this project demonstrates

- Password hashing with Werkzeug
- User registration and login
- JWT access tokens with expiration
- Centralized JWT authentication
- Owner-or-admin authorization
- Owner-stamped recipes
- Private vs public recipe visibility
- Correct 401 vs 403 behavior
- Protection against cross-user edit/delete
- Tests for anonymous, owner, non-owner, and admin requests

## Auth rules

- No token / invalid token / expired token -> 401 Unauthorized
- Valid token but no permission -> 403 Forbidden
- Recipe owner -> can update/delete their own recipe
- Admin -> can update/delete any recipe
- New registrations always get role="user"
- Client-supplied role is ignored
- owner_id always comes from the verified JWT identity

## Run it

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
flask --app app run
```

Use a real random secret in .env. Never commit .env.

## Example login

```bash
curl -s -X POST http://127.0.0.1:5000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"MyFakePass123!"}'
```

Copy the token from the response.

## Example protected write

```bash
curl -i -X DELETE http://127.0.0.1:5000/recipes/1 \
  -H "Authorization: Bearer <TOKEN>"
```

Anonymous or invalid token -> 401.

Logged-in non-owner -> 403 and the database stays unchanged.

Owner or admin -> 2xx and the write is applied.

## Admin testing

Registration never allows a client to choose admin. Use the included make_admin.py helper to promote a test account directly in the database.

## Security notes

JWT payloads are readable by anyone holding the token, so passwords and other secrets never belong in the payload. The API trusts user_id and role only after the JWT signature and expiration are verified.

The shared decorators keep authentication and owner/admin checks out of the individual write routes so a route cannot accidentally skip the security checks.

## Recipe-list caching and invalidation

The public `GET /recipes` endpoint uses Flask-Caching with `SimpleCache` and a 30-second timeout. Query strings are included in the cache key. The list contains public recipes only.

Successful recipe writes clear the cache **after** the database commit:
- `POST /recipes`
- `PATCH /recipes/<recipe_id>`
- `DELETE /recipes/<recipe_id>`

That means the next `GET /recipes` should reflect a successful create, edit, or delete immediately instead of serving the old list. `SimpleCache` is in-process memory storage, so it is best suited to local development or a single-process app.

Install dependencies and run the app:

```bash
pip install -r requirements.txt
flask --app app run
```

Check the list twice and compare response times:

```bash
curl -i http://localhost:5000/recipes
curl -i http://localhost:5000/recipes
```

For a full write-and-refresh smoke check, see [CACHE_INVALIDATION_LAB.md](CACHE_INVALIDATION_LAB.md). Endpoints that should not be cached are listed in [NEVER_CACHE_ENDPOINTS.md](NEVER_CACHE_ENDPOINTS.md).

## CORS configuration

The API uses Flask-CORS and reads a comma-separated allowlist from `CORS_ORIGINS`.
Set it to the exact browser origins that should be allowed to read API responses.
Do not use `*`, and do not add a path or trailing slash to an origin.

For local Vite development, the example environment file allows:

```env
CORS_ORIGINS=http://localhost:5173
```

For Render, set `CORS_ORIGINS` in the service's environment settings to include
the actual deployed frontend origin, for example
`http://localhost:5173,https://your-frontend.example` after replacing the
placeholder with the real production origin. The production origin is not
known from this repository, so it must be supplied before the live CORS check.

## Deploying to Render

The repository root contains a `render.yaml` Blueprint for this API. It provisions
a Flask web service and a PostgreSQL database in the same region. The API runs
under Gunicorn, uses the Render-provided `PORT`, and checks database readiness
at `/health`.

The Blueprint generates `JWT_SECRET` inside Render and connects the database
through Render's `fromDatabase` reference. Do not put secret values in GitHub.

### CORS origins

Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins, with no
paths and no wildcard. The local development origin is:

```env
CORS_ORIGINS=http://localhost:5173
```

After the frontend is deployed, add its real HTTPS origin in the Render service's
Environment settings, for example:

```env
CORS_ORIGINS=http://localhost:5173,https://your-real-frontend.example
```

Replace the example with the actual frontend URL. The API repository does not
contain a confirmed production frontend URL.

### Verify the live API

```bash
curl -i https://YOUR-RECIPE-API.onrender.com/health \
  -H "Origin: http://localhost:5173"
```

A successful response should include `HTTP 200`, `{"status":"ok"}`, and
`Access-Control-Allow-Origin: http://localhost:5173`.

**Hosting note:** Render's Free web services sleep when idle and lose local files
on restart or redeploy. Free Postgres expires after 30 days. The checked-in
Blueprint uses the lowest paid web and Postgres plans so the API database is
durable; review the current Render pricing before applying it.
