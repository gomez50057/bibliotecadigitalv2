import { adaptDocument } from "./documentAdapter";

export function catalogCardFromDocument(document) {
  return {
    id: document.id,
    name: document.title,
    types: [document.categoryKey],
    subcategory: document.subcategory,
    año: document.year,
    descriptionBook: document.description,
    pdfSrc: document.url,
    booksIndex: document.booksIndex
  };
}

export function mergeCatalogDocuments(baseDocuments, changes = [], deletedIds = []) {
  const byId = new Map(baseDocuments.map((document) => [document.id, document]));
  const deleted = new Set(deletedIds);

  changes.forEach((change, index) => {
    const adapted = adaptDocument(change, baseDocuments.length + index);
    if (!adapted.pending) byId.set(adapted.id, adapted);
  });

  deleted.forEach((id) => byId.delete(id));
  return [...byId.values()];
}
