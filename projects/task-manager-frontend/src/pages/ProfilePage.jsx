import { useAuth } from "../auth/AuthContext";

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <section>
      <p className="eyebrow">Account</p>
      <h1>Profile</h1>

      <div className="panel profile-panel">
        <h2>Signed-in account</h2>
        {user?.name && <p><strong>Name:</strong> {user.name}</p>}
        {user?.email && <p><strong>Email:</strong> {user.email}</p>}
        {!user && (
          <p>
            Your session token is saved in this browser. Account details will appear
            here when the login endpoint returns a user object.
          </p>
        )}
      </div>
    </section>
  );
}
