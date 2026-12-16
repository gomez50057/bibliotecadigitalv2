import assert from "node:assert/strict";

const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100/api";
const response = await fetch(base + "/catalog");
assert.equal(response.status, 200);
const { documents, taxonomy, municipalities } = await response.json();
assert.equal(new Set(documents.map(d => d.id)).size, documents.length);
assert.equal(new Set(documents.map(d => d.booksIndex)).size, documents.length);
for (const item of documents) {
  assert.ok(item.name && item.pdfSrc && item.booksIndex, item.id);
  assert.ok(taxonomy[item.types[0]]?.includes(item.subcategory), item.id);
  assert.ok(item.municipio === "No Aplica" || municipalities.includes(item.municipio), item.id);
}
console.log("Catálogo validado con", documents.length, "documentos.");
