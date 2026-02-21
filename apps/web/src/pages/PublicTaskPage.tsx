import { FormEvent, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiFetch } from "../lib/api";
import type { Task } from "../types";

export function PublicTaskPage() {
  const { token } = useParams();
  const [task, setTask] = useState<(Task & { project?: { name: string } }) | null>(null);
  const [signatureName, setSignatureName] = useState("");
  const [comments, setComments] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadTask() {
    if (!token) return;

    try {
      const response = await apiFetch<Task & { project?: { name: string } }>(`/share/task/${token}`);
      setTask(response);
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadTask();
  }, [token]);

  async function handleDecision(approve: boolean) {
    if (!token) return;

    try {
      const response = await apiFetch<{ message: string }>(`/share/task/${token}/approve`, {
        method: "POST",
        body: JSON.stringify({ approve, comments, signatureName })
      });

      setStatusMessage(response.message);
      await loadTask();
    } catch (decisionError) {
      setError((decisionError as Error).message);
    }
  }

  if (!task) {
    return <div className="public-shell">{error ?? "Loading task..."}</div>;
  }

  return (
    <div className="public-shell">
      <section className="public-card">
        <p className="badge">Client approval portal</p>
        <h1>{task.title}</h1>
        <p>
          Project: <strong>{task.project?.name}</strong>
        </p>
        <p>{task.description}</p>

        <div className="panel-grid">
          <div className="chip">Status: {task.status}</div>
          <div className="chip">Approval required: {task.requiresApproval ? "Yes" : "No"}</div>
          <div className="chip">Approved: {task.approved ? "Yes" : "No"}</div>
        </div>

        <h3>Evidences</h3>
        <div className="evidence-grid">
          {task.evidences?.map((evidence) => (
            <a className="evidence-card" key={evidence.id} href={evidence.imageUrl} target="_blank" rel="noreferrer">
              <img src={evidence.imageUrl} alt={evidence.description} loading="lazy" />
              <p>{evidence.description}</p>
            </a>
          ))}
        </div>

        <form
          className="form-stack"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            handleDecision(true);
          }}
        >
          <label>
            Signature name
            <input
              className="input"
              value={signatureName}
              onChange={(event) => setSignatureName(event.target.value)}
              required
            />
          </label>

          <label>
            Comments
            <textarea
              className="textarea"
              value={comments}
              onChange={(event) => setComments(event.target.value)}
            />
          </label>

          {error ? <div className="alert error">{error}</div> : null}
          {statusMessage ? <div className="alert success">{statusMessage}</div> : null}

          <div className="inline-actions">
            <button className="button primary" type="submit">
              Approve
            </button>
            <button className="button danger" type="button" onClick={() => handleDecision(false)}>
              Reject
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
