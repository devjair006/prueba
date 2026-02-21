import type { Task, TaskStatus } from "../types";
import { PRIORITY_COLORS, STATUS_LABELS, TASK_STATUSES } from "../types";

type Props = {
  tasksByStatus: Record<TaskStatus, Task[]>;
  onMove: (taskId: string, status: TaskStatus) => Promise<void>;
  onOpenTask: (taskId: string) => void;
};

export function KanbanBoard({ tasksByStatus, onMove, onOpenTask }: Props) {
  return (
    <div className="kanban-grid">
      {TASK_STATUSES.map((status) => (
        <section
          key={status}
          className="kanban-column"
          onDragOver={(event) => event.preventDefault()}
          onDrop={async (event) => {
            event.preventDefault();
            const taskId = event.dataTransfer.getData("text/task-id");
            if (!taskId) return;
            await onMove(taskId, status);
          }}
        >
          <header className="kanban-column-header">
            <h3>{STATUS_LABELS[status]}</h3>
            <span>{tasksByStatus[status]?.length ?? 0}</span>
          </header>

          <div className="kanban-cards">
            {(tasksByStatus[status] ?? []).map((task) => (
              <article
                key={task.id}
                className="task-card"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/task-id", task.id);
                }}
                onClick={() => onOpenTask(task.id)}
              >
                <div className="task-card-top">
                  <span className="task-type">{task.type}</span>
                  <span className="priority-dot" style={{ background: PRIORITY_COLORS[task.priority] }} />
                </div>
                <h4>{task.title}</h4>
                <p>{task.description ?? "Sin descripción"}</p>

                <footer className="task-card-footer">
                  <span>{Math.round((task.realTimeSeconds ?? 0) / 3600)}h real</span>
                  <span>{task._count?.evidences ?? 0} evidencias</span>
                </footer>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
