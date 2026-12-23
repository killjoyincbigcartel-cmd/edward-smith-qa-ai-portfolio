import { useState } from "react";

export default function TaskForm({
  initialValues = { title: "", description: "" },
  onSubmit,
  submitLabel = "Save task",
  saving = false,
}) {
  const [title, setTitle] = useState(initialValues.title || "");
  const [description, setDescription] = useState(initialValues.description || "");

  async function handleSubmit(event) {
    event.preventDefault();
    await onSubmit({
      title: title.trim(),
      description: description.trim(),
    });
  }

  return (
    <form className="panel form-panel" onSubmit={handleSubmit}>
      <div className="form-field">
        <label htmlFor="title">Title *</label>
        <input
          id="title"
          name="title"
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={150}
          required
          autoFocus
        />
      </div>

      <div className="form-field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          name="description"
          rows="5"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
        />
      </div>

      <div className="form-actions">
        <button className="button button-primary" type="submit" disabled={saving}>
          {saving ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
