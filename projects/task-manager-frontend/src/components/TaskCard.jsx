import { Link } from "react-router-dom";

export default function TaskCard({ task, onToggle, onDelete }) {
  return (
    <article className={`task-card ${task.completed ? "task-card-complete" : ""}`}>
      <div className="task-card-main">
        <div className="task-card-heading">
          <h2>
            <Link to={`/tasks/${task.id}`}>{task.title}</Link>
          </h2>
          <span className={`status-pill ${task.completed ? "status-done" : "status-open"}`}>
            {task.completed ? "Completed" : "Not completed"}
          </span>
        </div>

        {task.description && <p className="task-description">{task.description}</p>}
      </div>

      <div className="task-actions">
        <button className="button button-secondary" onClick={() => onToggle(task)}>
          Mark {task.completed ? "incomplete" : "complete"}
        </button>
        <Link className="button button-quiet" to={`/tasks/${task.id}/edit`}>
          Edit
        </Link>
        <button className="button button-danger-quiet" onClick={() => onDelete(task)}>
          Delete
        </button>
      </div>
    </article>
  );
}
