import { useEffect, useMemo, useState } from "react";
import { apiFetch, uploadFile } from "../lib/api";
import type { Task, UserRole } from "../types";

function roleCanTrackTime(role: UserRole) {
  return role === "ADMIN" || role === "PROJECT_MANAGER" || role === "DEVELOPER";
}

type Props = {
  taskId: string;
  token: string;
  role: UserRole;
  onClose: () => void;
  onRefreshBoard: () => Promise<void>;
};

export function TaskDetailPanel({ taskId, token, role, onClose, onRefreshBoard }: Props) {
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [evidenceDescription, setEvidenceDescription] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);

  const [messageDraft, setMessageDraft] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [commentBody, setCommentBody] = useState("");

  const canTrackTime = useMemo(() => roleCanTrackTime(role), [role]);

  async function loadTask() {
    setLoading(true);
    setError(null);

    try {
      const response = await apiFetch<Task>(`/tasks/${taskId}`, { token });
      setTask(response);
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTask();
  }, [taskId]);

  async function executeAction(action: () => Promise<unknown>) {
    setLoading(true);
    setError(null);

    try {
      await action();
      await loadTask();
      await onRefreshBoard();
    } catch (actionError) {
      setError((actionError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadEvidence() {
    await executeAction(async () => {
      let finalUrl = evidenceUrl;

      if (evidenceFile) {
        const uploaded = await uploadFile(evidenceFile, token);
        finalUrl = uploaded.url;
      }

      if (!finalUrl) {
        throw new Error("Debes ingresar URL o subir archivo para la evidencia");
      }

      await apiFetch(`/tasks/${taskId}/evidences`, {
        token,
        method: "POST",
        body: JSON.stringify({
          imageUrl: finalUrl,
          description: evidenceDescription
        })
      });

      setEvidenceDescription("");
      setEvidenceUrl("");
      setEvidenceFile(null);
    });
  }

  async function handleGenerateMessage() {
    await executeAction(async () => {
      const draft = await apiFetch<{ message: string }>(`/tasks/${taskId}/generate-message`, {
        token,
        method: "POST"
      });

      setMessageDraft(draft.message);
    });
  }

  async function handleCreateShareLink() {
    await executeAction(async () => {
      const share = await apiFetch<{ shareUrl: string }>(`/tasks/${taskId}/share-link`, {
        token,
        method: "POST",
        body: JSON.stringify({})
      });

      const absolute = `${window.location.origin}${share.shareUrl}`;
      setShareUrl(absolute);
      await navigator.clipboard.writeText(absolute);
    });
  }

  async function handleAddComment() {
    await executeAction(async () => {
      await apiFetch(`/tasks/${taskId}/comments`, {
        token,
        method: "POST",
        body: JSON.stringify({ body: commentBody, isInternal: role !== "CLIENT" })
      });

      setCommentBody("");
    });
  }

  if (loading && !task) {
    return <aside className="task-panel">Loading task...</aside>;
  }

  if (!task) {
    return <aside className="task-panel">Task not found.</aside>;
  }

  return (
    <aside className="task-panel">
      <header className="panel-header">
        <div>
          <p className="micro">Task</p>
          <h3>{task.title}</h3>
        </div>
        <button className="button ghost" onClick={onClose}>
          Close
        </button>
      </header>

      <p className="muted">{task.description ?? "No description"}</p>

      {error ? <div className="alert error">{error}</div> : null}

      <div className="panel-grid">
        <div className="chip">Status: {task.status}</div>
        <div className="chip">Priority: {task.priority}</div>
        <div className="chip">Real: {Math.round(task.realTimeSeconds / 60)} min</div>
        <div className="chip">Approval: {task.approved ? "Approved" : "Pending"}</div>
      </div>

      {canTrackTime ? (
        <section className="panel-section">
          <h4>Time Tracking</h4>
          <div className="inline-actions">
            <button className="button primary" onClick={() => executeAction(() => apiFetch(`/tasks/${taskId}/timer/start`, { token, method: "POST" }))}>
              Start
            </button>
            <button className="button" onClick={() => executeAction(() => apiFetch(`/tasks/${taskId}/timer/pause`, { token, method: "POST" }))}>
              Pause
            </button>
            <button className="button" onClick={() => executeAction(() => apiFetch(`/tasks/${taskId}/timer/stop`, { token, method: "POST" }))}>
              Stop
            </button>
          </div>
        </section>
      ) : null}

      {canTrackTime ? (
        <section className="panel-section">
          <h4>Evidence Upload</h4>
          <input
            className="input"
            placeholder="Evidence description"
            value={evidenceDescription}
            onChange={(event) => setEvidenceDescription(event.target.value)}
          />
          <input
            className="input"
            placeholder="Image URL (optional if uploading file)"
            value={evidenceUrl}
            onChange={(event) => setEvidenceUrl(event.target.value)}
          />
          <input
            className="input"
            type="file"
            accept="image/*"
            onChange={(event) => setEvidenceFile(event.target.files?.[0] ?? null)}
          />
          <button className="button primary" onClick={handleUploadEvidence}>
            Add evidence
          </button>
        </section>
      ) : null}

      <section className="panel-section">
        <h4>Client Message Generator</h4>
        <button className="button" onClick={handleGenerateMessage}>
          Generate message
        </button>
        <textarea
          className="textarea"
          value={messageDraft}
          onChange={(event) => setMessageDraft(event.target.value)}
          placeholder="Generated message"
        />
        <button
          className="button ghost"
          onClick={async () => {
            if (!messageDraft) return;
            await navigator.clipboard.writeText(messageDraft);
          }}
        >
          Copy message
        </button>
      </section>

      <section className="panel-section">
        <h4>Public Link</h4>
        <button className="button" onClick={handleCreateShareLink}>
          Generate secure link
        </button>
        {shareUrl ? (
          <a className="link" href={shareUrl} target="_blank" rel="noreferrer">
            {shareUrl}
          </a>
        ) : null}
      </section>

      <section className="panel-section">
        <h4>Comments</h4>
        <div className="comments-list">
          {task.comments?.map((comment) => (
            <article key={comment.id} className="comment-item">
              <div className="comment-title">
                <strong>{comment.author?.fullName ?? "External"}</strong>
                <span>{new Date(comment.createdAt).toLocaleString()}</span>
              </div>
              <p>{comment.body}</p>
            </article>
          ))}
        </div>

        <textarea
          className="textarea"
          value={commentBody}
          onChange={(event) => setCommentBody(event.target.value)}
          placeholder="Add comment"
        />
        <button className="button" onClick={handleAddComment}>
          Post comment
        </button>
      </section>

      <section className="panel-section">
        <h4>Evidences ({task.evidences?.length ?? 0})</h4>
        <div className="evidence-grid">
          {task.evidences?.map((evidence) => (
            <a className="evidence-card" key={evidence.id} href={evidence.imageUrl} target="_blank" rel="noreferrer">
              <img src={evidence.imageUrl} alt={evidence.description} loading="lazy" />
              <p>{evidence.description}</p>
            </a>
          ))}
        </div>
      </section>
    </aside>
  );
}
