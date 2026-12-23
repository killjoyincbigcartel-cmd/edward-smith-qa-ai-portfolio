# Task Manager API Contract

The frontend is configured to call `/api` in development. The Vite proxy forwards those requests to `VITE_API_PROXY_TARGET` (default `http://127.0.0.1:5000`) and removes the `/api` prefix.

All protected routes require:

```http
Authorization: Bearer <access-token>
```

## Authentication

### `POST /auth/register`

Request:

```json
{
  "name": "Taylor Example",
  "email": "taylor@example.com",
  "password": "example-password"
}
```

Expected success: `201 Created`. The response may include a message and user object. Registration is a public request and does not send an existing token.

### `POST /auth/login`

Request:

```json
{
  "email": "taylor@example.com",
  "password": "example-password"
}
```

Expected success:

```json
{
  "access_token": "jwt-token",
  "user": {
    "id": 1,
    "name": "Taylor Example",
    "email": "taylor@example.com"
  }
}
```

The frontend also accepts `token` as an alternate token property. Login is a public request: it does not send a previously stored token, and a login `401` is displayed on the login form instead of invoking the global session-clearing handler.

### `GET /auth/me`

This endpoint is required by the frontend so it can verify a token after a page refresh and load the current user.

Request:

```http
Authorization: Bearer <access-token>
```

Expected success:

```json
{
  "user": {
    "id": 1,
    "name": "Taylor Example",
    "email": "taylor@example.com"
  }
}
```

The frontend also accepts the user object directly. Return `401 Unauthorized` when the token is missing, expired, or invalid. Return `403 Forbidden` only when the token is valid but the authenticated user is not permitted to access a particular resource or action.

The profile path can be changed with `VITE_AUTH_PROFILE_PATH` if the backend uses a different current-user route.

## Task object

```json
{
  "id": 1,
  "title": "Finish frontend setup",
  "description": "Connect the Tasks page to the API.",
  "completed": false,
  "created_at": "2026-12-22T12:00:00Z",
  "updated_at": "2026-12-22T12:00:00Z"
}
```

## Task routes

### `GET /tasks`

Returns the signed-in user's tasks:

```json
{
  "items": [
    {
      "id": 1,
      "title": "Finish frontend setup",
      "description": "Connect the Tasks page to the API.",
      "completed": false
    }
  ],
  "page": 1,
  "pages": 1,
  "total": 1
}
```

An empty list is a successful response with `"items": []`.

### `POST /tasks`

Request:

```json
{
  "title": "Finish frontend setup",
  "description": "Connect the Tasks page to the API."
}
```

Expected success: `201 Created`, returning the created task object.

### `GET /tasks/:id`

Returns one task object.

### `PUT /tasks/:id`

Request:

```json
{
  "title": "Updated task title",
  "description": "Updated description"
}
```

Expected success: `200 OK`, returning the updated task object.

### `PATCH /tasks/:id`

Used to change completion status:

```json
{
  "completed": true
}
```

Expected success: `200 OK`, returning the updated task object.

### `DELETE /tasks/:id`

Expected success: `204 No Content` (a `200` response with a JSON message is also handled).

## Error responses

The frontend accepts either a flat error:

```json
{
  "code": "INVALID_INPUT",
  "message": "The title field is required."
}
```

or a nested error:

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this task."
  }
}
```

The HTTP status, error code, and message are retained in the frontend `ApiError`.

Common statuses:

- `400`: invalid input
- `401`: missing, expired, or invalid authentication; the frontend clears the matching stored session and redirects to login
- `403`: the signed-in user is not allowed to perform the action; the frontend keeps the session and displays the API message
- `404`: task does not exist or is not available to this user
- `500`: server error

The backend must enforce task ownership. Hiding another user's task in the UI is not a security control.
