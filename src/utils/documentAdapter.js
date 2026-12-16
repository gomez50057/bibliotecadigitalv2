import { API_URL } from "@/lib/authApi";

function mediaUrl(path) {
  return path?.startsWith("/api/media/") ? API_URL + path.slice(4) : path;
}
import { normalizeText } from "./normalizeText";

const COLORS = {
  planes: ["#14395f", "#1d4f7a", "#0b2447"],
  programas: ["#7d1735", "#9a2445", "#4a1024"],
  guias: ["#b08032", "#c6944a", "#8f6724"],
  atlas: ["#2f5c52", "#3c7264", "#24483f"],
  informes: ["#68152b", "#8a0f2e", "#4a1024"],
  reglamentos: ["#374151", "#4b5563", "#1f2937"]
};

function extractMunicipality(item) {
  const explicitValue = item.municipio ?? item.municipality ?? item.municipalityName;
  if (explicitValue !== undefined && explicitValue !== null && String(explicitValue).trim()) {
    return String(explicitValue).trim();
  }

  // Los documentos municipales nuevos pueden llegar solo con su URL.
  // Recuperamos la carpeta del municipio como respaldo para que el filtro
  // siga funcionando en cambios publicados desde el panel editorial.
  const source = String(item.pdfSrc ?? item.pdf_src ?? item.url ?? "");
  const match = source.match(/INSTRUMENTOS(?:%20|\s)+POR(?:%20|\s)+MUNICIPIOS(?:%20|\s)+([^/?#]+)/i);
  if (!match) return "";

  try {
    return decodeURIComponent(match[1].replace(/\+/g, " ")).trim();
  } catch {
    return match[1].trim();
  }
}

export function adaptDocument(item, index, catalog) {
  const categoryKey = normalizeText(item.types?.[0]).replace(/\s+/g, "");
  const subcategory = normalizeText(item.subcategory || "inexistente");
  const municipality = extractMunicipality(item);
  const palette = COLORS[categoryKey] || COLORS.planes;
  return {
    id: item.id || item.document_id || `${categoryKey}-${item.booksIndex || index + 1}`,
    title: item.name,
    hidden: Boolean(item.hidden),
    draft: Boolean(item.draft),
    verification: item.verification,
    checkedAt: item.checkedAt,
    updatedAt: item.updatedAt,
    category: categoryKey,
    categoryKey,
    subcategory,
    municipality,
    municipalityKey: normalizeText(municipality),
    year: String(item.año || "Sin año"),
    description: item.descriptionBook || "Documento de planeación.",
    type: "PDF",
    url: mediaUrl(item.pdfSrc),
    pdfSrc: item.pdfSrc,
    coverSrc: item.coverSrc || "",
    coverUrl: mediaUrl(item.coverSrc),
    categoryLabel: catalog.categories[categoryKey],
    subcategoryLabel: catalog.subcategories[subcategory],
    booksIndex: String(item.booksIndex || index + 1),
    tags: [categoryKey, subcategory, item.año].filter(Boolean),
    colorVariant: palette[index % palette.length]
  };
}
