const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

let unauthorizedHandler = null;

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Register the app-wide handler for rejected authenticated requests.
 * The returned cleanup function only unregisters the same handler.
 */
export function registerUnauthorizedHandler(handler) {
  if (typeof handler !== "function") {
    throw new TypeError("The unauthorized handler must be a function.");
  }

  unauthorizedHandler = handler;

  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export async function apiRequest(path, options = {}) {
  const {
    token: tokenOverride,
    skipAuth = false,
    skipGlobal401Handler = false,
    ...requestOptions
  } = options;

  const endpoint = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(requestOptions.headers || {});
  const storedToken =
    typeof window !== "undefined"
      ? window.localStorage.getItem("token")
      : null;
  const requestToken = skipAuth ? null : tokenOverride ?? storedToken;
  const isFormData =
    typeof FormData !== "undefined" && requestOptions.body instanceof FormData;

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  if (requestOptions.body != null && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (requestToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${requestToken}`);
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...requestOptions,
      headers,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to connect to the server. Please try again."
    );
  }

  let data = null;

  if (response.status !== 204) {
    const responseText = await response.text().catch(() => "");

    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        data = { message: responseText };
      }
    }
  }

  if (!response.ok) {
    const nestedError =
      data?.error && typeof data.error === "object" ? data.error : null;

    const code =
      data?.code ||
      nestedError?.code ||
      `HTTP_${response.status}`;

    const message =
      (typeof data?.message === "string" && data.message) ||
      (typeof nestedError?.message === "string" && nestedError.message) ||
      (typeof data?.error === "string" && data.error) ||
      (typeof data?.detail === "string" && data.detail) ||
      `Request failed with status ${response.status}.`;

    const apiError = new ApiError(response.status, code, message);

    // Login/register calls opt out. A 403 never reaches this handler.
    // Only clear the session associated with the token used by this request.
    if (
      response.status === 401 &&
      requestToken &&
      !skipGlobal401Handler &&
      unauthorizedHandler
    ) {
      try {
        unauthorizedHandler(requestToken, endpoint);
      } catch {
        // Preserve the original API error even if UI cleanup fails.
      }
    }

    throw apiError;
  }

  return data;
}
