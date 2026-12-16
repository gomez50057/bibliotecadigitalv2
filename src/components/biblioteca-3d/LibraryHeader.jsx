"use client";

import Link from "next/link";
import LibraryTutorial from "./LibraryTutorial";
import { usePathname } from "next/navigation";
import BibliotecaDigitalLogo from "@/components/brand/BibliotecaDigitalLogo";
import { isActivePath, MAIN_NAV_LINKS } from "@/config/navigation";
import { normalizeText, searchIncludes } from "@/utils/normalizeText";
import { useAuth } from "@/components/auth/AuthProvider";
import styles from "./BibliotecaDigital3D.module.css";

export default function LibraryHeader({ onOpenAuth }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <header className={styles.header}>
      <div className={styles.brandBlock}>
        <BibliotecaDigitalLogo className={styles.desktopLogo} />
        <BibliotecaDigitalLogo compact className={styles.mobileLogo} />
        <nav className={styles.headerNav} aria-label="Navegación principal">
          {MAIN_NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              className={isActivePath(pathname, link.match) ? styles.navActive : ""}
              href={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className={styles.headerAccount}>
          <LibraryTutorial />
          {user ? (
            <>
              <span className={styles.accountUser} title={user.email}>Hola, {user.name.split(" ")[0]}</span>
              {(user.isCatalogEditor || user.isRecommendationEditor) && <Link className={styles.accountButton} href="/panel/catalogo">Panel de control</Link>}
              <button type="button" className={styles.accountButton} onClick={logout}>Cerrar sesión</button>
            </>
          ) : (
            <>
              <button type="button" className={styles.accountButton} onClick={() => onOpenAuth("login")}>Iniciar sesión</button>
              <button type="button" className={`${styles.accountButton} ${styles.registerButton}`} onClick={() => onOpenAuth("register")}>
                Regístrate en la Biblioteca Digital
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function LibraryFilters({
  catalog: { categories: CATEGORY_LABELS, subcategories: SUBCATEGORY_LABELS },
  filters,
  setFilters,
  categoryOptions,
  subcategoryOptions,
  years,
  municipalityOptions,
  onFilterChange,
  onQuickFilter,
  autocompleteDocuments,
  onSearchSelect,
  activeFilterCount,
  allowAllCategories = false
}) {
  const query = normalizeText(filters.query);
  const filterLabel = `${activeFilterCount} ${activeFilterCount === 1 ? "filtro activo" : "filtros activos"}`;
  const suggestions = query
    ? autocompleteDocuments
      .filter((document) => searchIncludes(document.searchText, query) && normalizeText(document.title) !== query)
    : [];
  const update = (key) => (event) => {
    const value = event.target.value;
    if (["category", "subcategory", "year"].includes(key)) {
      onFilterChange({
        [key]: value,
        ...(key === "category" ? { subcategory: "" } : {})
      });
      return;
    }
    setFilters((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className={styles.filterPanel}>
      <div className={styles.searchArea}>
        <label className={styles.searchBox}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.searchIcon}>
            <path d="m21 21-4.3-4.3m1.3-5.2a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" />
          </svg>
          <input
            type="search"
            value={filters.query}
            onChange={update("query")}
            placeholder="Buscar documentos..."
            aria-label="Buscar documentos"
          />
          <kbd>Ctrl K</kbd>
        </label>
        {suggestions.length > 0 && (
          <div className={styles.autocompleteList} role="listbox" aria-label="Sugerencias de documentos">
            {suggestions.map((document) => (
              <button
                key={document.id}
                type="button"
                role="option"
                onMouseDown={() => onSearchSelect(document)}
              >
                <strong>{document.title}</strong>
                <span>{CATEGORY_LABELS[document.categoryKey]} - {SUBCATEGORY_LABELS[document.subcategory]} - {document.year}</span>
              </button>
            ))}
          </div>
        )}

        <div className={styles.selectRow}>
          <select
            value={filters.municipality}
            onChange={(event) => onFilterChange({ municipality: event.target.value })}
            aria-label="Filtrar por municipio"
          >
            <option value="">Todos los municipios</option>
            {municipalityOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
          <select value={filters.category} onChange={update("category")} aria-label="Filtrar por categoría">
            {(allowAllCategories || filters.municipality) && <option value="">Todas las categorías</option>}
            {categoryOptions.map((key) => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}
          </select>
          <select disabled={!filters.category} value={filters.subcategory} onChange={update("subcategory")} aria-label="Filtrar por subcategoría">
            <option value="">Todas las subcategorías</option>
            {subcategoryOptions.map((key) => <option key={key} value={key}>{SUBCATEGORY_LABELS[key]}</option>)}
          </select>
          <select value={filters.year} onChange={update("year")} aria-label="Filtrar por año">
            <option value="">Todos los años</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          <select value={filters.order} onChange={update("order")} aria-label="Ordenar resultados">
            <option value="recent">Mas recientes</option>
            <option value="oldest">Mas antiguos</option>
            <option value="title">Titulo A-Z</option>
          </select>
        </div>

        <div className={styles.chips} aria-label="Filtros rápidos">
          <span className={styles.filterCount}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M4 5h16M7 12h10M10 19h4" />
            </svg>
            {filterLabel}
          </span>
          <button className={filters.order === "recent" ? styles.chipActive : ""} onClick={() => onQuickFilter("recent")}>Más recientes</button>
          {["nacional", "estatal", "municipales"].filter(key => SUBCATEGORY_LABELS[key]).map((key) => (
            <button
              key={key}
              className={filters.subcategory === key ? styles.chipActive : ""}
              onClick={() => onQuickFilter(key)}
            >
              {SUBCATEGORY_LABELS[key]}
            </button>
          ))}
          <button disabled={!activeFilterCount} onClick={() => onQuickFilter("clear")}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3" />
            </svg>
            Limpiar filtros
          </button>
        </div>
      </div>
    </div>
  );
}
