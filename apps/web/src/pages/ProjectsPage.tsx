import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Client, Project, User } from "../types";

export function ProjectsPage() {
  const { token, user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [developers, setDevelopers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    description: "",
    clientId: "",
    priority: "MEDIUM",
    responsibleIds: [] as string[]
  });

  const canCreateProject = user?.role === "ADMIN" || user?.role === "PROJECT_MANAGER";

  async function loadData() {
    if (!token) return;

    try {
      const projectData = await apiFetch<Project[]>("/projects", { token });
      setProjects(projectData);

      if (canCreateProject) {
        const [clientData, userData] = await Promise.all([
          apiFetch<Client[]>("/clients", { token }),
          apiFetch<User[]>("/meta/users", { token })
        ]);

        setClients(clientData);
        setDevelopers(userData.filter((candidate) => candidate.role === "DEVELOPER"));
      }
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadData();
  }, [token, user?.role]);

  async function handleCreateProject(event: FormEvent) {
    event.preventDefault();

    if (!token) return;

    try {
      await apiFetch("/projects", {
        token,
        method: "POST",
        body: JSON.stringify({
          ...form,
          status: "ACTIVE"
        })
      });

      setForm({
        name: "",
        description: "",
        clientId: "",
        priority: "MEDIUM",
        responsibleIds: []
      });

      await loadData();
    } catch (createError) {
      setError((createError as Error).message);
    }
  }

  async function handleShareProject(projectId: string) {
    if (!token) return;

    try {
      const response = await apiFetch<{ shareUrl: string }>(`/projects/${projectId}/share-link`, {
        token,
        method: "POST",
        body: JSON.stringify({})
      });

      await navigator.clipboard.writeText(`${window.location.origin}${response.shareUrl}`);
      alert("Public link copied to clipboard.");
    } catch (shareError) {
      setError((shareError as Error).message);
    }
  }

  return (
    <div className="projects-grid">
      <section className="panel">
        <h3>Projects</h3>
        {error ? <div className="alert error">{error}</div> : null}

        <div className="project-cards">
          {projects.map((project) => (
            <article key={project.id} className="project-card">
              <div>
                <p className="micro">{project.status}</p>
                <h4>{project.name}</h4>
                <p>{project.description ?? "No description"}</p>
              </div>
              <div className="project-actions">
                <Link className="button primary" to={`/projects/${project.id}/board`}>
                  Open Board
                </Link>
                {(user?.role === "ADMIN" || user?.role === "PROJECT_MANAGER") && (
                  <button className="button" onClick={() => handleShareProject(project.id)}>
                    Share link
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {canCreateProject ? (
        <section className="panel">
          <h3>Create Project</h3>
          <form className="form-stack" onSubmit={handleCreateProject}>
            <label>
              Name
              <input
                className="input"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                required
              />
            </label>

            <label>
              Description
              <textarea
                className="textarea"
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </label>

            <label>
              Client
              <select
                className="input"
                value={form.clientId}
                onChange={(event) => setForm((prev) => ({ ...prev, clientId: event.target.value }))}
                required
              >
                <option value="">Select client</option>
                {clients.map((client) => (
                  <option value={client.id} key={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Priority
              <select
                className="input"
                value={form.priority}
                onChange={(event) => setForm((prev) => ({ ...prev, priority: event.target.value }))}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </label>

            <label>
              Responsible developers
              <select
                className="input"
                multiple
                value={form.responsibleIds}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    responsibleIds: Array.from(event.target.selectedOptions).map((option) => option.value)
                  }))
                }
              >
                {developers.map((developer) => (
                  <option key={developer.id} value={developer.id}>
                    {developer.fullName}
                  </option>
                ))}
              </select>
            </label>

            <button className="button primary" type="submit">
              Create
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
