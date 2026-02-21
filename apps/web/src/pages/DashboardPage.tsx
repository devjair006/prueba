import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";

type MetricsResponse = {
  summary: {
    totalTasks: number;
    completedTasks: number;
    delayedTasks: number;
    totalEstimatedHours: number;
    totalRealHours: number;
    productivity: number;
  };
  timeByProject: Array<{ projectId: string; projectName: string; hours: number; tasks: number }>;
  timeByDeveloper: Array<{ userId: string; fullName: string; hours: number; tasks: number }>;
};

export function DashboardPage() {
  const { token } = useAuth();
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadMetrics() {
    if (!token) return;

    try {
      const response = await apiFetch<MetricsResponse>("/metrics/overview", { token });
      setMetrics(response);
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadMetrics();
  }, [token]);

  if (!metrics) {
    return <div>{error ? <span className="alert error">{error}</span> : "Loading dashboard..."}</div>;
  }

  return (
    <div className="dashboard-grid">
      <section className="panel wide dashboard-hero">
        <div>
          <p className="micro">Execution Health</p>
          <h3>Project Delivery Control Center</h3>
          <p className="muted">
            Seguimiento en tiempo real de productividad, desviación de horas y tareas críticas.
          </p>
        </div>
        <div className="hero-pill">
          <span>Productivity</span>
          <strong>{metrics.summary.productivity}%</strong>
        </div>
      </section>

      <article className="kpi-card">
        <h3>Total tasks</h3>
        <p>{metrics.summary.totalTasks}</p>
      </article>
      <article className="kpi-card">
        <h3>Completed</h3>
        <p>{metrics.summary.completedTasks}</p>
      </article>
      <article className="kpi-card">
        <h3>Delayed</h3>
        <p>{metrics.summary.delayedTasks}</p>
      </article>
      <article className="kpi-card">
        <h3>Productivity</h3>
        <p>{metrics.summary.productivity}%</p>
      </article>
      <article className="kpi-card">
        <h3>Estimated Hours</h3>
        <p>{metrics.summary.totalEstimatedHours}</p>
      </article>
      <article className="kpi-card">
        <h3>Real Hours</h3>
        <p>{metrics.summary.totalRealHours}</p>
      </article>

      <section className="panel wide">
        <h3>Time by project</h3>
        <ul className="stat-list">
          {metrics.timeByProject.map((project) => (
            <li key={project.projectId}>
              <span className="stat-main">{project.projectName}</span>
              <div className="stat-meta">
                <strong>
                  {project.hours} h · {project.tasks} tasks
                </strong>
                <div className="meter">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        (project.hours /
                          Math.max(1, metrics.timeByProject[0]?.hours || project.hours || 1)) *
                          100
                      )}%`
                    }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel wide">
        <h3>Time by developer</h3>
        <ul className="stat-list">
          {metrics.timeByDeveloper.map((dev) => (
            <li key={dev.userId}>
              <span className="stat-main">{dev.fullName}</span>
              <div className="stat-meta">
                <strong>
                  {dev.hours} h · {dev.tasks} tasks
                </strong>
                <div className="meter">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        (dev.hours /
                          Math.max(1, metrics.timeByDeveloper[0]?.hours || dev.hours || 1)) *
                          100
                      )}%`
                    }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
