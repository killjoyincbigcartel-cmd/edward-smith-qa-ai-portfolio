# Task Manager Route Map

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Redirect to `/tasks` when a token exists, otherwise `/login` |
| `/login` | Public | Sign in |
| `/register` | Public | Create an account |
| `/tasks` | Protected | View, filter, complete, and delete tasks |
| `/tasks/new` | Protected | Create a task |
| `/tasks/:id` | Protected | View one task |
| `/tasks/:id/edit` | Protected | Edit a task |
| `/profile` | Protected | View the signed-in account state |
| `*` | Public | Not Found page |

Protected routes wait while the AuthProvider verifies a stored token with `GET /auth/me`. A missing or rejected token redirects to `/login`; a temporary verification failure displays a retry state instead of treating the user as signed out.
