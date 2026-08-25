"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_LABELS, LIBRARY_TAXONOMY, SUBCATEGORY_LABELS } from "@/config/taxonomy";
import { libraryDocuments } from "@/data/libraryDocuments";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  createCatalogDocument,
  deleteCatalogDocument,
  getCatalogChanges,
  updateCatalogDocument
} from "@/lib/catalogApi";
import { catalogCardFromDocument, mergeCatalogDocuments } from "@/utils/catalogDocuments";
import ActionConfirmDialog from "./ActionConfirmDialog";
import RecommendationManager from "./RecommendationManager";
import styles from "./CatalogManager.module.css";

const DEFAULT_CATEGORY = "planes";

function emptyForm() {
  return {
    id: "",
    name: "",
    category: DEFAULT_CATEGORY,
    subcategory: LIBRARY_TAXONOMY[DEFAULT_CATEGORY][0],
    year: "",
    descriptionBook: "",
    pdfSrc: "",
    booksIndex: ""
  };
}

function nextBooksIndex(documents) {
  const highest = documents.reduce((max, document) => {
    const value = Number.parseInt(document.booksIndex, 10);
    return Number.isFinite(value) && value > max ? value : max;
  }, 0);
  return String(highest + 1);
}

function documentToForm(document) {
  return {
    id: document.id,
    name: document.title,
    category: document.categoryKey,
    subcategory: document.subcategory,
    year: document.year === "Sin año" ? "" : String(document.year).replace(/\s*-\s*/g, "-"),
    descriptionBook: document.description,
    pdfSrc: document.url,
    booksIndex: document.booksIndex
  };
}

function payloadFromForm(form, booksIndex) {
  return {
    ...(form.id ? { id: form.id } : {}),
    name: form.name.trim(),
    types: [form.category],
    subcategory: form.subcategory,
    año: form.year.trim(),
    descriptionBook: form.descriptionBook.trim(),
    pdfSrc: form.pdfSrc.trim(),
    booksIndex
  };
}

