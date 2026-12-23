import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TaskCard from "../components/TaskCard";
import { deleteTask, getTasks, setTaskCompleted } from "../api/tasks";

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [filter, setFilter] = useState("all");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTasks() {
      setStatus("loading");
      setError("");

      try {
        const items = await getTasks({ signal: controller.signal });
        setTasks(items);
        setStatus(items.length === 0 ? "empty" : "success");
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Something went wrong while loading tasks.");
        setStatus("error");
      }
    }

    loadTasks();
    return () => controller.abort();
  }, [retryCount]);

  const visibleTasks = useMemo(() => {
    if (filter === "completed") {
      return tasks.filter((task) => task.completed);
    }

    return tasks;
  }, [tasks, filter]);

  async function handleToggle(task) {
    setActionError("");

    try {
      const nextCompleted = !task.completed;
      const updated = await setTaskCompleted(task.id, nextCompleted);

      setTasks((current) =>
        current.map((item) =>
          item.id === task.id
            ? { ...item, ...(updated || {}), completed: updated?.completed ?? nextCompleted }
            : item
        )
      );
    } catch (err) {
      setActionError(err.message || "Unable to update this task.");
    }
  }

  async function handleDelete(task) {
    const confirmed = window.confirm(`Delete "${task.title}"?`);
    if (!confirmed) return;

    setActionError("");

    try {
      await deleteTask(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setStatus((current) => (tasks.length === 1 ? "empty" : current));
    } catch (err) {
      setActionError(err.message || "Unable to delete this task.");
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1>My Tasks</h1>
          <p className="muted">Keep track of what needs to get done.</p>
        </div>
        <Link className="button button-primary" to="/tasks/new">+ New Task</Link>
      </div>

      <div className="filter-row" aria-label="Task filters">
        <button
          className={`filter-button ${filter === "all" ? "filter-active" : ""}`}
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
        >
          All
        </button>
        <button
          className={`filter-button ${filter === "completed" ? "filter-active" : ""}`}
          onClick={() => setFilter("completed")}
          aria-pressed={filter === "completed"}
        >
          Completed
        </button>
      </div>

      {actionError && <p className="notice notice-error" role="alert">{actionError}</p>}

      {status === "loading" && (
        <div className="panel state-panel">
          <p>Loading tasks...</p>
        </div>
      )}

      {status === "error" && (
        <div className="panel state-panel">
          <h2>Couldn't load your tasks</h2>
          <p>{error}</p>
          <button
            className="button button-primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {status === "empty" && (
        <div className="panel state-panel">
          <h2>No tasks yet</h2>
          <p>Create your first task and it will show up here.</p>
          <Link className="button button-primary" to="/tasks/new">Create a task</Link>
        </div>
      )}

      {status === "success" && visibleTasks.length === 0 && (
        <div className="panel state-panel">
          <h2>No completed tasks</h2>
          <p>Tasks you mark complete will appear here.</p>
        </div>
      )}

      {status === "success" && visibleTasks.length > 0 && (
        <div className="task-list">
          {visibleTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggle={handleToggle}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
