export function catalogCardFromDocument(document) {
  return {
    id: document.id,
    name: document.title,
    hidden: document.hidden,
    draft: Boolean(document.draft),
    types: [document.categoryKey],
    subcategory: document.subcategory,
    año: document.year,
    descriptionBook: document.description,
    pdfSrc: document.pdfSrc,
    coverSrc: document.coverSrc,
    municipio: document.municipality,
    booksIndex: document.booksIndex
  };
}
