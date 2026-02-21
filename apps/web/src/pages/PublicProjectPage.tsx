import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiFetch } from "../lib/api";
import type { Task } from "../types";

type PublicProject = {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  tasks: Task[];
  client?: {
    id: string;
    name: string;
  };
};

export function PublicProjectPage() {
  const { token } = useParams();
  const [project, setProject] = useState<PublicProject | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadProject() {
    if (!token) return;

    try {
      const response = await apiFetch<PublicProject>(`/share/project/${token}`);
      setProject(response);
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadProject();
  }, [token]);

  if (!project) {
    return <div className="public-shell">{error ?? "Loading project..."}</div>;
  }

  return (
    <div className="public-shell">
      <section className="public-card">
        <p className="badge">Client shared project view</p>
        <h1>{project.name}</h1>
        <p>{project.description}</p>
        <p>
          Client: <strong>{project.client?.name}</strong>
        </p>

        <table className="table">
          <thead>
            <tr>
              <th>Task</th>
              <th>Status</th>
              <th>Type</th>
              <th>Real Hours</th>
              <th>Approval</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {project.tasks.map((task) => (
              <tr key={task.id}>
                <td>{task.title}</td>
                <td>{task.status}</td>
                <td>{task.type}</td>
                <td>{Math.round(task.realTimeSeconds / 3600)}</td>
                <td>{task.approved ? "Approved" : task.requiresApproval ? "Pending" : "Not required"}</td>
                <td>
                  {task.linkPublicToken ? (
                    <a href={`/share/task/${task.linkPublicToken}`} target="_blank" rel="noreferrer">
                      Open
                    </a>
                  ) : (
                    "-"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
