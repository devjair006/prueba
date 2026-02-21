import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Notification } from "../types";

export function NotificationsPage() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function loadNotifications() {
    if (!token) return;

    try {
      const response = await apiFetch<Notification[]>("/notifications", { token });
      setNotifications(response);
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, [token]);

  async function markRead(notificationId: string) {
    if (!token) return;

    try {
      await apiFetch(`/notifications/${notificationId}/read`, {
        token,
        method: "PATCH"
      });
      await loadNotifications();
    } catch (markError) {
      setError((markError as Error).message);
    }
  }

  async function markAll() {
    if (!token) return;

    try {
      await apiFetch(`/notifications/read-all`, {
        token,
        method: "PATCH"
      });
      await loadNotifications();
    } catch (markError) {
      setError((markError as Error).message);
    }
  }

  return (
    <section className="panel">
      <header className="panel-title">
        <h3>Notifications</h3>
        <button className="button" onClick={markAll}>
          Mark all as read
        </button>
      </header>

      {error ? <div className="alert error">{error}</div> : null}

      <div className="notification-list">
        {notifications.map((notification) => (
          <article key={notification.id} className={notification.isRead ? "notification-item" : "notification-item unread"}>
            <div>
              <p className="micro">{notification.type}</p>
              <h4>{notification.title}</h4>
              <p>{notification.body}</p>
              <small>{new Date(notification.createdAt).toLocaleString()}</small>
            </div>

            {!notification.isRead ? (
              <button className="button" onClick={() => markRead(notification.id)}>
                Mark read
              </button>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
