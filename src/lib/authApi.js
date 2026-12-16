export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";
let csrfRequest;

function cookie(name) {
  return document.cookie.split("; ").find((item) => item.startsWith(`${name}=`))?.split("=")[1] || "";
}

async function csrfToken() {
  const current = cookie("csrftoken");
  if (current) return current;
  csrfRequest ||= fetch(`${API_URL}/auth/csrf`, { credentials: "include" }).then(() => cookie("csrftoken"));
  try {
    return await csrfRequest;
  } finally {
    csrfRequest = null;
  }
}

export async function authRequest(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (options.body instanceof FormData) delete headers["Content-Type"];
  if (method !== "GET" && method !== "HEAD" && typeof document !== "undefined") headers["X-CSRFToken"] = await csrfToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || "No fue posible completar la operación.");
    Object.assign(error, payload);
    throw error;
  }
  return payload;
}
