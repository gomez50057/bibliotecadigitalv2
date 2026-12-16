"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./ActionConfirmDialog.module.css";

const icons = {
  danger: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.75 20 7v5.25c0 4.58-3.16 7.3-8 8.75-4.84-1.45-8-4.17-8-8.75V7l8-3.25Z" />
      <path d="M12 8.25v4.5M12 16.25h.01" />
    </svg>
  ),
  accent: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m12 3 1.72 5.28H19.3l-4.51 3.28 1.72 5.29L12 13.57l-4.51 3.28 1.72-5.29L4.7 8.28h5.58L12 3Z" />
      <path d="M18.5 17.5v3M17 19h3" />
    </svg>
  ),
  gold: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.5 14.1 8l4.9.72-3.55 3.48.84 4.92L12 14.8l-4.29 2.32.84-4.92L5 8.72 9.9 8 12 3.5Z" />
      <path d="M5 18.5h14M8 21h8" />
    </svg>
  )
};

export default function ActionConfirmDialog({
  open,
  title,
  description,
  checkLabel,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  variant = "accent",
  busy = false,
  onConfirm,
  onCancel
}) {
  const titleId = useId();
  const [checked, setChecked] = useState(false);
  useEffect(() => { if (!open) setChecked(false); }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [busy, onCancel, open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className={styles.overlay} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onCancel()}>
      <section className={`${styles.dialog} ${styles[variant]}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={styles.topLine} />
        <div className={styles.content}>
          <div className={styles.iconWrap}>{icons[variant] || icons.accent}</div>
          <p className={styles.kicker}>Confirmación requerida</p>
          <h2 id={titleId}>{title}</h2>
          <p className={styles.description}>{description}</p>
          {checkLabel && <label className={styles.check}>
            <input type="checkbox" checked={checked} disabled={busy} onChange={event => setChecked(event.target.checked)} />
            {checkLabel}
          </label>}
          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onCancel} disabled={busy} autoFocus>{cancelLabel}</button>
            <button type="button" className={styles.confirmButton} onClick={onConfirm} disabled={busy || Boolean(checkLabel && !checked)}>
              {busy ? "Procesando…" : confirmLabel}
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}
