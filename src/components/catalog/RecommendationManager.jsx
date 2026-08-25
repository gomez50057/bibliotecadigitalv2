"use client";

import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from "@/config/taxonomy";
import { MONTHLY_RECOMMENDATION } from "@/config/monthlyRecommendation";
import { getMonthlyRecommendation, updateMonthlyRecommendation } from "@/lib/recommendationApi";
import ActionConfirmDialog from "./ActionConfirmDialog";
import styles from "./CatalogManager.module.css";

export default function RecommendationManager({ documents }) {
  const [draft, setDraft] = useState(MONTHLY_RECOMMENDATION);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(false);

  useEffect(() => {
    let active = true;
    getMonthlyRecommendation()
      .then((result) => active && setDraft(result))
      .catch(() => active && setError("No fue posible cargar la recomendación actual."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const selectedIds = new Set(draft.documentIds || []);
  const filteredDocuments = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return documents;
    return documents.filter((document) => [document.title, document.categoryKey, document.subcategory, document.year]
      .some((value) => String(value || "").toLocaleLowerCase().includes(normalized)));
  }, [documents, query]);

  const update = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }));

  const toggleDocument = (id) => {
    setMessage("");
    setError("");
    setDraft((current) => {
      const currentIds = current.documentIds || [];
      if (currentIds.includes(id)) return { ...current, documentIds: currentIds.filter((value) => value !== id) };
      if (currentIds.length >= 12) {
        setError("Puedes seleccionar hasta 12 documentos recomendados.");
        return current;
      }
      return { ...current, documentIds: [...currentIds, id] };
    });
  };

  const saveRecommendation = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const result = await updateMonthlyRecommendation({
        month: draft.month.trim(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        documentIds: draft.documentIds || []
      });
      setDraft(result.recommendation);
      setMessage("Recomendación del mes actualizada correctamente.");
    } catch (requestError) {
      setError(requestError.message || "No fue posible guardar la recomendación.");
    } finally {
      setSaving(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setConfirmation(true);
  };

  return (
    <section className={styles.recommendationEditor} aria-labelledby="recommendation-editor-title">
      <div className={styles.cardHeading}>
        <div>
          <p className={styles.eyebrow}>Rol editor de recomendaciones</p>
          <h2 id="recommendation-editor-title">Recomendación del mes</h2>
          <p className={styles.editorHint}>Cambia el periodo, el mensaje y los documentos que aparecen en la sección pública.</p>
        </div>
        <span className={styles.selectionCounter}>{selectedIds.size}/12 documentos</span>
      </div>
      {loading ? <p className={styles.centerMessage}>Cargando recomendación…</p> : (
        <form className={styles.form} onSubmit={save}>
          <label>
            Periodo
            <input required maxLength={100} value={draft.month} onChange={update("month")} placeholder="Septiembre 2026" />
          </label>
          <label>
            Título destacado
            <input required maxLength={500} value={draft.title} onChange={update("title")} placeholder="Instrumentos para orientar…" />
          </label>
          <label className={styles.fieldWide}>
            Descripción
            <textarea rows={3} maxLength={5000} value={draft.description} onChange={update("description")} placeholder="Explica por qué esta selección es relevante." />
          </label>
          <div className={styles.fieldWide}>
            <div className={styles.documentPickerHeading}>
              <label htmlFor="recommendation-document-search">Documentos recomendados</label>
              <input id="recommendation-document-search" className={styles.search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar documentos…" />
            </div>
            <div className={styles.documentPicker}>
              {filteredDocuments.map((document) => (
                <label key={document.id} className={`${styles.documentOption} ${selectedIds.has(document.id) ? styles.documentOptionSelected : ""}`}>
                  <input type="checkbox" checked={selectedIds.has(document.id)} onChange={() => toggleDocument(document.id)} />
                  <span>
                    <strong>{document.title}</strong>
                    <small>{CATEGORY_LABELS[document.categoryKey] || document.categoryKey} · {SUBCATEGORY_LABELS[document.subcategory] || document.subcategory} · {document.year}</small>
                  </span>
                </label>
              ))}
              {!filteredDocuments.length && <p className={styles.centerMessage}>No hay documentos que coincidan.</p>}
            </div>
          </div>
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? "Guardando…" : "Guardar recomendación"}</button>
          </div>
        </form>
      )}
      {message && <p className={styles.success} role="status">{message}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <ActionConfirmDialog
        open={confirmation}
        title="¿Publicar recomendación?"
        description="La selección, el periodo y el mensaje se actualizarán en la sección pública de recomendación del mes."
        confirmLabel="Publicar cambios"
        variant="gold"
        busy={saving}
        onCancel={() => !saving && setConfirmation(false)}
        onConfirm={async () => {
          try {
            await saveRecommendation();
          } finally {
            setConfirmation(false);
          }
        }}
      />
    </section>
  );
}
