import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ProtectedRoute({ children }) {
  const {
    token,
    user,
    isChecking,
    authError,
    authMessage,
    retryAuthCheck,
    logout,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (isChecking) {
    return (
      <div className="panel state-panel" role="status" aria-live="polite">
        <p>Checking your session...</p>
      </div>
    );
  }

  if (!token) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          message: authMessage || undefined,
        }}
      />
    );
  }

  if (authError || !user) {
    function returnToLogin() {
      logout();
      navigate("/login", {
        replace: true,
        state: { message: "Please log in to continue." },
      });
    }

    return (
      <div className="panel state-panel">
        <h1>Unable to verify your session</h1>
        <p role="alert">
          {authError || "The API did not return your account information."}
        </p>
        <div className="form-actions">
          <button
            className="button button-primary"
            type="button"
            onClick={retryAuthCheck}
          >
            Try again
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={returnToLogin}
          >
            Go to login
          </button>
        </div>
      </div>
    );
  }

  return children;
}
