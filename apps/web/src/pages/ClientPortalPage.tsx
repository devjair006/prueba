import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Project, Task } from "../types";

export function ClientPortalPage() {
  const { token, user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasksByProject, setTasksByProject] = useState<Record<string, Task[]>>({});
  const [error, setError] = useState<string | null>(null);

  async function loadPortal() {
    if (!token) return;

    try {
      const projectList = await apiFetch<Project[]>("/projects", { token });
      setProjects(projectList);

      const taskEntries = await Promise.all(
        projectList.map(async (project) => {
          const tasks = await apiFetch<Task[]>(`/projects/${project.id}/tasks`, { token });
          return [project.id, tasks] as const;
        })
      );

      setTasksByProject(Object.fromEntries(taskEntries));
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadPortal();
  }, [token]);

  async function decideScope(taskId: string, approve: boolean) {
    if (!token) return;

    const comments = window.prompt(approve ? "Comentario de aprobación" : "Motivo de rechazo") ?? undefined;

    try {
      await apiFetch(`/tasks/${taskId}/scope-approval`, {
        token,
        method: "POST",
        body: JSON.stringify({ approve, comments })
      });
      await loadPortal();
    } catch (decisionError) {
      setError((decisionError as Error).message);
    }
  }

  if (user?.role !== "CLIENT") {
    return (
      <section className="panel">
        <h3>Client Portal</h3>
        <p className="muted">Esta vista está optimizada para rol CLIENT. Puedes revisar proyectos como usuario interno.</p>
      </section>
    );
  }

  return (
    <div className="panel-stack">
      <section className="panel">
        <h3>My projects</h3>
        {error ? <div className="alert error">{error}</div> : null}

        {projects.map((project) => (
          <article className="portal-project" key={project.id}>
            <header>
              <h4>{project.name}</h4>
              <p>{project.description ?? "No description"}</p>
              <Link to={`/projects/${project.id}/board`} className="link">
                Open board view
              </Link>
            </header>

            <div className="portal-task-list">
              {(tasksByProject[project.id] ?? []).map((task) => (
                <article className="portal-task" key={task.id}>
                  <div>
                    <h5>{task.title}</h5>
                    <p>
                      {task.status} · {Math.round(task.realTimeSeconds / 3600)} h
                    </p>
                  </div>

                  <div className="inline-actions">
                    {task.linkPublicToken ? (
                      <a className="button ghost" href={`/share/task/${task.linkPublicToken}`} target="_blank" rel="noreferrer">
                        Public view
                      </a>
                    ) : null}

                    {task.type === "ADDITIONAL" && task.status === "SCOPE_PENDING_APPROVAL" ? (
                      <>
                        <button className="button primary" onClick={() => decideScope(task.id, true)}>
                          Approve scope
                        </button>
                        <button className="button danger" onClick={() => decideScope(task.id, false)}>
                          Reject
                        </button>
                      </>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
