import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { User, UserRole } from "../types";

const internalRoleOptions: UserRole[] = ["ADMIN", "PROJECT_MANAGER", "DEVELOPER"];

function roleLabel(role: UserRole) {
  switch (role) {
    case "ADMIN":
      return "Admin";
    case "PROJECT_MANAGER":
      return "Project Manager";
    case "DEVELOPER":
      return "Developer";
    case "CLIENT":
      return "Client";
    default:
      return role;
  }
}

export function UsersPage() {
  const { token, user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "DEVELOPER" as UserRole,
    isActive: true
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    role: "DEVELOPER" as UserRole,
    isActive: true,
    password: ""
  });

  const canManageTeam = useMemo(() => user?.role === "ADMIN", [user?.role]);

  async function loadUsers() {
    if (!token || !canManageTeam) return;

    setLoading(true);
    setError(null);

    try {
      const response = await apiFetch<User[]>("/users?scope=internal", { token });
      setUsers(response);
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, [token, canManageTeam]);

  async function handleCreateUser(event: FormEvent) {
    event.preventDefault();
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetch<User>("/users", {
        token,
        method: "POST",
        body: JSON.stringify(createForm)
      });

      setCreateForm({
        fullName: "",
        email: "",
        password: "",
        role: "DEVELOPER",
        isActive: true
      });

      await loadUsers();
    } catch (createError) {
      setError((createError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function startEdit(targetUser: User) {
    setEditingId(targetUser.id);
    setEditForm({
      fullName: targetUser.fullName,
      email: targetUser.email,
      role: targetUser.role,
      isActive: Boolean(targetUser.isActive ?? true),
      password: ""
    });
  }

  async function handleSaveEdit(userId: string) {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetch<User>(`/users/${userId}`, {
        token,
        method: "PATCH",
        body: JSON.stringify({
          fullName: editForm.fullName,
          email: editForm.email,
          role: editForm.role,
          isActive: editForm.isActive,
          password: editForm.password || undefined
        })
      });

      setEditingId(null);
      await loadUsers();
    } catch (saveError) {
      setError((saveError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteUser(userId: string) {
    if (!token) return;

    const confirmed = window.confirm("Are you sure you want to delete this team member?");
    if (!confirmed) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetch<{ message: string }>(`/users/${userId}`, {
        token,
        method: "DELETE"
      });

      if (editingId === userId) {
        setEditingId(null);
      }

      await loadUsers();
    } catch (deleteError) {
      setError((deleteError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (!canManageTeam) {
    return (
      <section className="panel">
        <h3>Team</h3>
        <p className="muted">Only admins can manage internal team users.</p>
      </section>
    );
  }

  return (
    <div className="users-layout">
      <section className="panel users-header-panel">
        <header className="panel-title">
          <div>
            <h3>Team Management</h3>
            <p className="muted">Manage internal Admins, Project Managers and Developers.</p>
          </div>
          <span className="badge">{users.length} members</span>
        </header>
        {error ? <div className="alert error">{error}</div> : null}
      </section>

      <section className="panel users-create-panel">
        <h3>Create Team Member</h3>
        <form className="form-stack" onSubmit={handleCreateUser}>
          <label>
            Name
            <input
              className="input"
              value={createForm.fullName}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  fullName: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            Email
            <input
              className="input"
              type="email"
              value={createForm.email}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  email: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            Role
            <select
              className="input"
              value={createForm.role}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  role: event.target.value as UserRole
                }))
              }
            >
              {internalRoleOptions.map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </select>
          </label>

          <label>
            Temporary Password
            <input
              className="input"
              type="password"
              value={createForm.password}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  password: event.target.value
                }))
              }
              minLength={8}
              required
            />
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={createForm.isActive}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  isActive: event.target.checked
                }))
              }
            />
            Active account
          </label>

          <button className="button primary" type="submit" disabled={loading}>
            Create User
          </button>
        </form>
      </section>

      <section className="panel users-table-panel">
        <h3>Users</h3>
        <div className="table-wrapper">
          <table className="table users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((teamUser) => {
                const isEditing = editingId === teamUser.id;
                return (
                  <tr key={teamUser.id}>
                    <td>
                      {isEditing ? (
                        <input
                          className="input"
                          value={editForm.fullName}
                          onChange={(event) =>
                            setEditForm((prev) => ({
                              ...prev,
                              fullName: event.target.value
                            }))
                          }
                        />
                      ) : (
                        teamUser.fullName
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="input"
                          type="email"
                          value={editForm.email}
                          onChange={(event) =>
                            setEditForm((prev) => ({
                              ...prev,
                              email: event.target.value
                            }))
                          }
                        />
                      ) : (
                        teamUser.email
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          className="input"
                          value={editForm.role}
                          onChange={(event) =>
                            setEditForm((prev) => ({
                              ...prev,
                              role: event.target.value as UserRole
                            }))
                          }
                        >
                          {internalRoleOptions.map((role) => (
                            <option key={role} value={role}>
                              {roleLabel(role)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`role-badge role-${teamUser.role.toLowerCase().replace("_", "-")}`}>
                          {roleLabel(teamUser.role)}
                        </span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <label className="checkbox-row compact">
                          <input
                            type="checkbox"
                            checked={editForm.isActive}
                            onChange={(event) =>
                              setEditForm((prev) => ({
                                ...prev,
                                isActive: event.target.checked
                              }))
                            }
                          />
                          Active
                        </label>
                      ) : (
                        <span className={teamUser.isActive ? "status-pill active" : "status-pill inactive"}>
                          {teamUser.isActive ? "Active" : "Inactive"}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="table-actions">
                        {isEditing ? (
                          <>
                            <input
                              className="input"
                              type="password"
                              placeholder="New password (optional)"
                              value={editForm.password}
                              onChange={(event) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  password: event.target.value
                                }))
                              }
                            />
                            <button
                              className="button primary"
                              onClick={() => handleSaveEdit(teamUser.id)}
                              type="button"
                            >
                              Save
                            </button>
                            <button className="button ghost" onClick={() => setEditingId(null)} type="button">
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button className="button" onClick={() => startEdit(teamUser)} type="button">
                              Edit
                            </button>
                            <button
                              className="button danger"
                              onClick={() => handleDeleteUser(teamUser.id)}
                              type="button"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
