"use client";

import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MONTHLY_RECOMMENDATION } from "@/config/monthlyRecommendation";
import { getMostConsulted, trackDocumentView } from "@/lib/analyticsApi";
import { getCatalog } from "@/lib/catalogApi";
import { getMonthlyRecommendation } from "@/lib/recommendationApi";
import { chunkBooks } from "@/utils/chunkBooks";
import { fuzzyIncludes, normalizeText, searchIncludes } from "@/utils/normalizeText";
import BookCover from "./BookCover";
import AuthPanel from "@/components/auth/AuthPanel";
import { useAuth } from "@/components/auth/AuthProvider";
import ActionConfirmDialog from "@/components/catalog/ActionConfirmDialog";
import DocumentDetailPanel from "./DocumentDetailPanel";
import DocumentInsightsSection from "./DocumentInsightsSection";
import LibraryHeader, { LibraryFilters } from "./LibraryHeader";
import Loading3D from "./Loading3D";
import styles from "./BibliotecaDigital3D.module.css";

function shelfCapacity() {
  if (typeof window === "undefined") return 2;
  if (window.matchMedia("(min-width: 1041px) and (min-height: 551px) and (any-pointer: fine)").matches) return 12;
  if (window.innerWidth >= 800) return 4;
  return window.innerWidth >= 560 ? 3 : 2;
}

