"use client";

import { useEffect, useMemo, useState } from "react";

import { MONTHLY_RECOMMENDATION } from "@/config/monthlyRecommendation";
import { authRequest } from "@/lib/authApi";
import { updateMonthlyRecommendation } from "@/lib/recommendationApi";
import ActionConfirmDialog from "./ActionConfirmDialog";
import styles from "./CatalogManager.module.css";

export default function RecommendationManager({ additions, documents, setMessage, setError }) {
  const [draft, setDraft] = useState(MONTHLY_RECOMMENDATION);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmation, setConfirmation] = useState(false);

  const [history,setHistory] = useState([]);
  const [start,setStart] = useState("");
  function display(result) {
    setHistory(result.history);
    setDraft(result);
    setStart("");
  }
  function move(index,step) {
    const ids = selected.map(d=>d.id);
    const [id] = ids.splice(index,1);
    ids.splice(index+step,0,id);
    setDraft({...draft,documentIds:ids});
  }

  useEffect(() => {
    let active = true;
    authRequest("/recommendation?editor=1")
      .then((result) => active && display(result))
      .catch(() => active && setError("No fue posible cargar la recomendación actual."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const selected = useMemo(() => {
    const byId = new Map(documents.map(doc => [doc.id, doc]));
    return (draft.documentIds || []).map(id => byId.get(id)).filter(Boolean);
  }, [documents, draft.documentIds]);
  const selectedIds = new Set(selected.map(doc => doc.id));
  useEffect(() => {
    if(loading || !additions.length) return;
    const documentIds = [...new Set([...selectedIds,...additions])];
    if(documentIds.length>12) {
      setError("La selección conjunta supera 12 documentos. Quita algunos antes de agregar más.");
      return;
    }
    setDraft(current=>({...current,documentIds}));
    setMessage("Selección preparada. Revisa el orden antes de guardar.");
  }, [additions,loading]);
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
    if (!selectedIds.has(id) && selected.length >= 12) {
      setError("Puedes seleccionar hasta 12 documentos recomendados.");
      return;
    }
    setDraft((current) => {
      const currentIds = (current.documentIds || []).filter(key => selectedIds.has(key));
      if (currentIds.includes(id)) return { ...current, documentIds: currentIds.filter((value) => value !== id) };
      return { ...current, documentIds: [...currentIds, id] };
    });
  };

  const saveRecommendation = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await updateMonthlyRecommendation({
        start,
        month: draft.month.trim(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        documentIds: (draft.documentIds || []).filter(id => selectedIds.has(id))
      });
      display(await authRequest("/recommendation?editor=1"));
      setMessage(start ? "Recomendación programada." : "Recomendación publicada.");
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
    if (![draft.month, draft.title, draft.description].every(value => value.trim())) {
      return setError("Completa el periodo, el título y la descripción.");
    }
    if (!selected.length) return setError("Selecciona al menos un documento publicado.");
    setConfirmation(true);
  };

  return (
    <section className={styles.recommendationEditor} aria-labelledby="recommendation-editor-title">
      <div className={styles.cardHeading}>
        <div>
          <p className={styles.eyebrow}>Rol editor de recomendaciones</p>
          <h2 id="recommendation-editor-title">Recomendación del mes</h2>
          <p className={styles.editorHint}>Todos los campos son obligatorios. Selecciona de 1 a 12 documentos publicados.</p>
        </div>
        <span className={styles.selectionCounter}>{selectedIds.size}/12 documentos</span>
      </div>
      {loading ? <p className={styles.centerMessage}>Cargando recomendación…</p> : (
        <form className={styles.form} onSubmit={save}>
          <section className={styles.currentSelection} aria-labelledby="current-selection-title">
            <h3 id="current-selection-title">Selección actual</h3>
            {selected.length ? <ol>
              {selected.map((doc,i) => (
                <li key={doc.id}>
                  <div>
                    <strong>{doc.title}</strong>
                    <small>{doc.categoryLabel} · {doc.subcategoryLabel} · {doc.year}</small>
                  </div>
                  <button type="button" className={styles.textButton} aria-label={"Subir "+doc.title} disabled={!i} onClick={()=>move(i,-1)}>↑</button>
                  <button type="button" className={styles.textButton} aria-label={"Bajar "+doc.title} disabled={i===selected.length-1} onClick={()=>move(i,1)}>↓</button>
                  <button type="button" className={styles.textButton} aria-label={`Quitar de la selección: ${doc.title}`} onClick={() => toggleDocument(doc.id)}>Quitar</button>
                </li>
              ))}
            </ol> : <p className={styles.editorHint}>Selecciona documentos del catálogo para recomendarlos aquí.</p>}
            {draft.documentIds?.length>selected.length && <p role="status">Hay documentos no publicados o retirados. No se incluirán al guardar.</p>}
            <details className={styles.branch}><summary>Historial y programación · {history.length}</summary>
              {history.map(row=><div className={styles.line} key={row.key}><span>{row.key.startsWith("plan-")?row.key.slice(5):row.month} · {row.title}</span>
                <button type="button" className={styles.textButton} onClick={()=>{setDraft(row);setStart(row.key.startsWith("plan-")?row.key.slice(5):"");}}>Usar copia</button>
              </div>)}
            </details>
            <label>Programar para el primer día del mes (vacío = publicar ahora)
              <input type="month" value={start} onChange={e=>setStart(e.target.value)}/>
            </label>
          </section>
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
            <textarea required rows={3} maxLength={5000} value={draft.description} onChange={update("description")} placeholder="Explica por qué esta selección es relevante." />
          </label>
          <div className={styles.fieldWide}>
            <div className={styles.documentPickerHeading}>
              <label htmlFor="recommendation-document-search">Buscar en el catálogo</label>
              <input id="recommendation-document-search" className={styles.search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar documentos…" />
            </div>
            <div className={styles.documentPicker}>
              {filteredDocuments.map((document) => (
                <label key={document.id} className={`${styles.documentOption} ${selectedIds.has(document.id) ? styles.documentOptionSelected : ""}`}>
                  <input type="checkbox" checked={selectedIds.has(document.id)} onChange={() => toggleDocument(document.id)} />
                  <span>
                    <strong>{document.title}</strong>
                    <small>{document.categoryLabel || document.categoryKey} · {document.subcategoryLabel || document.subcategory} · {document.year}</small>
                  </span>
                </label>
              ))}
              {!filteredDocuments.length && <p className={styles.centerMessage}>No hay documentos que coincidan.</p>}
            </div>
          </div>
          <details className={styles.fieldWide}><summary>Vista previa</summary>
            <p>{draft.month}</p><h2>{draft.title}</h2><p>{draft.description}</p>
            <ol>{selected.map(d=><li key={d.id}>{d.title}</li>)}</ol>
          </details>
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? "Guardando…" : "Guardar recomendación"}</button>
          </div>
        </form>
      )}
      <ActionConfirmDialog
        open={confirmation}
        title={start ? "¿Programar para "+start+"?" : "¿Publicar recomendación?"}
        description={start ? "Reemplazará cualquier selección programada para ese mes." : "La selección se actualizará en la biblioteca pública."}
        confirmLabel={start?"Programar":"Publicar cambios"}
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
