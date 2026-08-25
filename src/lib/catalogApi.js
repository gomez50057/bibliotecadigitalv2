import { authRequest } from "./authApi";

export const getCatalogChanges = () => authRequest("/catalog");

export const createCatalogDocument = (document) => authRequest("/catalog", {
  method: "POST",
  body: JSON.stringify(document)
});

export const updateCatalogDocument = (id, document) => authRequest(`/catalog/${encodeURIComponent(id)}`, {
  method: "PATCH",
  body: JSON.stringify(document)
});

export const deleteCatalogDocument = (id) => authRequest(`/catalog/${encodeURIComponent(id)}`, {
  method: "DELETE"
});
