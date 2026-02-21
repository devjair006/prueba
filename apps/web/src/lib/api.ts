const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

type FetchOptions = RequestInit & {
  token?: string | null;
};

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined)
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  const contentType = response.headers.get("content-type");
  const hasJson = contentType?.includes("application/json");
  const payload = hasJson ? await response.json() : null;

  if (!response.ok) {
    const message = payload?.message ?? `Error ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export async function uploadFile(file: File, token: string) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/uploads/local`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.message ?? "Upload failed");
  }

  return payload as {
    url: string;
    fileName: string;
  };
}

export function getPublicApiUrl(path: string) {
  return `${API_URL}${path}`;
}