function downloadCatalog(documents) {
  const source = `export const datosBibliotecaDigital = {\n  cards: ${JSON.stringify(
    documents.map(catalogCardFromDocument),
    null,
    2
  )}\n};\n`;
  const blob = new Blob([source], { type: "text/javascript;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "datosBibliotecaDigital.js";
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function CatalogManager() {
  const { user, loading: authLoading } = useAuth();
  const canManageCatalog = Boolean(user?.isCatalogEditor);
  const canManageRecommendation = Boolean(user?.isRecommendationEditor);
  const [documents, setDocuments] = useState(libraryDocuments);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const importInputRef = useRef(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getCatalogChanges();
      setDocuments(mergeCatalogDocuments(libraryDocuments, result.documents, result.deletedIds));
    } catch {
      setError("No fue posible cargar los cambios del catálogo.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManageCatalog || canManageRecommendation) loadCatalog();
  }, [canManageCatalog, canManageRecommendation, loadCatalog]);

  const filteredDocuments = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return documents;
    return documents.filter((document) => [
      document.title,
      document.categoryKey,
      document.subcategory,
      document.year
    ].some((value) => String(value || "").toLocaleLowerCase().includes(normalized)));
  }, [documents, query]);

  const changeForm = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => {
      if (key !== "category") return { ...current, [key]: value };
      const nextSubcategory = LIBRARY_TAXONOMY[value]?.[0] || "";
      return { ...current, category: value, subcategory: nextSubcategory };
    });
  };

  const changeYear = (event) => {
    const parts = event.target.value
      .split("-")
      .map((part) => part.replace(/\D/g, ""))
      .slice(0, 2);
    setForm((current) => ({ ...current, year: parts.join("-") }));
  };

  const startNew = () => {
    setEditing(false);
    setForm(emptyForm());
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startEdit = (document) => {
    setEditing(true);
    setForm(documentToForm(document));
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveDocument = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const booksIndex = editing ? form.booksIndex : nextBooksIndex(documents);
      const payload = payloadFromForm(form, booksIndex);
      if (editing) await updateCatalogDocument(form.id, payload);
      else await createCatalogDocument(payload);
      await loadCatalog();
      setMessage(editing ? "Documento actualizado correctamente." : "Documento agregado al catálogo.");
      if (!editing) setForm(emptyForm());
    } catch (requestError) {
      setError(requestError.message || "No fue posible guardar el documento.");
    } finally {
      setSaving(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    const editingCopy = editing;
    setConfirmation({
      variant: editingCopy ? "gold" : "accent",
      title: editingCopy ? "¿Guardar cambios?" : "¿Agregar documento?",
      description: editingCopy
        ? "El documento se actualizará y los cambios quedarán visibles en el catálogo público."
        : "Se creará un nuevo registro y se asignará automáticamente el siguiente índice disponible.",
      confirmLabel: editingCopy ? "Guardar cambios" : "Agregar documento",
      action: saveDocument
    });
  };

  const removeDocument = async (document) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await deleteCatalogDocument(document.id);
      await loadCatalog();
      if (form.id === document.id) {
        setEditing(false);
        setForm(emptyForm());
      }
      setMessage("Documento eliminado del catálogo.");
    } catch (requestError) {
      setError(requestError.message || "No fue posible eliminar el documento.");
    } finally {
      setSaving(false);
    }
  };

  const remove = (document) => {
    setMessage("");
    setError("");
    setConfirmation({
      variant: "danger",
      title: "¿Eliminar documento?",
      description: `“${document.title}” dejará de aparecer en el catálogo público. Esta acción no se puede deshacer desde el panel.`,
      confirmLabel: "Eliminar documento",
      action: () => removeDocument(document)
    });
  };

  const importDocuments = async (cards) => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      for (const card of cards) {
        await createCatalogDocument(card);
      }
      await loadCatalog();
      setMessage(`${cards.length} documento(s) importado(s) correctamente.`);
    } catch (requestError) {
      setError(requestError.message || "No fue posible importar los documentos.");
    } finally {
      setSaving(false);
    }
  };

  const importJson = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMessage("");
    setError("");
    try {
      const parsed = JSON.parse(await file.text());
      const cards = Array.isArray(parsed) ? parsed : parsed.cards;
      if (!Array.isArray(cards) || !cards.length) throw new Error("El JSON debe contener un arreglo cards.");
      setConfirmation({
        variant: "accent",
        title: "¿Importar documentos?",
        description: `Se agregarán ${cards.length} documento(s) al catálogo y se publicarán después de validar los registros.`,
        confirmLabel: "Importar documentos",
        action: () => importDocuments(cards)
      });
    } catch (requestError) {
      setError(requestError.message || "El archivo JSON no es válido.");
    }
  };

  if (authLoading) return <main className={styles.page}><p className={styles.centerMessage}>Validando permisos…</p></main>;

  if (!canManageCatalog && !canManageRecommendation) {
    return (
      <main className={styles.page}>
        <section className={styles.restricted}>
          <span className={styles.restrictedIcon} aria-hidden="true">⌁</span>
          <p className={styles.eyebrow}>Panel de control</p>
          <h1>Acceso restringido</h1>
          <p>Este panel está disponible únicamente para usuarios con un rol editor autorizado.</p>
          <Link href="/" className={styles.backButton}>Volver a la biblioteca</Link>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <div>
          <p className={styles.eyebrow}>Panel de control · rol editor</p>
          <h1>Catálogo de documentos</h1>
          <p className={styles.subtitle}>Administra el catálogo y la recomendación pública con permisos separados.</p>
        </div>
        <div className={styles.topActions}>
          <Link href="/" className={styles.secondaryButton}>Volver a la biblioteca</Link>
          {canManageCatalog && <>
            <button type="button" className={styles.secondaryButton} onClick={() => importInputRef.current?.click()}>Importar JSON</button>
            <input ref={importInputRef} className={styles.hiddenInput} type="file" accept="application/json,.json" onChange={importJson} />
            <button type="button" className={styles.secondaryButton} onClick={() => downloadCatalog(documents)}>Descargar datosBibliotecaDigital.js</button>
          </>}
        </div>
      </div>

      {canManageRecommendation && <RecommendationManager documents={documents} />}

      {canManageCatalog && <section className={styles.editorCard} aria-labelledby="document-editor-title">
        <div className={styles.cardHeading}>
          <div>
            <p className={styles.eyebrow}>{editing ? "Editar registro" : "Nuevo registro"}</p>
            <h2 id="document-editor-title">{editing ? "Actualiza el documento" : "Agrega un documento"}</h2>
          </div>
          {editing && <button type="button" className={styles.textButton} onClick={startNew}>Nuevo documento</button>}
        </div>
        <form className={styles.form} onSubmit={save}>
          <label className={styles.fieldWide}>
            Título del documento
            <input required maxLength={500} value={form.name} onChange={changeForm("name")} placeholder="Ej. Programa Municipal de Desarrollo Urbano…" />
          </label>
          <label>
            Categoría
            <select value={form.category} onChange={changeForm("category")}>
              {Object.keys(LIBRARY_TAXONOMY).map((key) => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}
            </select>
          </label>
          <label>
            Subcategoría
            <select value={form.subcategory} onChange={changeForm("subcategory")}>
              {(LIBRARY_TAXONOMY[form.category] || []).map((key) => <option key={key} value={key}>{SUBCATEGORY_LABELS[key]}</option>)}
            </select>
          </label>
          <label>
            Año
            <input
              required
              maxLength={9}
              inputMode="numeric"
              pattern="[0-9]{4}(-[0-9]{4})?"
              value={form.year}
              onChange={changeYear}
              placeholder="2024 o 2020-2024"
              aria-describedby="year-format-hint"
            />
            <small id="year-format-hint" className={styles.fieldHint}>Solo números; puedes indicar un periodo como 2020-2024.</small>
          </label>
          <label className={styles.fieldWide}>
            URL del PDF
            <input required type="url" value={form.pdfSrc} onChange={changeForm("pdfSrc")} placeholder="https://…/documento.pdf" />
          </label>
          <label className={styles.fieldWide}>
            Descripción
            <textarea maxLength={10000} rows={4} value={form.descriptionBook} onChange={changeForm("descriptionBook")} placeholder="Describe el contenido del instrumento (opcional)." />
          </label>
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? "Guardando…" : editing ? "Guardar cambios" : "Agregar documento"}</button>
            {editing && <button type="button" className={styles.secondaryButton} onClick={startNew}>Cancelar</button>}
          </div>
        </form>
        {message && <p className={styles.success} role="status">{message}</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </section>}

      {canManageCatalog && <section className={styles.listCard} aria-labelledby="catalog-list-title">
        <div className={styles.listHeading}>
          <div>
            <p className={styles.eyebrow}>Acervo administrable</p>
            <h2 id="catalog-list-title">Documentos publicados <span>{documents.length}</span></h2>
          </div>
          <input className={styles.search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por título…" aria-label="Buscar documentos del catálogo" />
        </div>
        {loading ? <p className={styles.centerMessage}>Cargando catálogo…</p> : (
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Título</th><th>Categoría</th><th>Año</th><th>Acciones</th></tr></thead>
              <tbody>
                {filteredDocuments.map((document) => (
                  <tr key={document.id}>
                    <td><strong>{document.title}</strong><small>{document.id}</small></td>
                    <td>{CATEGORY_LABELS[document.categoryKey] || document.categoryKey}<small>{SUBCATEGORY_LABELS[document.subcategory] || document.subcategory}</small></td>
                    <td>{document.year}</td>
                    <td className={styles.rowActions}>
                      <button type="button" onClick={() => startEdit(document)}>Editar</button>
                      <button type="button" className={styles.deleteButton} onClick={() => remove(document)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredDocuments.length && <p className={styles.centerMessage}>No hay documentos que coincidan con la búsqueda.</p>}
          </div>
        )}
      </section>}

      <ActionConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title}
        description={confirmation?.description}
        confirmLabel={confirmation?.confirmLabel}
        variant={confirmation?.variant}
        busy={saving}
        onCancel={() => !saving && setConfirmation(null)}
        onConfirm={async () => {
          if (!confirmation?.action) return;
          try {
            await confirmation.action();
          } finally {
            setConfirmation(null);
          }
        }}
      />
    </main>
  );
}
