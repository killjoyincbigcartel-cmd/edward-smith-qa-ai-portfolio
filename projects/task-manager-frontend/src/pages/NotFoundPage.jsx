import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="auth-page">
      <section className="panel auth-panel">
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <p className="muted">The page you're looking for doesn't exist.</p>
        <Link className="button button-primary" to="/">Go home</Link>
      </section>
    </main>
  );
}
