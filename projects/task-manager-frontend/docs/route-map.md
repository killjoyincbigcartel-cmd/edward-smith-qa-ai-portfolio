# Task Manager Route Map

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Redirect to `/tasks` when signed in, otherwise `/login` |
| `/login` | Public | Sign in |
| `/register` | Public | Create an account |
| `/tasks` | Protected | View, filter, complete, and delete tasks |
| `/tasks/new` | Protected | Create a task |
| `/tasks/:id` | Protected | View one task |
| `/tasks/:id/edit` | Protected | Edit a task |
| `/profile` | Protected | View the signed-in account state |
| `*` | Public | Not Found page |

Protected routes require a token stored at `localStorage.token`.
