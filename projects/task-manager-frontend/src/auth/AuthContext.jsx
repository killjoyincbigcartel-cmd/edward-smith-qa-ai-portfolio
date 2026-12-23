import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ApiError,
  apiRequest,
  registerUnauthorizedHandler,
} from "../api/client";

const AuthContext = createContext(null);
const TOKEN_KEY = "token";
const PROFILE_PATH = import.meta.env.VITE_AUTH_PROFILE_PATH || "/auth/me";

function getStoredToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function AuthProvider({ children, initialToken }) {
  const initialValue =
    initialToken === undefined ? getStoredToken() : initialToken;

  const [token, setToken] = useState(initialValue);
  const [user, setUser] = useState(null);
  const [isChecking, setIsChecking] = useState(Boolean(initialValue));
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [checkAttempt, setCheckAttempt] = useState(0);
  const tokenRef = useRef(initialValue);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const handleUnauthorized = useCallback((failedToken) => {
    // Ignore a late 401 from an older request if a newer login has happened.
    if (!failedToken || tokenRef.current !== failedToken) return;

    window.localStorage.removeItem(TOKEN_KEY);
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setIsChecking(false);
    setAuthError("");
    setAuthMessage("Your session expired. Please log in again.");
  }, []);

  useEffect(
    () => registerUnauthorizedHandler(handleUnauthorized),
    [handleUnauthorized]
  );

  useEffect(() => {
    const activeToken = token;
    const controller = new AbortController();
    let active = true;

    if (!activeToken) {
      setUser(null);
      setIsChecking(false);
      setAuthError("");

      return () => {
        active = false;
        controller.abort();
      };
    }

    setIsChecking(true);
    setAuthError("");

    async function verifySession() {
      try {
        const profile = await apiRequest(PROFILE_PATH, {
          method: "GET",
          token: activeToken,
          signal: controller.signal,
        });

        if (!active || tokenRef.current !== activeToken) return;

        let currentUser = profile;

        if (profile && Object.prototype.hasOwnProperty.call(profile, "user")) {
          currentUser = profile.user;
        } else if (
          profile?.data &&
          Object.prototype.hasOwnProperty.call(profile.data, "user")
        ) {
          currentUser = profile.data.user;
        } else if (profile?.data) {
          currentUser = profile.data;
        }

        if (
          !currentUser ||
          typeof currentUser !== "object" ||
          Array.isArray(currentUser)
        ) {
          throw new ApiError(
            502,
            "INVALID_PROFILE_RESPONSE",
            "The API returned an invalid current-user response."
          );
        }

        setUser(currentUser);
        setAuthError("");
        setAuthMessage("");
        setIsChecking(false);
      } catch (error) {
        if (
          !active ||
          error.name === "AbortError" ||
          tokenRef.current !== activeToken
        ) {
          return;
        }

        // The API client has already invoked the global handler for 401.
        if (error.status === 401) return;

        // A server/network problem is not proof that the token is invalid.
        // Keep the token, but do not render protected content without a user.
        setUser(null);
        setAuthError(error.message || "Unable to verify your session.");
        setIsChecking(false);
      }
    }

    verifySession();

    return () => {
      active = false;
      controller.abort();
    };
  }, [token, checkAttempt]);

  const login = useCallback(async (credentials) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
      skipAuth: true,
      skipGlobal401Handler: true,
    });

    const accessToken = data?.access_token || data?.token;

    if (typeof accessToken !== "string" || !accessToken.trim()) {
      throw new ApiError(
        502,
        "MISSING_ACCESS_TOKEN",
        "The login response did not include an access token."
      );
    }

    window.localStorage.setItem(TOKEN_KEY, accessToken);
    tokenRef.current = accessToken;
    setToken(accessToken);
    setUser(data?.user ?? null);
    setAuthError("");
    setAuthMessage("");
    setIsChecking(true);
    setCheckAttempt((attempt) => attempt + 1);

    return data;
  }, []);

  const register = useCallback((details) => {
    return apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(details),
      skipAuth: true,
      skipGlobal401Handler: true,
    });
  }, []);

  const logout = useCallback(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setIsChecking(false);
    setAuthError("");
    setAuthMessage("");
  }, []);

  const retryAuthCheck = useCallback(() => {
    if (!tokenRef.current) return;
    setAuthError("");
    setIsChecking(true);
    setCheckAttempt((attempt) => attempt + 1);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isChecking,
      isAuthenticated: Boolean(token && user && !isChecking),
      authError,
      authMessage,
      login,
      register,
      logout,
      retryAuthCheck,
    }),
    [
      token,
      user,
      isChecking,
      authError,
      authMessage,
      login,
      register,
      logout,
      retryAuthCheck,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }

  return context;
}
