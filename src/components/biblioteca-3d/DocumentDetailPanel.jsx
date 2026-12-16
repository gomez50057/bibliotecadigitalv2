"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import BookCover from "./BookCover";

import styles from "./BibliotecaDigital3D.module.css";

function Icon({ children }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.panelIcon}>
      {children}
    </svg>
  );
}

export default function DocumentDetailPanel({ document, onClose, shareUrl, isFavorite = false, onToggleFavorite, onOpenAuth }) {
  const [copied, setCopied] = useState(false);
  const reduce = useReducedMotion();
  const closeButton = useRef(null);
  const shareButton = useRef(null);

  const keepFocusInPanel = (event) => {
    if (event.key !== "Tab") return;
    const first = closeButton.current;
    const last = shareButton.current;
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  useEffect(() => {
    const { body, activeElement } = window.document;
    const overflow = body.style.overflow;
    body.style.overflow = "hidden";
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      body.style.overflow = overflow;
      activeElement?.focus({ preventScroll: true });
    };
  }, []);

  const shareDocument = async () => {
    if (navigator.share) {
      await navigator.share({ title: document.title, url: shareUrl });
      return;
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <motion.aside
      className={styles.detailPanel}
      initial={{ opacity: 0, x: reduce ? 0 : "105vw" }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: reduce ? 0 : "105vw", transition: { duration: reduce ? 0 : 0.32, ease: [0.52, 0, 0.9, 0.55] } }}
      transition={{ duration: reduce ? 0 : 0.64, ease: [0.22, 0.82, 0.19, 1], opacity: { duration: 0.15 } }}
      onKeyDown={keepFocusInPanel}
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle de ${document.title}`}
    >
      <button ref={closeButton} className={styles.closeButton} onClick={onClose} aria-label="Cerrar detalle">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.closeIcon}>
          <path d="m18 6-12 12M6 6l12 12" />
        </svg>
      </button>
      <div className={styles.detailLayout}>
        <div className={styles.cover}>
          <BookCover item={document} />
        </div>
        <div className={styles.detailContent}>
          <span className={styles.eyebrow}>Biblioteca Digital de Planeación</span>
          <h2>{document.title}</h2>
          <div className={styles.metadata}>
            <span>
              <Icon><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 1 4 16.5v-11Z" /><path d="M8 7h8M8 11h8M8 15h5" /></Icon>
              {document.categoryLabel}
            </span>
            <span>
              <Icon><path d="M4 4h16v5H4zM4 13h7v7H4zM15 13h5v7h-5z" /></Icon>
              {document.subcategoryLabel}
            </span>
            <span>
              <Icon><path d="M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z" /></Icon>
              {document.year}
            </span>
          </div>
          <h3>Sobre el documento</h3>
          <p>{document.description}</p>
          <div className={styles.panelActions}>
            <a href={document.url} target="_blank" rel="noreferrer">
              <Icon><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14" /></Icon>
              Ver documento
            </a>
            <a href={document.url} download target="_blank" rel="noreferrer" className={styles.secondaryAction}>
              <Icon><path d="M12 4v10M8 10l4 4 4-4" /><path d="M5 20h14" /></Icon>
              Descargar documento
            </a>
            <button
              type="button"
              className={`${styles.favoriteAction} ${isFavorite ? styles.favoriteActive : ""}`}
              onClick={onToggleFavorite}
            >
              <Icon><path d="m12 20-1.45-1.32C5.4 14.07 2 10.97 2 7.25 2 4.42 4.24 2.2 7.05 2.2c1.59 0 3.11.74 4.1 1.9.99-1.16 2.51-1.9 4.1-1.9C18.06 2.2 20.3 4.42 20.3 7.25c0 3.72-3.4 6.82-8.55 11.43L12 20Z" /></Icon>
              {isFavorite ? "Quitar de favoritos" : onOpenAuth ? "Guardar en favoritos" : "Guardar favorito"}
            </button>
            <button ref={shareButton} type="button" className={styles.shareAction} onClick={shareDocument}>
              <Icon><path d="M16 5 8 12l8 7" /><circle cx="18" cy="4" r="2" /><circle cx="6" cy="12" r="2" /><circle cx="18" cy="20" r="2" /></Icon>
              {copied ? "Enlace copiado" : "Compartir enlace"}
            </button>
          </div>
        </div>
      </div>
    </motion.aside>
  );
}
