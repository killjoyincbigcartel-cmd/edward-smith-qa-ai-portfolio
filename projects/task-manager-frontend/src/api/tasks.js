import { ApiError, apiRequest } from "./client";

function unwrapTask(data) {
  return data?.task ?? data;
}

export async function getTasks({ signal } = {}) {
  const data = await apiRequest("/tasks", { method: "GET", signal });
  const items = Array.isArray(data) ? data : data?.items;

  if (!Array.isArray(items)) {
    throw new ApiError(
      500,
      "INVALID_RESPONSE",
      "The server returned an invalid tasks response. Expected an items array."
    );
  }

  return items;
}

export async function getTask(id, { signal } = {}) {
  const data = await apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: "GET",
    signal,
  });
  return unwrapTask(data);
}

export async function createTask(values) {
  const data = await apiRequest("/tasks", {
    method: "POST",
    body: JSON.stringify(values),
  });
  return unwrapTask(data);
}

export async function updateTask(id, values) {
  const data = await apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(values),
  });
  return unwrapTask(data);
}

export async function setTaskCompleted(id, completed) {
  const data = await apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ completed }),
  });
  return unwrapTask(data);
}

export async function deleteTask(id) {
  return apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
