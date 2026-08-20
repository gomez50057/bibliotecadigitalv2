"use client";

import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from "@/config/taxonomy";
import styles from "./DocumentInsightsSection.module.css";

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path d="M13.4 2.8c.7 3.3-.6 5.2-2.2 6.8-.8-1.5-1.8-2.2-3.1-2.8.2 2.4-1.9 3.9-1.9 7.1A5.8 5.8 0 0 0 12 19.7a5.8 5.8 0 0 0 5.8-5.8c0-3.6-2.6-6.6-4.4-8.3Z" />
      <path d="M12 19.7c-1.8-1.1-2.6-2.4-2.6-3.8 0-1.4.8-2.4 1.7-3.7.8 1 1.8 1.8 2.7 2.4.6.5.9 1.1.9 1.8 0 1.4-1 2.6-2.7 3.3Z" />
    </svg>
  );
}

function BulbIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path d="M8.2 14.4a6.1 6.1 0 1 1 7.6 0c-.8.6-1.2 1.4-1.2 2.3H9.4c0-.9-.4-1.7-1.2-2.3Z" />
      <path d="M9.6 19.2h4.8M10.5 21h3" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.arrowIcon}>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}

function PopularityDecoration() {
  return (
    <svg className={styles.popularityDecoration} viewBox="0 0 260 170" aria-hidden="true">
      <path d="M18 137c43-2 72-19 97-43 21-20 35-39 55-69" />
      <path d="m154 31 17-7-3 18" />
      <rect x="42" y="119" width="26" height="28" rx="8" />
      <rect x="81" y="99" width="26" height="48" rx="8" />
      <rect x="120" y="75" width="26" height="72" rx="8" />
      <rect x="159" y="52" width="26" height="95" rx="8" />
    </svg>
  );
}

function DocumentCard({ document, rank, views, onSelect, showArrow = false }) {
  const category = CATEGORY_LABELS[document.categoryKey] || "Documento";
  const subcategory = SUBCATEGORY_LABELS[document.subcategory] || "Todas las subcategorías";

  return (
    <button
      type="button"
      className={styles.documentCard}
      onClick={() => onSelect(document)}
      aria-label={`Abrir ${document.title}`}
    >
      <span className={styles.rank}>{rank}</span>
      <span className={styles.documentInfo}>
        <strong>{document.title}</strong>
        <small>{category} · {subcategory} · {document.year}</small>
      </span>
      {views !== undefined && <span className={styles.views}>{views} {views === 1 ? "consulta" : "consultas"}</span>}
      {showArrow && <span className={styles.documentArrow}><ArrowIcon /></span>}
    </button>
  );
}

export default function DocumentInsightsSection({ documents, mostConsulted, recommendation, loading, onSelectDocument }) {
  const featuredMostConsulted = mostConsulted.slice(0, 1);
  const recommendationDocuments = recommendation.documentIds
    .map((id) => documents.find((document) => document.id === id))
    .filter(Boolean);

  return (
    <section className={styles.section} aria-labelledby="document-insights-title">
      <div className={styles.inner}>
        <header className={styles.heading}>
          <h2 id="document-insights-title">Encuentra los documentos que más te pueden servir</h2>
          <p>Explora las consultas registradas en la Biblioteca y una selección recomendada para este mes.</p>
          <span className={styles.headingUnderline} aria-hidden="true" />
        </header>

        <div className={styles.grid}>
          <article className={`${styles.panel} ${styles.popularPanel}`}>
            <div className={styles.panelHeading}>
              <span className={styles.panelIcon}><StarIcon /></span>
              <div className={styles.panelTitle}>
                <span className={styles.panelKicker}><b>01</b> Popularidad</span>
                <h3>Más consultados</h3>
              </div>
              <span className={styles.searchBadge}><FlameIcon /> Lo más buscado</span>
            </div>
            {loading ? (
              <p className={styles.status}>Cargando consultas…</p>
            ) : featuredMostConsulted.length ? (
              <div className={styles.documents}>
                {featuredMostConsulted.map((document, index) => (
                  <DocumentCard key={document.id} document={document} rank={index + 1} views={document.views} onSelect={onSelectDocument} />
                ))}
              </div>
            ) : (
              <p className={styles.status}>Aún no hay consultas registradas.</p>
            )}
            <PopularityDecoration />
          </article>

          <article className={`${styles.panel} ${styles.recommendationPanel}`}>
            <span className={styles.specialRibbon}><StarIcon /> Selección especial</span>
            <div className={styles.panelHeading}>
              <span className={styles.panelIcon}><BulbIcon /></span>
              <div className={styles.panelTitle}>
                <span className={`${styles.panelKicker} ${styles.monthKicker}`}>{recommendation.month}</span>
                <h3>Recomendación del mes</h3>
              </div>
            </div>
            <div className={styles.recommendationCopy}>
              <strong>{recommendation.title}</strong>
              <p>{recommendation.description}</p>
            </div>
            {recommendationDocuments.length ? (
              <div className={styles.documents}>
                {recommendationDocuments.map((document, index) => (
                  <DocumentCard key={document.id} document={document} rank={index + 1} showArrow onSelect={onSelectDocument} />
                ))}
              </div>
            ) : (
              <p className={styles.status}>No hay documentos recomendados disponibles.</p>
            )}
            <button type="button" className={styles.moreLink} onClick={() => recommendationDocuments[0] && onSelectDocument(recommendationDocuments[0])}>
              Ver más documentos recomendados <ArrowIcon />
            </button>
          </article>
        </div>
      </div>
    </section>
  );
}
