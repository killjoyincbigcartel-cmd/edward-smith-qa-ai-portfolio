import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import TaskForm from "../components/TaskForm";
import { createTask, getTask, updateTask } from "../api/tasks";

export default function TaskFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const [task, setTask] = useState(null);
  const [status, setStatus] = useState(isEditing ? "loading" : "ready");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) return undefined;

    const controller = new AbortController();

    async function loadTask() {
      setStatus("loading");
      setError("");

      try {
        const result = await getTask(id, { signal: controller.signal });
        setTask(result);
        setStatus("ready");
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Unable to load this task.");
        setStatus("error");
      }
    }

    loadTask();
    return () => controller.abort();
  }, [id, isEditing]);

  async function handleSubmit(values) {
    setError("");
    setSaving(true);

    try {
      const savedTask = isEditing
        ? await updateTask(id, values)
        : await createTask(values);

      const savedId = savedTask?.id || id;

      if (savedId) {
        navigate(`/tasks/${savedId}`, { replace: true });
      } else {
        navigate("/tasks", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Unable to save this task.");
    } finally {
      setSaving(false);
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
          <p className="eyebrow">{isEditing ? "Make changes" : "Add something new"}</p>
          <h1>{isEditing ? "Edit Task" : "New Task"}</h1>
        </div>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <TaskForm
        initialValues={task || { title: "", description: "" }}
        onSubmit={handleSubmit}
        submitLabel={isEditing ? "Save changes" : "Create task"}
        saving={saving}
      />

      <p className="back-link"><Link to="/tasks">Cancel and go back</Link></p>
    </section>
  );
}
