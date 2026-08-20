const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export async function trackDocumentView(document) {
  const response = await fetch(`${API_URL}/analytics/document-view`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: document.id,
      title: document.title,
      categoryKey: document.categoryKey,
      subcategory: document.subcategory,
      year: document.year,
      url: document.url
    }),
    keepalive: true
  });
  if (!response.ok) throw new Error("No fue posible registrar la consulta.");
}

export async function getMostConsulted(limit = 6) {
  const response = await fetch(`${API_URL}/analytics/most-consulted?limit=${limit}`, { cache: "no-store" });
  if (!response.ok) throw new Error("No fue posible cargar las consultas.");
  return response.json();
}
