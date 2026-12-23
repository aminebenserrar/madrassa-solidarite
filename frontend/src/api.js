let token = sessionStorage.getItem("madrassa-token");
export function setToken(value) {
  token = value;
  if (value) sessionStorage.setItem("madrassa-token", value);
  else sessionStorage.removeItem("madrassa-token");
}
export const hasToken = () => Boolean(token);
export async function api(path, method = "GET", body) {
  const requestToken = token;
  let response, data;
  for (let attempt = 0; attempt < 3; attempt++) {
    response = await fetch("/api" + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(requestToken ? { Authorization: `Bearer ${requestToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }).catch(() => {
      throw new Error("Impossible de joindre le service. Veuillez réessayer.");
    });
    data = await response.json().catch(() => ({}));
    if (
      response.status !== 409 ||
      !/autre opération|concurrence/i.test(data.message || "")
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
  }
  if (requestToken !== token)
    throw new Error("La session a changé. Veuillez recommencer.");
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
