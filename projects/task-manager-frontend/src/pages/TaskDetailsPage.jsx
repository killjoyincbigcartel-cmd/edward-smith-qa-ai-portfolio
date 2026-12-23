import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteTask, getTask, setTaskCompleted } from "../api/tasks";

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadTask() {
      setStatus("loading");
      setError("");

      try {
        const result = await getTask(id, { signal: controller.signal });
        setTask(result);
        setStatus("success");
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Unable to load this task.");
        setStatus("error");
      }
    }

    loadTask();
    return () => controller.abort();
  }, [id]);

  async function handleToggle() {
    try {
      const updated = await setTaskCompleted(task.id, !task.completed);
      setTask((current) => ({
        ...current,
        ...(updated || {}),
        completed: updated?.completed ?? !current.completed,
      }));
    } catch (err) {
      setError(err.message || "Unable to update this task.");
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${task.title}"?`)) return;

    try {
      await deleteTask(task.id);
      navigate("/tasks", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to delete this task.");
    }
  }

  if (status === "loading") {
    return <div className="panel state-panel"><p>Loading task...</p></div>;
  }

  if (status === "error") {
    return (
      <div className="panel state-panel">
        <h1>Unable to open task</h1>
        <p>{error}</p>
        <Link className="button button-secondary" to="/tasks">Back to tasks</Link>
      </div>
    );
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Task details</p>
          <h1>{task.title}</h1>
        </div>
        <Link className="button button-secondary" to={`/tasks/${task.id}/edit`}>Edit task</Link>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <article className="panel detail-panel">
        <p className="detail-status">
          Status: <strong>{task.completed ? "Completed" : "Not completed"}</strong>
        </p>
        <h2>Description</h2>
        <p className="detail-description">
          {task.description || "No description was added."}
        </p>

        <div className="form-actions">
          <button className="button button-primary" onClick={handleToggle}>
            Mark {task.completed ? "incomplete" : "complete"}
          </button>
          <button className="button button-danger" onClick={handleDelete}>
            Delete task
          </button>
          <Link className="button button-quiet" to="/tasks">Back to tasks</Link>
        </div>
      </article>
    </section>
  );
}
