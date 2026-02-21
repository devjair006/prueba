import { FormEvent, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Client } from "../types";

type ClientUser = {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
};

export function ClientsPage() {
  const { token, user } = useAuth();

  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [clientUsers, setClientUsers] = useState<ClientUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [clientForm, setClientForm] = useState({
    name: "",
    description: "",
    createContact: true,
    contactFullName: "",
    contactEmail: "",
    contactPassword: ""
  });

  const [clientUserForm, setClientUserForm] = useState({
    fullName: "",
    email: "",
    password: ""
  });

  const canManage = useMemo(
    () => user?.role === "ADMIN" || user?.role === "PROJECT_MANAGER",
    [user?.role]
  );

  async function loadClients() {
    if (!token || !canManage) return;

    setLoading(true);
    setError(null);

    try {
      const list = await apiFetch<Client[]>("/clients", { token });
      setClients(list);

      if (!selectedClientId && list.length) {
        setSelectedClientId(list[0].id);
      }
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function loadClientUsers(clientId: string) {
    if (!token) return;

    try {
      const users = await apiFetch<ClientUser[]>(`/clients/${clientId}/users`, { token });
      setClientUsers(users);
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    loadClients();
  }, [token, canManage]);

  useEffect(() => {
    if (!selectedClientId) {
      setClientUsers([]);
      return;
    }

    loadClientUsers(selectedClientId);
  }, [selectedClientId, token]);

  async function handleCreateClient(event: FormEvent) {
    event.preventDefault();
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetch<Client>("/clients", {
        token,
        method: "POST",
        body: JSON.stringify({
          name: clientForm.name,
          description: clientForm.description || undefined,
          contact: clientForm.createContact
            ? {
                fullName: clientForm.contactFullName,
                email: clientForm.contactEmail,
                password: clientForm.contactPassword
              }
            : undefined
        })
      });

      setClientForm({
        name: "",
        description: "",
        createContact: true,
        contactFullName: "",
        contactEmail: "",
        contactPassword: ""
      });

      await loadClients();
    } catch (createError) {
      setError((createError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateClientUser(event: FormEvent) {
    event.preventDefault();
    if (!token || !selectedClientId) return;

    setLoading(true);
    setError(null);

    try {
      await apiFetch(`/clients/${selectedClientId}/users`, {
        token,
        method: "POST",
        body: JSON.stringify(clientUserForm)
      });

      setClientUserForm({ fullName: "", email: "", password: "" });
      await loadClientUsers(selectedClientId);
      await loadClients();
    } catch (createError) {
      setError((createError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleClientUserStatus(clientId: string, userId: string, nextStatus: boolean) {
    if (!token) return;

    try {
      await apiFetch(`/clients/${clientId}/users/${userId}`, {
        token,
        method: "PATCH",
        body: JSON.stringify({ isActive: nextStatus })
      });

      await loadClientUsers(clientId);
      await loadClients();
    } catch (toggleError) {
      setError((toggleError as Error).message);
    }
  }

  if (!canManage) {
    return (
      <section className="panel">
        <h3>Clients</h3>
        <p className="muted">Esta sección requiere rol Admin o Project Manager.</p>
      </section>
    );
  }

  const selectedClient = clients.find((client) => client.id === selectedClientId) ?? null;

  return (
    <div className="clients-layout">
      <section className="panel">
        <header className="panel-title">
          <div>
            <h3>Client Accounts</h3>
            <p className="muted">Crea y administra clientes con acceso aislado al portal.</p>
          </div>
          <span className="badge">{clients.length} total</span>
        </header>

        {error ? <div className="alert error">{error}</div> : null}

        <div className="client-grid">
          {clients.map((client) => (
            <button
              key={client.id}
              className={selectedClientId === client.id ? "client-card active" : "client-card"}
              onClick={() => setSelectedClientId(client.id)}
              type="button"
            >
              <div>
                <h4>{client.name}</h4>
                <p>{client.description || "Sin descripción"}</p>
              </div>

              <div className="client-stats">
                <span>{client._count?.projects ?? 0} proyectos</span>
                <span>{client._count?.users ?? 0} usuarios</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h3>Create New Client</h3>

        <form className="form-stack" onSubmit={handleCreateClient}>
          <label>
            Client name
            <input
              className="input"
              value={clientForm.name}
              onChange={(event) => setClientForm((prev) => ({ ...prev, name: event.target.value }))}
              required
            />
          </label>

          <label>
            Description
            <textarea
              className="textarea"
              value={clientForm.description}
              onChange={(event) => setClientForm((prev) => ({ ...prev, description: event.target.value }))}
            />
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={clientForm.createContact}
              onChange={(event) =>
                setClientForm((prev) => ({
                  ...prev,
                  createContact: event.target.checked
                }))
              }
            />
            Create initial contact user
          </label>

          {clientForm.createContact ? (
            <>
              <label>
                Contact full name
                <input
                  className="input"
                  value={clientForm.contactFullName}
                  onChange={(event) =>
                    setClientForm((prev) => ({ ...prev, contactFullName: event.target.value }))
                  }
                  required
                />
              </label>

              <label>
                Contact email
                <input
                  className="input"
                  type="email"
                  value={clientForm.contactEmail}
                  onChange={(event) =>
                    setClientForm((prev) => ({ ...prev, contactEmail: event.target.value }))
                  }
                  required
                />
              </label>

              <label>
                Temporary password
                <input
                  className="input"
                  type="password"
                  value={clientForm.contactPassword}
                  onChange={(event) =>
                    setClientForm((prev) => ({ ...prev, contactPassword: event.target.value }))
                  }
                  minLength={8}
                  required
                />
              </label>
            </>
          ) : null}

          <button className="button primary" disabled={loading} type="submit">
            {loading ? "Creating..." : "Create client"}
          </button>
        </form>
      </section>

      <section className="panel">
        <h3>Client Access Users</h3>
        {selectedClient ? (
          <p className="muted">
            Cliente seleccionado: <strong>{selectedClient.name}</strong>
          </p>
        ) : (
          <p className="muted">Selecciona un cliente para administrar accesos.</p>
        )}

        {selectedClient ? (
          <>
            <form className="form-stack" onSubmit={handleCreateClientUser}>
              <label>
                Full name
                <input
                  className="input"
                  value={clientUserForm.fullName}
                  onChange={(event) =>
                    setClientUserForm((prev) => ({ ...prev, fullName: event.target.value }))
                  }
                  required
                />
              </label>

              <label>
                Email
                <input
                  className="input"
                  type="email"
                  value={clientUserForm.email}
                  onChange={(event) =>
                    setClientUserForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                  required
                />
              </label>

              <label>
                Password
                <input
                  className="input"
                  type="password"
                  value={clientUserForm.password}
                  onChange={(event) =>
                    setClientUserForm((prev) => ({ ...prev, password: event.target.value }))
                  }
                  minLength={8}
                  required
                />
              </label>

              <button className="button" disabled={loading} type="submit">
                Add access user
              </button>
            </form>

            <div className="client-users-list">
              {clientUsers.map((clientUser) => (
                <article className="client-user-item" key={clientUser.id}>
                  <div>
                    <h5>{clientUser.fullName}</h5>
                    <p>{clientUser.email}</p>
                    <small>{new Date(clientUser.createdAt).toLocaleString()}</small>
                  </div>

                  <button
                    className={clientUser.isActive ? "button ghost" : "button primary"}
                    onClick={() =>
                      toggleClientUserStatus(selectedClient.id, clientUser.id, !clientUser.isActive)
                    }
                  >
                    {clientUser.isActive ? "Disable" : "Enable"}
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
