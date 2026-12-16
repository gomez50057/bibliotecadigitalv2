import { authRequest } from "./authApi";

import { adaptDocument } from "@/utils/documentAdapter";

export const setDocumentHidden = (id, hidden) => authRequest(`/catalog/${encodeURIComponent(id)}`, {
  method: "PATCH",
  body: JSON.stringify({ hidden })
});

export async function getCatalog(editor = false) {
  const result = await authRequest(editor ? "/catalog?scope=editor" : "/catalog", { cache: "no-store" });
  const documents = result.documents.map((item, index) => adaptDocument(item, index, result));
  return { ...result, documents };
}

function encode(data) {
  if (!data.pdf && !data.cover) return JSON.stringify(data);
  const body = new FormData();
  for (const [key, value] of Object.entries(data)) {
    if (value != null) body.append(key, value);
  }
  return body;
}

export const createCatalogDocument = (document) => authRequest("/catalog", {
  method: "POST",
  body: encode(document)
});

export const updateCatalogDocument = (id, document) => authRequest(`/catalog/${encodeURIComponent(id)}`, {
  method: "POST",
  body: encode(document)
});

export const deleteCatalogDocument = (id) => authRequest(`/catalog/${encodeURIComponent(id)}`, {
  method: "DELETE"
});
