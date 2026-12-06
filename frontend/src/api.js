let token = sessionStorage.getItem("madrassa-token");
export function setToken(value) {
  token = value;
  if (value) sessionStorage.setItem("madrassa-token", value);
  else sessionStorage.removeItem("madrassa-token");
}
export const hasToken = () => Boolean(token);
export async function api(path, method = "GET", body) {
  const response = await fetch("/api" + path, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) {
      setToken(null);
      window.dispatchEvent(new Event("session-expired"));
    }
    throw new Error(
      data.message || "Le service est indisponible. Veuillez réessayer.",
    );
  }
  return data;
}