function TouchShelves({ shelves, showLabels, onSelect, capacity }) {
  return (
    <div className={styles.touchShelves} style={{ "--capacity": capacity }}>
      {shelves.map((row) => (
        <div key={row[0].id}>
          {showLabels && (
            <div className={styles.plaque}>
              <strong>{row.every(d => d.categoryKey === row[0].categoryKey) ? row[0].categoryLabel : "Acervo mixto"}</strong>
              {row.every(d => d.subcategory === row[0].subcategory) ? row[0].subcategoryLabel : "Todas las subcategorías"}
            </div>
          )}
          <div className={styles.touchRow}>
            {row.map(doc => (
              <button type="button" key={doc.id} onClick={() => onSelect(doc)} title={doc.title}>
                <BookCover item={doc} thumbnail />
                <span className={styles.touchTitle}>{doc.title}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const LibraryCanvas = dynamic(() => import("./LibraryCanvas"), {
  ssr: false,
  loading: () => null
});

function hasResetTokenInLocation() {
  const queryToken = new URLSearchParams(window.location.search).get("reset");
  const hashToken = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("reset");
  return Boolean(hashToken || queryToken);
}

function clearResetTokenFromLocation() {
  const url = new URL(window.location.href);
  url.searchParams.delete("reset");
  url.hash = "";
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
}

const defaultFilters = (category = "planes") => ({ query: "", category, subcategory: "", municipality: "", year: "", order: "recent", recent: false });

function ViewModeIcon({ mode }) {
  if (mode === "librero") return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 20h16M5 20V5h4v15M10 20V3h4v17M15 20V7h4v13" /></svg>;
  if (mode === "portadas") return <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="7" rx="1" /><rect x="14" y="4" width="6" height="7" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></svg>;
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>;
}

function latestYear(value) {
  return Math.max(...String(value).match(/\d{4}/g)?.map(Number) || [0]);
}

function documentSearchText(document) {
  return normalizeText([document.title, document.municipality].filter(Boolean).join(" "));
}

function searchRank(document, query) {
  const normalizedQuery = normalizeText(query);
  const title = normalizeText(document.title);
  if (title === normalizedQuery) return 0;
  if (title.includes(normalizedQuery)) return 1;
  return 2;
}

function documentMatchesFilters(document, filters, ignoredFilters = []) {
  const ignored = new Set(ignoredFilters);
  const query = normalizeText(filters.query);

  return (ignored.has("query") || !query || fuzzyIncludes(documentSearchText(document), query))
    && (ignored.has("municipality") || !filters.municipality || document.municipalityKey === filters.municipality)
    && (ignored.has("category") || !filters.category || document.categoryKey === filters.category)
    && (ignored.has("subcategory") || !filters.subcategory || document.subcategory === filters.subcategory)
    && (ignored.has("year") || !filters.year || document.year === filters.year);
}

export default function BibliotecaDigital3DPage(props) {
  const [catalog, setCatalog] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getCatalog().then(data => active && setCatalog(data)).catch(() => active && setFailed(true));
    return () => { active = false; };
  }, []);
  if (failed) return <p role="alert">No se pudo cargar el catálogo. <button onClick={() => window.location.reload()}>Reintentar</button></p>;
  if (!catalog) return <div className={styles.loadingSceneFrame}><Loading3D /></div>;
  return <Library {...props} catalog={catalog} />;
}

function Library({
  catalog,
  initialCategory = "planes",
  heading,
  headingAccent,
  emptyTitle = "No hay documentos en este estante"
}) {
  const { documents, taxonomy: LIBRARY_TAXONOMY, categories: CATEGORY_LABELS, subcategories: SUBCATEGORY_LABELS } = catalog;
  const CATEGORY_KEYS = Object.keys(LIBRARY_TAXONOMY);
  const initialFilters = useMemo(() => defaultFilters(initialCategory), [initialCategory]);
  const [filters, setFilters] = useState(initialFilters);
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [activeSubcategory, setActiveSubcategory] = useState("");
  const [offset, setOffset] = useState(0);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [capacity, setCapacity] = useState(shelfCapacity);
  const [viewMode, changeViewMode] = useState("librero");
  const [showFavorites, setShowFavorites] = useState(false);
  const [authMode, setAuthMode] = useState(null);
  const [sceneLoading, setSceneLoading] = useState(false);
  const [pendingFilterChange, setPendingFilterChange] = useState(null);
  const [mostConsulted, setMostConsulted] = useState([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [monthlyRecommendation, setMonthlyRecommendation] = useState(MONTHLY_RECOMMENDATION);
  const searchRef = useRef(null);
  const sceneRef = useRef(null);
  const tooltipPortal = useRef(null);
  const modeDropdownRef = useRef(null);
  const trackedViews = useRef(new Set());
  const { user, favorites, isFavorite, toggleFavorite } = useAuth();


  useEffect(() => {
    let active = true;
    getMonthlyRecommendation()
      .then((result) => active && setMonthlyRecommendation(result))
      .catch(() => {
        // Keep the versioned recommendation if the API is unavailable.
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (hasResetTokenInLocation()) setAuthMode("reset");
  }, []);

  useEffect(() => {
    let active = true;
    setAnalyticsLoading(true);
    getMostConsulted()
      .then((result) => active && setMostConsulted(result.documents || []))
      .catch(() => active && setMostConsulted([]))
      .finally(() => active && setAnalyticsLoading(false));
    return () => { active = false; };
  }, [documents]);

  const rankedDocuments = useMemo(
    () => mostConsulted.map((item) => {
      const localDocument = documents.find((document) => document.id === item.id);
      return localDocument ? { ...localDocument, views: item.views } : item;
    }),
    [documents, mostConsulted]
  );

  const clearDocumentUrl = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("doc");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  useEffect(() => {
    const sync = () => setCapacity(shelfCapacity());
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    const closeModeMenu = (event) => {
      if (!modeDropdownRef.current?.contains(event.target)) modeDropdownRef.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", closeModeMenu);
    return () => document.removeEventListener("pointerdown", closeModeMenu);
  }, []);

  useEffect(() => {
    setActiveCategory(filters.category);
    setActiveSubcategory(filters.subcategory);
    setOffset(0);
  }, [filters]);

  const isSearching = Boolean(filters.query.trim());

  const categoryOptions = useMemo(
    () => CATEGORY_KEYS.filter((category) =>
      documents.some((document) =>
        document.categoryKey === category
      )
    ),
    [documents]
  );

  const municipalityOptions = useMemo(() => {
    const values = new Map();
    documents.forEach((document) => {
      const label = String(document.municipality || "").trim();
      const key = document.municipalityKey || normalizeText(label);
      if (!label || !key || key === "no aplica") return;
      if (!values.has(key)) values.set(key, { key, label });
    });
    return [...values.values()].sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
  }, [documents]);

  const subcategoryOptions = useMemo(
    () => (LIBRARY_TAXONOMY[filters.category] || []).filter((subcategory) =>
      documents.some((document) =>
        document.subcategory === subcategory && documentMatchesFilters(document, filters, ["subcategory", "query"])
      )
    ),
    [documents, filters]
  );

  const years = useMemo(
    () => [...new Set(documents
      .filter((document) => documentMatchesFilters(document, filters, ["year", "query"]))
      .map((document) => document.year))]
      .sort((a, b) => latestYear(b) - latestYear(a)),
    [documents, filters]
  );

  const filtered = useMemo(() => {
    const query = normalizeText(filters.query);
    const result = documents.filter((document) => {
      // La búsqueda por título es global: mientras haya texto, no se
      // combinan los selectores de categoría, subcategoría, año o municipio.
      if (query) return searchIncludes(documentSearchText(document), query);
      return documentMatchesFilters(document, filters);
    });
    return [...result].sort((a, b) => {
      if (query) {
        const rankDifference = searchRank(a, query) - searchRank(b, query);
        if (rankDifference) return rankDifference;
      }
      if (filters.order === "title") return a.title.localeCompare(b.title, "es");
      if (filters.order === "oldest") return latestYear(a.year) - latestYear(b.year);
      return latestYear(b.year) - latestYear(a.year);
    });
  }, [documents, filters]);

  useEffect(() => {
    if (filters.query.trim()) return;
    setFilters((current) => {
      const nextCategoryOptions = CATEGORY_KEYS.filter((category) =>
        documents.some((document) =>
          document.categoryKey === category
        )
      );
      const nextCategory = !current.category || nextCategoryOptions.includes(current.category)
        ? current.category
        : nextCategoryOptions[0] || "";
      const categoryFilters = { ...current, category: nextCategory };
      const nextSubcategoryOptions = (LIBRARY_TAXONOMY[nextCategory] || []).filter((subcategory) =>
        documents.some((document) =>
          document.subcategory === subcategory && documentMatchesFilters(document, categoryFilters, ["subcategory"])
        )
      );
      const nextSubcategory = !current.subcategory || nextSubcategoryOptions.includes(current.subcategory)
        ? current.subcategory
        : "";
      const nextYearOptions = documents
        .filter((document) => documentMatchesFilters(document, { ...categoryFilters, subcategory: nextSubcategory }, ["year"]))
        .map((document) => document.year);
      const nextYear = !current.year || nextYearOptions.includes(current.year) ? current.year : "";

      const nextMunicipality = !current.municipality || municipalityOptions.some(({ key }) => key === current.municipality)
        ? current.municipality
        : "";

      if (nextCategory === current.category && nextSubcategory === current.subcategory && nextYear === current.year && nextMunicipality === current.municipality) {
        return current;
      }

      return { ...current, category: nextCategory, subcategory: nextSubcategory, municipality: nextMunicipality, year: nextYear };
    });
  }, [documents, municipalityOptions, filters.query, filters.category, filters.subcategory, filters.municipality, filters.year]);

  useEffect(() => {
    setFilters(initialFilters);
    setActiveCategory(initialCategory);
    setActiveSubcategory("");
    setOffset(0);
  }, [initialFilters, initialCategory, documents]);

  const activeDocuments = useMemo(() => {
    if (showFavorites) {
      const favoriteIds = new Set(favorites.map((favorite) => favorite.id));
      const favoriteSource = isSearching ? filtered : documents;
      return favoriteSource.filter((document) => favoriteIds.has(document.id));
    }
    if (isSearching) return filtered;
    return filtered.filter((document) =>
      (!activeCategory || document.categoryKey === activeCategory)
      && (!activeSubcategory || document.subcategory === activeSubcategory)
    );
  }, [documents, filtered, activeCategory, activeSubcategory, isSearching, showFavorites, favorites]);

  const isShelf = viewMode === "librero";
  const show3D = isShelf && capacity === 12;
  const showCompact = viewMode === "lista";
  const showFavoriteGate = showFavorites && !user;
  const markSceneReady = useCallback(() => setSceneLoading(false), []);

  useEffect(() => {
    setSceneLoading(show3D && !showFavoriteGate);
  }, [show3D, showFavoriteGate]);

  const activeFilterCount = [
    filters.query.trim(),
    filters.category,
    filters.subcategory,
    filters.municipality,
    filters.year,
    filters.order !== initialFilters.order
  ].filter(Boolean).length;
  const activeFilterText = `${activeFilterCount} ${activeFilterCount === 1 ? "filtro activo puede" : "filtros activos pueden"}`;
  const categoryCounts = useMemo(
    () => CATEGORY_KEYS.map((category) => ({
      key: category,
      total: documents.filter((document) => document.categoryKey === category).length
    })),
    [documents]
  );
  const pageSize = isShelf ? 2 * capacity : showCompact ? 50 : 18;
  const pages = useMemo(() => chunkBooks(activeDocuments, pageSize), [activeDocuments, pageSize]);
  const page = Math.min(Math.floor(offset / pageSize), Math.max(0, pages.length - 1));
  const visibleDocuments = pages[page] || [];
  const shelves = useMemo(
    () => isShelf ? chunkBooks(pages[page] || [], capacity) : [],
    [isShelf, pages, page, capacity]
  );
  const shareUrl = selectedDocument && typeof window !== "undefined"
    ? `${window.location.origin}${window.location.pathname}?doc=${encodeURIComponent(selectedDocument.id)}`
    : "";

  useEffect(() => {
    const onKeyDown = (event) => {
      if (document.body.classList.contains("driver-active")) return;
      if (authMode || (selectedDocument && event.key !== "Escape")) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.matches("input, textarea, select, [contenteditable='true']")) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector('input[type="search"]')?.focus();
      }
      if (event.key === "Escape") {
        setSelectedDocument(null);
        clearDocumentUrl();
      }
      if (event.key === "ArrowLeft") setOffset(Math.max(0, page - 1) * pageSize);
      if (event.key === "ArrowRight") setOffset(Math.min(Math.max(0, pages.length - 1), page + 1) * pageSize);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [page, pageSize, pages.length, selectedDocument, authMode]);

  const selectDocument = (document, updateUrl = true) => {
    setSelectedDocument(document);
    if (document && !trackedViews.current.has(document.id)) {
      trackedViews.current.add(document.id);
      trackDocumentView(document)
        .then(() => getMostConsulted())
        .then((result) => setMostConsulted(result.documents || []))
        .catch(() => {});
    }
    if (!updateUrl) return;
    const url = new URL(window.location.href);
    if (!document) {
      url.searchParams.delete("doc");
      window.history.replaceState(null, "", url);
      return;
    }
    url.searchParams.set("doc", document.id);
    window.history.replaceState(null, "", url);
  };

  const autocompleteDocuments = useMemo(
    () => documents.map((document) => ({
      ...document,
      searchText: documentSearchText(document)
    })),
    [documents]
  );

  const showSearchDocument = (document) => {
    const searchFilters = {
      ...filters,
      query: document.title,
      category: document.categoryKey,
      subcategory: "",
      municipality: document.municipalityKey || "",
      year: ""
    };
    const query = normalizeText(document.title);
    const searchResults = documents
      .filter((item) => searchIncludes(documentSearchText(item), query))
      .sort((a, b) => {
        if (searchFilters.order === "title") return a.title.localeCompare(b.title, "es");
        if (searchFilters.order === "oldest") return latestYear(a.year) - latestYear(b.year);
        return latestYear(b.year) - latestYear(a.year);
      });
    const documentIndex = Math.max(0, searchResults.findIndex((item) => item.id === document.id));

    setActiveCategory(document.categoryKey);
    setActiveSubcategory("");
    setFilters(searchFilters);
    setOffset(documentIndex);
    selectDocument(document);
  };

  const closeDocument = () => {
    setSelectedDocument(null);
    clearDocumentUrl();
  };

  const focusScene = () => {
    window.requestAnimationFrame(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      const bounds = scene.getBoundingClientRect();
      const target = window.scrollY + bounds.top + (show3D ? bounds.height / 2 - window.innerHeight / 2 - 190 : -82);
      window.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    });
  };

  useEffect(() => {
    const documentId = new URLSearchParams(window.location.search).get("doc");
    if (!documentId) return;
    const directDocument = documents.find((document) => document.id === documentId);
    if (!directDocument) return;
    const categoryDocuments = documents.filter((document) => document.categoryKey === directDocument.categoryKey);
    setActiveCategory(directDocument.categoryKey);
    setActiveSubcategory("");
    setFilters((current) => ({ ...current, category: directDocument.categoryKey, subcategory: "" }));
    setOffset(Math.max(0, categoryDocuments.findIndex((document) => document.id === documentId)));
    selectDocument(directDocument, false);
  }, [documents]);

  const applyFilterChange = (change, { clearQuery = false } = {}) => {
    const hasMunicipality = Object.prototype.hasOwnProperty.call(change, "municipality");
    const hasCategory = Object.prototype.hasOwnProperty.call(change, "category");
    setShowFavorites(false);

    if (hasMunicipality) {
      const municipality = change.municipality;
      setActiveCategory(municipality ? "" : change.category ?? initialFilters.category);
      setActiveSubcategory("");
      setOffset(0);
      setFilters((current) => ({
        ...current,
        ...change,
        ...(clearQuery ? { query: "" } : {}),
        category: municipality ? "" : (hasCategory ? change.category : (current.category || initialFilters.category)),
        subcategory: ""
      }));
      focusScene();
      return;
    }

    setFilters((current) => ({
      ...current,
      ...change,
      ...(clearQuery ? { query: "" } : {}),
      ...(hasCategory ? { subcategory: change.subcategory ?? "" } : {})
    }));
  };

  const requestFilterChange = (change) => {
    const filterKeys = ["category", "subcategory", "year", "municipality"];
    const changesFilter = Object.keys(change).some((key) => filterKeys.includes(key));
    if (isSearching && changesFilter) {
      setPendingFilterChange(change);
      return false;
    }
    applyFilterChange(change);
    return true;
  };

  const confirmFilterChange = () => {
    if (!pendingFilterChange) return;
    const change = pendingFilterChange;
    setPendingFilterChange(null);
    applyFilterChange(change, { clearQuery: true });
  };

  const chooseCategory = (category) => {
    if (requestFilterChange({ category, subcategory: "", municipality: "" })) focusScene();
  };

  const quickFilter = (value) => {
    if (value === "clear") {
      setShowFavorites(false);
      setFilters(initialFilters);
      setActiveSubcategory("");
      setActiveCategory(initialFilters.category);
      setOffset(0);
      return;
    }
    setShowFavorites(false);
    if (value === "recent") {
      setFilters((current) => ({ ...current, order: "recent", recent: true }));
      return;
    }
    const nextCategory = LIBRARY_TAXONOMY[activeCategory]?.includes(value)
      ? activeCategory
      : CATEGORY_KEYS.find((category) => LIBRARY_TAXONOMY[category].includes(value));
    requestFilterChange({ category: nextCategory || initialFilters.category, subcategory: value, municipality: "" });
  };

  const openFavorites = () => {
    setShowFavorites(true);
    setSelectedDocument(null);
    setOffset(0);
    focusScene();
  };

  const handleFavorite = async (document) => {
    if (!user) {
      setAuthMode("login");
      return;
    }
    try {
      await toggleFavorite(document);
    } catch {
      setAuthMode("login");
    }
  };

  const closeAuthPanel = () => {
    setAuthMode(null);
    clearResetTokenFromLocation();
  };

  return (
    <main className={styles.page} ref={searchRef}>
      <LibraryHeader onOpenAuth={(mode = "login") => setAuthMode(mode)} />

      <section className={styles.libraryShell}>
        <div className={styles.roomTopbar}>
          <div className={styles.roomIntro}>
            <span className={styles.roomEyebrow}>Consulta y conocimiento</span>
            <h1 className={styles.roomHeading}>
              <strong>Biblioteca</strong>
              <em>Digital <span>de Planeación</span></em>
            </h1>
            <div className={styles.roomDetails}>
              <div className={styles.roomFact}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M6 2.8h8.2L19 7.6v13.6H6V2.8Z" />
                  <path d="M14 3v5h5M9 12h7M9 15h7M9 18h5" />
                </svg>
                <p>Es un espacio de consulta y conocimiento que reúne instrumentos de planeación estatal, regional, metropolitana y municipal.</p>
              </div>
              <div className={styles.roomFact}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="m15.5 15.5 5 5" />
                </svg>
                <p>Facilita a la ciudadanía el acceso a información útil, confiable y organizada para comprender las estrategias que orientan el desarrollo del territorio.</p>
              </div>
              <a className={styles.collectionLink} href="#coleccion">Explora la colección <span aria-hidden="true">→</span></a>
            </div>
            {!user && (
              <button type="button" className={styles.registerCta} onClick={() => setAuthMode("register")}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <circle cx="12" cy="8" r="3.2" />
                  <path d="M5.5 20c.8-3.1 3-4.8 6.5-4.8s5.7 1.7 6.5 4.8M19 4v5M16.5 6.5h5" />
                </svg>
                <span>
                  <strong>¡Regístrate y disfruta de múltiples beneficios!</strong>
                  <small>Crea tu biblioteca personalizada, guarda favoritos y descubre contenido relevante.</small>
                </span>
                <span className={styles.registerCtaArrow} aria-hidden="true">→</span>
              </button>
            )}
          </div>
          <div className={styles.roomStats}>
            <div className={styles.documentCounter} aria-label={`${documents.length} documentos`}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M6 2.8h8.2L19 7.6v13.6H6V2.8Z" />
                <path d="M14 3v5h5" />
                <path d="M9 12h7M9 15h7M9 18h5" />
              </svg>
              <div>
                <strong>{documents.length}</strong>
                <small>Instrumentos<br />disponibles</small>
              </div>
            </div>
            <details className={styles.modeDropdown} ref={modeDropdownRef}>
              <summary>
                <ViewModeIcon mode={viewMode} />
                Modo {viewMode === "librero" ? "Librero" : viewMode === "portadas" ? "Portadas" : "Lista"}
                <svg className={styles.dropdownChevron} aria-hidden="true" viewBox="0 0 12 8">
                  <path d="m1 1 5 5 5-5" />
                </svg>
              </summary>
              <div className={styles.modeMenu}>
                <button type="button" onClick={(event) => { changeViewMode("librero"); event.currentTarget.closest("details")?.removeAttribute("open"); }}>
                  <ViewModeIcon mode="librero" />
                  Modo Librero
                </button>
                <button type="button" onClick={(event) => { changeViewMode("portadas"); event.currentTarget.closest("details")?.removeAttribute("open"); }}>
                  <ViewModeIcon mode="portadas" />
                  Modo Portadas
                </button>
                <button type="button" onClick={(event) => { changeViewMode("lista"); event.currentTarget.closest("details")?.removeAttribute("open"); }}>
                  <ViewModeIcon mode="lista" />
                  Modo Lista
                </button>
              </div>
            </details>
          </div>
        </div>

        <LibraryFilters
          catalog={catalog}
          filters={filters}
          setFilters={setFilters}
          categoryOptions={categoryOptions}
          subcategoryOptions={subcategoryOptions}
          years={years}
          municipalityOptions={municipalityOptions}
          onFilterChange={requestFilterChange}
          onQuickFilter={quickFilter}
          autocompleteDocuments={autocompleteDocuments}
          onSearchSelect={showSearchDocument}
          activeFilterCount={activeFilterCount}
          allowAllCategories={!initialCategory || Boolean(filters.municipality)}
        />

        <nav id="coleccion" className={styles.categoryRail} aria-label="Categorías del acervo">
          {categoryOptions.map((category, index) => (
            <button
              key={category}
              className={activeCategory === category ? styles.categoryActive : ""}
              onClick={() => chooseCategory(category)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>{CATEGORY_LABELS[category]}
            </button>
          ))}
          <button
            id="favoritos"
            className={showFavorites ? styles.categoryActive : styles.favoriteRailButton}
            onClick={openFavorites}
            aria-current={showFavorites ? "page" : undefined}
          >
            <span>{String(categoryOptions.length + 1).padStart(2, "0")}</span>Favoritos
          </button>
        </nav>

        {!showFavorites && <div className={styles.subcategoryBar}>
          <span>Subcategoría</span>
          <button
            className={!activeSubcategory ? styles.subcategoryActive : ""}
            onClick={() => requestFilterChange({ subcategory: "" })}
          >
            Todas
          </button>
          {subcategoryOptions.map((subcategory) => (
            <button
              key={subcategory}
              className={activeSubcategory === subcategory ? styles.subcategoryActive : ""}
              onClick={() => {
                requestFilterChange({ subcategory });
              }}
            >
              {SUBCATEGORY_LABELS[subcategory]}
            </button>
          ))}
        </div>}

        <div
          ref={sceneRef}
          data-shelves={show3D && !showFavoriteGate && !sceneLoading ? shelves.length : undefined}
          className={`${styles.sceneFrame} ${!show3D ? styles.listSceneFrame : ""} ${showFavoriteGate ? styles.favoriteSceneFrame : ""} ${sceneLoading ? styles.loadingSceneFrame : ""}`}
        >
          {sceneLoading && <Loading3D />}
          {show3D && !showFavoriteGate && (
            <LibraryCanvas
              shelves={shelves}
              page={page}
              collection={pages}
              showShelfLabels={!showFavorites}
              selectedDocument={selectedDocument}
              onSelect={selectDocument}
              tooltipPortal={tooltipPortal}
              onReady={markSceneReady}
            />
          )}
          <div ref={tooltipPortal} className={styles.tooltipPortal} />

          {showFavoriteGate && (
            <div className={styles.favoriteGate}>
              <span className={styles.favoriteGateIcon} aria-hidden="true">♥</span>
              <h2>Tu apartado de favoritos</h2>
              <p>Para ser parte de esta estrategia regístrate o inicia sesión para tener tu apartado de documentos de planeación favoritos.</p>
              <div className={styles.favoriteGateActions}>
                <button type="button" onClick={() => setAuthMode("register")}>Registrarme</button>
                <button type="button" className={styles.favoriteGateSecondary} onClick={() => setAuthMode("login")}>Iniciar sesión</button>
              </div>
            </div>
          )}

          {showCompact && !showFavoriteGate && (
            <div className={styles.compactTable} aria-label="Documentos en modo compacto">
              <table>
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Categoría</th>
                    <th>Subcategoría</th>
                    <th>Año</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleDocuments.map((document) => (
                    <tr key={document.id}>
                      <td data-label="Título">{document.title}</td>
                      <td data-label="Categoría">{CATEGORY_LABELS[document.categoryKey]}</td>
                      <td data-label="Subcategoría">{SUBCATEGORY_LABELS[document.subcategory]}</td>
                      <td data-label="Año">{document.year}</td>
                      <td data-label="Acciones">
                        <button type="button" onClick={() => selectDocument(document)}>Ver</button>
                        <a href={document.url} target="_blank" rel="noreferrer">Abrir</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {isShelf && !show3D && !showFavoriteGate && shelves.length > 0 && (
            <TouchShelves shelves={shelves} capacity={capacity} showLabels={!showFavorites} onSelect={selectDocument} />
          )}

          {viewMode === "portadas" && !showFavoriteGate && (
            <div className={styles.lightBooks} aria-label="Libros visibles">
              {visibleDocuments.map((document) => (
                <button key={document.id} aria-label={document.title} title={document.title} onClick={() => selectDocument(document)}>
                  <BookCover item={document} thumbnail />
                </button>
              ))}
            </div>
          )}

          {!visibleDocuments.length && !showFavoriteGate && (
            <div className={styles.emptyState}>
              <span>⌕</span>
              <h2>{showFavorites ? "Aún no tienes documentos favoritos" : emptyTitle}</h2>
              <p>{showFavorites ? "Abre un documento y pulsa Guardar en favoritos para verlo aquí." : activeFilterCount ? `${activeFilterText} estar limitando la vista.` : "Prueba otra categoría con documentos disponibles."}</p>
              {!showFavorites && activeFilterCount > 0 && <button type="button" onClick={() => quickFilter("clear")}>Limpiar filtros</button>}
              <div className={styles.emptyCategories}>
                {categoryCounts.filter((category) => category.total > 0).map((category) => (
                  <button key={category.key} type="button" onClick={() => chooseCategory(category.key)}>
                    {CATEGORY_LABELS[category.key]} <b>{category.total}</b>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!showFavoriteGate && <div className={`${styles.pagination} ${!show3D ? styles.listPagination : ""}`}>
            <button disabled={page === 0} onClick={() => setOffset(Math.max(0, page - 1) * pageSize)} aria-label="Página anterior">
              <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.paginationIcon}>
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <span aria-live="polite" aria-atomic="true">Página {page + 1} de {Math.max(pages.length, 1)}</span>
            <button disabled={page >= pages.length - 1} onClick={() => setOffset((page + 1) * pageSize)} aria-label="Página siguiente">
              <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.paginationIcon}>
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>}
        </div>

        {show3D && <div className={styles.accessibleList}>
          <h2>Documentos visibles</h2>
          {visibleDocuments.map((document) => (
            <button key={document.id} onClick={() => selectDocument(document)}>
              {document.title}, {SUBCATEGORY_LABELS[document.subcategory]}, {document.year}
            </button>
          ))}
        </div>}
      </section>

      <AnimatePresence>
        {selectedDocument && (
          <>
            <motion.div className={styles.backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDocument} />
            <DocumentDetailPanel
              document={selectedDocument}
              onClose={closeDocument}
              shareUrl={shareUrl}
              isFavorite={isFavorite(selectedDocument.id)}
              onToggleFavorite={() => handleFavorite(selectedDocument)}
              onOpenAuth={() => setAuthMode("login")}
            />
          </>
        )}
      </AnimatePresence>

      {authMode && (
        <AuthPanel mode={authMode} onModeChange={setAuthMode} onClose={closeAuthPanel} />
      )}

      <ActionConfirmDialog
        open={Boolean(pendingFilterChange)}
        title="Limpia la búsqueda para cambiar filtros"
        description="La búsqueda por título es global. Para aplicar categoría, subcategoría, año o municipio, primero limpia el texto del buscador."
        confirmLabel="Limpiar y continuar"
        cancelLabel="Cancelar"
        variant="gold"
        onCancel={() => setPendingFilterChange(null)}
        onConfirm={confirmFilterChange}
      />

      <DocumentInsightsSection
        documents={documents}
        mostConsulted={rankedDocuments}
        loading={analyticsLoading}
        recommendation={monthlyRecommendation}
        onSelectDocument={selectDocument}
      />

    </main>
  );
}
