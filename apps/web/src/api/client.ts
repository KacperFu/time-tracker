const BASE = `${import.meta.env.VITE_API_URL ?? "http://localhost:3001"}/api`;

function token(): string | null {
  return localStorage.getItem("token");
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  params?: Record<string, string | undefined>,
): Promise<T> {
  let url = `${BASE}${path}`;
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`)
      .join("&");
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const tok = token();
  if (tok) headers["Authorization"] = `Bearer ${tok}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json();
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
  return data as T;
}

export const api = {
  get:    <T>(path: string, params?: Record<string, string | undefined>) => request<T>("GET", path, undefined, params),
  post:   <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch:  <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),

  /** Download a file via fetch (keeps auth header, triggers browser save) */
  async download(path: string, filename: string, params?: Record<string, string | undefined>) {
    let url = `${BASE}${path}`;
    if (params) {
      const qs = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join("&");
      if (qs) url += `?${qs}`;
    }
    const headers: Record<string, string> = {};
    const tok = token();
    if (tok) headers["Authorization"] = `Bearer ${tok}`;

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Export failed: HTTP ${res.status}`);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(objUrl), 100);
  },
};
