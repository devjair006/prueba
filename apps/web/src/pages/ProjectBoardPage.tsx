import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { KanbanBoard } from "../components/KanbanBoard";
import { TaskDetailPanel } from "../components/TaskDetailPanel";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Project, Task, TaskStatus } from "../types";
import { TASK_STATUSES } from "../types";

type KanbanResponse = Array<{ status: TaskStatus; items: Task[] }>;

export function ProjectBoardPage() {
  const { projectId } = useParams();
  const { token, user } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [kanban, setKanban] = useState<KanbanResponse>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    type: "NORMAL",
    priority: "MEDIUM",
    estimatedHours: 1,
    requiresApproval: false
  });

  async function loadBoard() {
    if (!token || !projectId) return;

    try {
      const [projectData, kanbanData] = await Promise.all([
        apiFetch<Project>(`/projects/${projectId}`, { token }),
        apiFetch<KanbanResponse>(`/projects/${projectId}/kanban`, { token })
      ]);

      setProject(projectData);
      setKanban(kanbanData);
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadBoard();
  }, [token, projectId]);

  const tasksByStatus = useMemo(() => {
    const initial = Object.fromEntries(TASK_STATUSES.map((status) => [status, []])) as Record<
      TaskStatus,
      Task[]
    >;

    for (const column of kanban) {
      initial[column.status] = column.items;
    }

    return initial;
  }, [kanban]);

  async function handleMove(taskId: string, status: TaskStatus) {
    if (!token) return;

    try {
      await apiFetch(`/tasks/${taskId}/move`, {
        token,
        method: "POST",
        body: JSON.stringify({ status })
      });

      await loadBoard();
    } catch (moveError) {
      setError((moveError as Error).message);
    }
  }

  async function handleCreateTask(event: FormEvent) {
    event.preventDefault();

    if (!token || !projectId) return;

    try {
      await apiFetch(`/projects/${projectId}/tasks`, {
        token,
        method: "POST",
        body: JSON.stringify(taskForm)
      });

      setTaskForm({
        title: "",
        description: "",
        type: "NORMAL",
        priority: "MEDIUM",
        estimatedHours: 1,
        requiresApproval: false
      });

      await loadBoard();
    } catch (createError) {
      setError((createError as Error).message);
    }
  }

  const canCreateTasks = user?.role !== "CLIENT";

  return (
    <div className="board-shell">
      <section className="panel">
        <header className="panel-title">
          <div>
            <h3>{project?.name ?? "Project board"}</h3>
            <p>{project?.description}</p>
          </div>
          <div>
            <span className="badge">{project?.status}</span>
          </div>
        </header>

        {error ? <div className="alert error">{error}</div> : null}

        <KanbanBoard tasksByStatus={tasksByStatus} onMove={handleMove} onOpenTask={setSelectedTaskId} />
      </section>

      <section className="panel">
        {canCreateTasks ? (
          <>
            <h3>Create Task</h3>
            <form className="form-stack" onSubmit={handleCreateTask}>
              <label>
                Title
                <input
                  className="input"
                  value={taskForm.title}
                  onChange={(event) => setTaskForm((prev) => ({ ...prev, title: event.target.value }))}
                  required
                />
              </label>

              <label>
                Description
                <textarea
                  className="textarea"
                  value={taskForm.description}
                  onChange={(event) => setTaskForm((prev) => ({ ...prev, description: event.target.value }))}
                />
              </label>

              <div className="row-grid">
                <label>
                  Type
                  <select
                    className="input"
                    value={taskForm.type}
                    onChange={(event) => setTaskForm((prev) => ({ ...prev, type: event.target.value }))}
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="ADDITIONAL">ADDITIONAL</option>
                  </select>
                </label>

                <label>
                  Priority
                  <select
                    className="input"
                    value={taskForm.priority}
                    onChange={(event) => setTaskForm((prev) => ({ ...prev, priority: event.target.value }))}
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </label>

                <label>
                  Est. hours
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step={0.5}
                    value={taskForm.estimatedHours}
                    onChange={(event) =>
                      setTaskForm((prev) => ({ ...prev, estimatedHours: Number(event.target.value) }))
                    }
                  />
                </label>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={taskForm.requiresApproval}
                  onChange={(event) =>
                    setTaskForm((prev) => ({ ...prev, requiresApproval: event.target.checked }))
                  }
                />
                Requires client approval
              </label>

              <button className="button primary" type="submit">
                Create Task
              </button>
            </form>
          </>
        ) : (
          <div className="muted">Client role cannot create normal tasks in this view.</div>
        )}
      </section>

      {selectedTaskId && token && user ? (
        <TaskDetailPanel
          taskId={selectedTaskId}
          token={token}
          role={user.role}
          onClose={() => setSelectedTaskId(null)}
          onRefreshBoard={loadBoard}
        />
      ) : null}
    </div>
  );
}
