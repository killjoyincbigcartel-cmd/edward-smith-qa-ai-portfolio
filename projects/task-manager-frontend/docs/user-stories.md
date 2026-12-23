# Task Manager User Stories and Acceptance Criteria

## US1 — View my tasks

As a signed-in user, I want to see my own tasks so I can keep track of what I need to do.

Acceptance criteria:
- The page requests tasks from the API when it loads.
- A loading message appears while the request is running.
- Only tasks belonging to the signed-in user are returned by the backend.
- If the response contains no tasks, an empty state appears.
- If the request fails, an error message and retry button appear.
- Each task displays its title and completion status.

## US2 — Create a task

As a signed-in user, I want to create a task so I can add work to my list.

Acceptance criteria:
- The title is required.
- Description is optional.
- Saving sends the task to the API.
- A successful save returns the user to the task list or new task detail.
- A failed save displays an error and does not pretend the task was saved.

## US3 — Edit a task

As a signed-in user, I want to edit one of my tasks so I can update its information.

Acceptance criteria:
- The edit page loads the selected task.
- Existing title and description values are prefilled.
- The user can save changes.
- A successful update shows the saved task.
- The backend prevents users from editing another user's task.

## US4 — Complete and filter tasks

As a signed-in user, I want to mark tasks complete and filter my list so I can focus on what remains.

Acceptance criteria:
- A task can be marked complete or not complete.
- The updated status is saved through the API.
- The All filter shows every task.
- The Completed filter shows completed tasks only.

## US5 — Delete a task

As a signed-in user, I want to delete a task I no longer need.

Acceptance criteria:
- The app asks for confirmation before deletion.
- Cancel leaves the task unchanged.
- Confirm sends a delete request to the API.
- A successful deletion removes the task from the visible list.
- The backend prevents users from deleting another user's task.
- A `403` response leaves the task visible and displays a not-allowed message.

## US6 — Maintain an authenticated session

As a user, I want the app to verify my session before showing protected pages.

Acceptance criteria:
- If no token is stored, opening a protected route redirects to login without a loading delay.
- If a token is stored, protected routes show a loading state while `GET /auth/me` verifies it.
- If the token is valid, the protected page appears without briefly showing the login page.
- If the token is invalid or expired, the app clears the stored token and user state and redirects to login.
- A protected API `401` clears the matching session and redirects to login.
- A protected API `403` keeps the user signed in and displays the API's not-allowed message.
- A temporary non-`401` profile-check failure does not invent a user or silently mark the token invalid; the user sees a retry option.
- Login `401` responses are shown on the login form and do not invoke the global session-clearing handler.
- Logout removes the token from local storage, clears the shared user state, and returns the user to login.
