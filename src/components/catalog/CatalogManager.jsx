"use client";

import Link from "next/link";
import BibliotecaDigitalLogo from "@/components/brand/BibliotecaDigitalLogo";
import { PasswordInput } from "@/components/auth/AuthPanel";
import { normalizeText } from "@/utils/normalizeText";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  createCatalogDocument,
  deleteCatalogDocument,
  getCatalog,
  setDocumentHidden,
  updateCatalogDocument
} from "@/lib/catalogApi";
import { catalogCardFromDocument } from "@/utils/catalogDocuments";
import ActionConfirmDialog from "./ActionConfirmDialog";
import { createPortal } from "react-dom";
import { API_URL } from "@/lib/authApi";
import RecommendationManager from "./RecommendationManager";
import BookCover, { CITIZEN_COVER } from "../biblioteca-3d/BookCover";
import styles from "./CatalogManager.module.css";

import { Bulk, Dashboard, Excel, Quality, Tree, status } from "./Editorial";
import TaxonomyManager from "./TaxonomyManager";

function emptyForm() {
  return {
    id: "",
    name: "",
    category: "",
    subcategory: "",
    year: "",
    descriptionBook: "",
    pdfSrc: "",
    municipio: "", coverSrc: "", pdf: null, cover: null
  };
}

function documentToForm(document) {
  return {
    id: document.id,
    state: status(document),
    name: document.title,
    category: document.categoryKey,
    subcategory: document.subcategory,
    year: document.year === "Sin año" ? "" : String(document.year).replace(/\s*-\s*/g, "-"),
    descriptionBook: document.description,
    pdfSrc: document.pdfSrc,
    municipio: document.municipalityKey === "no aplica" ? "" : document.municipality,
    coverSrc: document.coverSrc
  };
}

function payloadFromForm(form) {
  return {
    ...(form.id ? { id: form.id } : {}),
    state: form.state || "published",
    name: form.name.trim(),
    types: [form.category],
    subcategory: form.subcategory,
    año: form.year.trim(),
    descriptionBook: form.descriptionBook.trim(),
    pdfSrc: form.pdfSrc.trim(),
    municipio: form.municipio, coverSrc: form.coverSrc.trim(), pdf: form.pdf, cover: form.cover
  };
}

function downloadCatalog(documents) {
  const source = JSON.stringify({ cards: documents.map(catalogCardFromDocument) }, null, 2);
  const blob = new Blob([source], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "catalogo.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

function Notice({ message, error, dismiss, retry }) {
  useEffect(() => {
    if (!message || error) return;
    const timer = setTimeout(() => dismiss(""), 5500);
    return () => clearTimeout(timer);
  }, [message, error, dismiss]);

  if (!message && !error) return null;
  return createPortal(
    <div className={`${styles.notice} ${error ? styles.error : styles.success}`} role={error ? "alert" : "status"}>
      <div>{error || message}
        {error && retry && <button className={styles.textButton} onClick={retry}>Actualizar lista</button>}
      </div>
      <button type="button" aria-label="Cerrar aviso" onClick={() => dismiss("")}>×</button>
    </div>, document.body
  );
}

function PdfPreview({ file, src }) {
  const [localUrl, setLocalUrl] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file], { type: "application/pdf" }));
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  let href = file ? localUrl : src.trim();
  if (!file && href.startsWith("/api/media/")) href = API_URL + href.slice(4);
  if (!file && (!URL.canParse(href) || !/^https?:$/i.test(new URL(href).protocol))) {
    return <small>Introduce un enlace HTTP o HTTPS válido.</small>;
  }
  return href && <a className={styles.secondaryButton} href={href} target="_blank" rel="noopener noreferrer">Ver PDF ↗</a>;
}

function PanelAccess({ user }) {
  const { login, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function enter(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (user) await logout();
      else {
        const data = new FormData(event.currentTarget);
        await login({ email: data.get("identifier").trim(), password: data.get("password") });
      }
    } catch (err) {
      setError(err.error === "INVALID_CREDENTIALS" ? "Revisa tu usuario o correo y tu contraseña." : "No se pudo conectar. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return <main className={styles.access}>
    <section className={styles.loginCard}>
      <BibliotecaDigitalLogo compact />
      <p className={styles.eyebrow}>Biblioteca Digital de Planeación</p>
      <h1>Acceso editorial</h1>
      <p className={styles.subtitle}>{user
        ? `La cuenta ${user.email || user.name} no tiene permisos de edición. Usa una cuenta de editor o solicita acceso a la administración.`
        : "Inicia sesión para administrar las publicaciones de la biblioteca."}</p>
      <form onSubmit={enter} className={styles.loginForm}>
        {!user && <>
          <label>Usuario o correo electrónico<input required name="identifier" autoComplete="username" /></label>
          <label>Contraseña<PasswordInput required name="password" autoComplete="current-password" /></label>
        </>}
        <Notice error={error} dismiss={setError} />
        <button className={styles.primaryButton} disabled={busy}>{busy ? "Procesando…" : user ? "Cerrar sesión y cambiar de cuenta" : "Entrar al panel →"}</button>
      </form>
      <Link href="/">← Volver a la biblioteca</Link>
    </section>
  </main>;
}

export default function CatalogManager() {
  const { user, loading } = useAuth();
  if (loading) return <main className={styles.page}><p className={styles.centerMessage}>Validando permisos…</p></main>;
  if (!user?.isCatalogEditor && !user?.isRecommendationEditor) return <PanelAccess user={user} />;
  return <Workspace key={user.id} user={user} />;
}

function Workspace({ user }) {
  const { logout } = useAuth();
  const canManageCatalog = Boolean(user?.isCatalogEditor);
  const canManageRecommendation = Boolean(user?.isRecommendationEditor);
  const [catalog, setCatalog] = useState({ documents: [], taxonomy: {}, municipalities: [] });
  const { documents, taxonomy: LIBRARY_TAXONOMY, categories: CATEGORY_LABELS, subcategories: SUBCATEGORY_LABELS } = catalog;
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState(canManageCatalog ? "home" : "recommendations");
  const [category, setCategory] = useState("");
  const [visibility, setVisibility] = useState("");
  const published = useMemo(() => documents.filter(doc => status(doc)==="published"), [documents]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [recommendIds,setRecommendIds] = useState([]);
  const [recommendOpened,setRecommendOpened] = useState(!canManageCatalog);
  const [selected,setSelected] = useState([]);
  const [child,setChild] = useState("");
  const clear = () => setSelected([]);
  const sections = {
    ...(canManageCatalog ? {home:"Resumen",list:"Documentos",taxonomy:"Categorías",quality:"Calidad",trash:"Papelera",excel:"Excel"} : {}),
    ...(canManageRecommendation ? {recommendations:"Recomendación del mes"} : {})
  };
  function navigate(to, cat="", sub="") {
    clear();
    setCategory(cat);
    setChild(sub);
    setQuery("");
    setVisibility(["published","hidden","draft"].includes(to)?to:"");
    if(to==="recommendations") setRecommendOpened(true);
    setSection(sections[to]?to:"list");
    setPage(1);
    setMessage("");
    setError("");
  }
  const matches = form.name.trim() ? documents.filter(d=>d.id!==form.id && (
    normalizeText(d.title)===normalizeText(form.name.trim()) ||
    (form.name.trim().length>=14 && normalizeText(d.title).includes(normalizeText(form.name.trim()))) ||
    (form.pdfSrc && d.pdfSrc===form.pdfSrc.trim())
  )) : [];

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getCatalog(canManageCatalog);
      setCatalog(result);
      setSelected([]);
      return result;
    } catch {
      setError("No fue posible cargar los cambios del catálogo.");
    } finally {
      setLoading(false);
    }
  }, [canManageCatalog]);

  useEffect(() => {
    if (canManageCatalog || canManageRecommendation) loadCatalog();
  }, [canManageCatalog, canManageRecommendation, loadCatalog]);

  const filteredDocuments = useMemo(() => {
    const normalized = normalizeText(query);
    return documents.filter(doc => (!category || doc.categoryKey === category)
      && (!child || doc.subcategory===child)
      && (!visibility || status(doc) === visibility)
      && normalizeText([doc.title, doc.municipality, doc.year, doc.id, doc.categoryLabel, doc.subcategoryLabel].join(" ")).includes(normalized));
  }, [documents, query, category, visibility, child]);
  const pageCount = Math.max(1, Math.ceil(filteredDocuments.length / 12));
  const currentPage = Math.min(pageCount, page);
  const offset = (currentPage - 1) * 12;
  const goToPage = (next) => {
    setPage(next);
    document.getElementById("catalog-list-title")?.focus();
  };

  const changeForm = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => {
      if (key !== "category") return { ...current, [key]: value };
      return { ...current, category: value, subcategory: "" };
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
    setSection("form");
    setEditing(false);
    setForm(emptyForm());
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startEdit = (document) => {
    setSection("form");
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
      const payload = payloadFromForm(form);
      const result = editing ? await updateCatalogDocument(form.id, payload) : await createCatalogDocument(payload);
      await loadCatalog();
      if (editing) setForm({ ...form, pdfSrc: result.document.pdfSrc, coverSrc: result.document.coverSrc, pdf: null, cover: null });
      setMessage(editing ? "Documento actualizado correctamente." : "Documento agregado al catálogo.");
      navigate("list");
      if (!editing) {
        setCategory("");
        setVisibility("");
        setQuery(result.document.id);
        setPage(1);
      }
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
      title: editingCopy ? "¿Guardar los cambios del documento?" : "¿Agregar este documento?",
      description: form.name+" · "+({draft:"Borrador",hidden:"Oculto",published:"Publicado"}[form.state || "published"])+(matches.length?" · Revisa posibles duplicados.":""),
      checkLabel: matches.length ? "Revisé las coincidencias y es un documento diferente." : undefined,
      confirmLabel: editingCopy ? "Guardar cambios" : "Agregar documento",
      action: saveDocument
    });
  };

  const askVisibility = (doc) => {
    const hide = status(doc)==="published";
    setConfirmation({
      variant: hide ? "gold" : "accent",
      title: hide ? "¿Ocultar este documento?" : "¿Volver a publicar este documento?",
      description: `“${doc.title}” ${hide ? "dejará de aparecer en la biblioteca. Podrás recuperarlo en Ocultos." : "volverá a estar disponible para todas las personas."}`,
      confirmLabel: hide ? "Ocultar" : "Publicar",
      action: async () => {
        setSaving(true);
        setError("");
        setMessage("");
        try {
          await setDocumentHidden(doc.id, hide);
          await loadCatalog();
          setMessage(hide ? "Documento oculto. Puedes volver a publicarlo desde Ocultos." : "Documento publicado correctamente.");
        } catch (err) {
          setError(err.message || "No se pudo cambiar la visibilidad.");
        } finally {
          setSaving(false);
        }
      }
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
      setMessage("Documento enviado a la papelera.");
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
      title: "¿Eliminar este documento?",
      checkLabel: "Podré restaurarlo como borrador desde la papelera.",
      description: `Se eliminará “${document.title}”. Si solo quieres retirarlo temporalmente, cancela y elige Ocultar.`,
      confirmLabel: "Eliminar documento",
      action: () => removeDocument(document)
    });
  };

  async function run(task) {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const result = await task();
      if(await loadCatalog()) setMessage(result);
    } catch(err) { setError(err.message); }
    finally { setSaving(false); }
  }
  const bulkProps = {catalog, ids:selected, run, clear, confirm:setConfirmation};
  function selectDoc(id,title) {
    return <input type="checkbox" aria-label={"Seleccionar "+title} checked={selected.includes(id)}
      onChange={()=>setSelected(prev=>prev.includes(id)?prev.filter(v=>v!==id):[...prev,id])}/>;
  }
  return (
    <main className={styles.page}>
      <div className={styles.utility}>
        <Link href="/">← Biblioteca Digital</Link>
        <span>{user.name}</span>
        <button className={styles.textButton} onClick={logout}>Cerrar sesión</button>
      </div>
      <div className={styles.topbar}>
        <div>
          <p className={styles.eyebrow}>Panel editorial</p>
          <h1>{sections[section] || (editing?"Editar documento":"Nuevo documento")}</h1>
        </div>
        {canManageCatalog && ["list","home"].includes(section) &&
          <button type="button" className={styles.primaryButton} disabled={loading || !catalog.categories} onClick={startNew}>＋ Nuevo documento</button>}
      </div>
      <nav aria-label="Secciones del panel" className={styles.sections}>
        {Object.entries(sections).map(([key,label],i)=><button key={key} disabled={saving}
          aria-current={(section==="form"?"list":section)===key?"page":undefined} onClick={()=>navigate(key)}>
          <span aria-hidden="true">{String(i+1).padStart(2,"0")}</span>{label}</button>)}
      </nav>
      {canManageCatalog && catalog.categories && <>
        {section==="home" && <Dashboard catalog={catalog} navigate={navigate}/>}
        {section==="taxonomy" && <Tree catalog={catalog} show={(cat,sub)=>navigate("list",cat,sub)}/>}
        {section==="quality" && <Quality catalog={catalog} refresh={loadCatalog} edit={startEdit}/>}
        {section==="excel" && <Excel run={run} confirm={setConfirmation} setError={setError}/>}
        {section==="trash" && <section className={styles.editorCard}>
          <h2>Documentos retirados · {catalog.trash.length}</h2>
          <p>Selecciona para restaurar como borrador. Si la clasificación dejó de existir, elige una nueva.</p>
          {!!selected.length && <Bulk {...bulkProps} restore/>}
          {catalog.trash.map(d=><label className={styles.line} key={d.id}>{selectDoc(d.id,d.name)}
            <span>{d.name}<small>{d.removedBy} · {new Date(d.removedAt).toLocaleString("es-MX")}</small></span></label>)}
        </section>}
      </>}
      <Notice message={message} error={error} dismiss={error ? setError : setMessage}
        retry={section === "list" ? () => { setError(""); loadCatalog(); } : undefined} />
      {canManageRecommendation && recommendOpened && <div hidden={section !== "recommendations"}><RecommendationManager additions={recommendIds} documents={published} setMessage={setMessage} setError={setError} /></div>}
      {canManageCatalog && section === "taxonomy" && (catalog.categories
        ? <TaxonomyManager catalog={catalog} reload={loadCatalog} setConfirmation={setConfirmation} setSaving={setSaving} setError={setError} setMessage={setMessage} />
        : <p className={styles.centerMessage}>Cargando categorías…</p>)}
      {canManageCatalog && section === "form" && <section className={styles.editorCard} aria-labelledby="document-editor-title">
        <div className={styles.cardHeading}>
          <h2 id="document-editor-title">{editing ? "Editar documento" : "Nuevo documento"}</h2>
          <button type="button" className={styles.textButton} onClick={() => setSection("list")}>← Volver al listado</button>
        </div>
        <form className={styles.form} onSubmit={save}>
          <label className={styles.fieldWide}>
            Título del documento
            <input required maxLength={500} value={form.name} onChange={changeForm("name")} placeholder="Ej. Programa Municipal de Desarrollo Urbano…" />
          </label>
          <label>
            Categoría
            <select required value={form.category} onChange={changeForm("category")}>
              <option value="">Selecciona una categoría</option>
              {Object.keys(LIBRARY_TAXONOMY).map((key) => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}
            </select>
          </label>
          <label>
            Subcategoría
            <select required disabled={!form.category} value={form.subcategory} onChange={changeForm("subcategory")}>
              <option value="">{form.category ? "Selecciona una subcategoría" : "Primero elige una categoría"}</option>
              {(LIBRARY_TAXONOMY[form.category] || []).map((key) => <option key={key} value={key}>{SUBCATEGORY_LABELS[key]}</option>)}
            </select>
          </label>
          <label>
            Año
            <input
              required
              list="catalog-years"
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
          <datalist id="catalog-years">
            {[...new Set([String(new Date().getFullYear()), ...documents.map(d => d.year)])].sort().reverse().map(year => <option key={year} value={year} />)}
          </datalist>
          <label>Municipio
            <select value={form.municipio} onChange={changeForm("municipio")}>
              <option value="">No aplica</option>
              {catalog.municipalities.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          {["pdf", "cover"].map(key => {
            const pdf = key === "pdf";
            const src = key + "Src";
            const local = form[src].startsWith("/api/media/");
            return <div className={styles.source} key={key}>
              {pdf && <p className={styles.editorHint}>Elige una sola opción. Pega un enlace o sube un PDF. Para cambiar de opción, quita el PDF actual.</p>}
              {!pdf && <label>Diseño de portada
                <select value={form.coverSrc === CITIZEN_COVER ? "citizen" : "standard"}
                  disabled={Boolean(form.cover || (form.coverSrc && form.coverSrc !== CITIZEN_COVER))}
                  onChange={event => setForm({ ...form, coverSrc: event.target.value === "citizen" ? CITIZEN_COVER : "" })}>
                  <option value="standard">Automática o personalizada</option>
                  <option value="citizen">Participación ciudadana</option>
                </select>
              </label>}
              {!pdf && form.coverSrc === CITIZEN_COVER ? (
                <div style={{ width: "min(190px, 100%)", margin: "12px auto" }}>
                  <BookCover item={{ coverSrc: CITIZEN_COVER, title: form.name.trim() || "Título del documento", year: form.year }} />
                </div>
              ) : <>
              <label>{pdf ? "Documento PDF (enlace)" : "Portada opcional"}
                <input type="text" disabled={pdf && Boolean(form.pdf)} required={pdf && !form.pdf} readOnly={local} value={form[src]}
                  placeholder="Pega un enlace https:// o selecciona un archivo"
                  onChange={event => setForm({ ...form, [src]: event.target.value, [key]: null })} />
              </label>
              <label>{pdf ? "Subir PDF (máx. 100 MB)" : "Subir JPG, PNG o WebP (máx. 8 MB)"}
                <input type="file" disabled={pdf && Boolean(form.pdfSrc.trim())} accept={pdf ? ".pdf" : ".jpg,.jpeg,.png,.webp"}
                  onChange={event => {
                    const file = event.target.files[0];
                    if (file) setForm({ ...form, [key]: file, [src]: "" });
                    event.target.value = "";
                  }} />
              </label>
              {form[key]?.name}
              {(form[src] || form[key]) && <div className={styles.fileActions}>
                <button type="button" className={styles.textButton} onClick={() => setConfirmation({
                  variant: "gold",
                  title: pdf ? "¿Quitar el PDF?" : "¿Quitar la portada?",
                  description: pdf
                    ? "Se quitará el PDF del formulario. Para guardar tendrás que subir otro archivo o agregar un enlace."
                    : "Se quitará la portada del formulario. El cambio se aplicará cuando guardes.",
                  confirmLabel: pdf ? "Sí, quitar PDF" : "Sí, quitar portada",
                  action: () => {
                    setForm(current => ({ ...current, [src]: "", [key]: null }));
                    setError("");
                    setMessage(pdf ? "PDF retirado del formulario." : "Portada retirada del formulario.");
                  }
                })}>Quitar {pdf ? "PDF" : "portada"}</button>
                {pdf && <PdfPreview file={form.pdf} src={form.pdfSrc} />}
              </div>}
              {!pdf && <small className={styles.fieldHint}>{form.cover || form.coverSrc
                ? "Quita la portada actual para elegir Participación ciudadana."
                : "Al subir un PDF sin imagen se genera la portada a partir de la primera página."}</small>}
              </>}
            </div>;
          })}
          <label className={styles.fieldWide}>
            Descripción
            <textarea maxLength={10000} rows={4} value={form.descriptionBook} onChange={changeForm("descriptionBook")} placeholder="Describe el contenido del instrumento (opcional)." />
          </label>
          <label>Estado de publicación
            <select value={form.state || "published"} onChange={changeForm("state")}>
              <option value="published">Publicado</option><option value="draft">Borrador</option><option value="hidden">Oculto</option>
            </select>
          </label>
          {!!matches.length && <div role="status" className={styles.choiceHint}>Posibles duplicados: {matches.length}
            {matches.slice(0,3).map(d=><p key={d.id}>{d.title} · {d.year}</p>)}</div>}
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? "Guardando…" : editing ? "Guardar cambios" : "Agregar documento"}</button>
            <button type="button" className={styles.secondaryButton} onClick={() => setSection("list")}>Cancelar</button>
          </div>
        </form>
      </section>}

      {canManageCatalog && section === "list" && <section className={styles.listCard} aria-labelledby="catalog-list-title">
        <div className={styles.listHeading}>
          <h2 tabIndex={-1} id="catalog-list-title">Documentos <span>{documents.length}</span></h2>
          <div className={styles.topActions}>
            <button className={styles.secondaryButton} onClick={()=>navigate("excel")}>Excel</button>
            <button type="button" className={styles.secondaryButton} disabled={loading || !documents.length} onClick={() => downloadCatalog(documents)}>Exportar JSON</button>
          </div>
        </div>
        <div className={styles.filters}>
          <input className={styles.search} type="search" value={query} onChange={event => { clear(); setQuery(event.target.value); setPage(1); }} placeholder="Buscar por título, municipio, año o ID…" aria-label="Buscar documentos" />
          <select aria-label="Filtrar por categoría" value={category} onChange={event => { clear(); setChild(""); setCategory(event.target.value); setPage(1); }}>
            <option value="">Todas las categorías</option>
            {Object.keys(LIBRARY_TAXONOMY).map(key => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}
          </select>
          {category && <select aria-label="Subcategoría" value={child} onChange={e=>{clear();setChild(e.target.value);setPage(1);}}>
            <option value="">Todas las subcategorías</option>
            {LIBRARY_TAXONOMY[category]?.map(k=><option value={k} key={k}>{SUBCATEGORY_LABELS[k]}</option>)}
          </select>}
          <select aria-label="Visibilidad" value={visibility} onChange={event => { clear(); setVisibility(event.target.value); setPage(1); }}>
            <option value="">Todos los estados</option>
            <option value="published">Publicados ({published.length})</option>
            <option value="hidden">Ocultos ({documents.filter(d=>d.hidden).length})</option>
            <option value="draft">Borradores ({documents.filter(d=>d.draft).length})</option>
          </select>
          {(query || category || visibility) && <button className={styles.textButton} onClick={() => { navigate("list"); }}>Limpiar</button>}
        </div>
        <div className={styles.tools}>
          <button disabled={!filteredDocuments.length} onClick={()=>setSelected(filteredDocuments.map(d=>d.id))}>Seleccionar resultados ({filteredDocuments.length})</button>
          {!!selected.length && <>
            <Bulk {...bulkProps}/>
            <button onClick={()=>downloadCatalog(documents.filter(doc=>selected.includes(doc.id)))}>Exportar selección JSON</button>
            {canManageRecommendation && <button onClick={()=>{
              if(selected.length>12 || selected.some(id=>!published.some(d=>d.id===id))) {
                setError("Selecciona hasta 12 documentos publicados.");
                return;
              }
              setRecommendIds([...selected]);
              navigate("recommendations");
            }}>Añadir a recomendación</button>}
          </>}
        </div>
        {loading ? <p className={styles.centerMessage}>Cargando catálogo…</p> : (
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Título</th><th>Categoría</th><th>Año</th><th>Acciones</th></tr></thead>
              <tbody>
                {filteredDocuments.slice(offset, offset + 12).map((document) => (
                  <tr key={document.id}>
                    <td>{selectDoc(document.id,document.title)}<a href={document.url} target="_blank" rel="noreferrer"><strong>{document.title}</strong></a><small>{document.id}{document.municipalityKey !== "no aplica" && ` · ${document.municipality}`}</small></td>
                    <td>{CATEGORY_LABELS[document.categoryKey] || document.categoryKey}<small>{SUBCATEGORY_LABELS[document.subcategory] || document.subcategory}</small></td>
                    <td>{document.year}<small className={document.hidden ? styles.hiddenBadge : undefined}>{document.draft ? "Borrador" : document.hidden ? "Oculto" : "Publicado"}</small></td>
                    <td><div className={styles.rowActions}>
                      <button type="button" onClick={() => setConfirmation({
                        title: "¿Editar este documento?", description: `“${document.title}”. Podrás revisar los cambios antes de guardarlos.`,
                        confirmLabel: "Editar", action: () => startEdit(document)
                      })}>Editar</button>
                      <button type="button" onClick={() => askVisibility(document)}>{document.hidden || document.draft ? "Publicar" : "Ocultar"}</button>
                      <button type="button" className={styles.deleteButton} onClick={() => remove(document)}>Eliminar</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredDocuments.length && <p className={styles.centerMessage}>No hay documentos que coincidan con la búsqueda.</p>}
          </div>
        )}
        {!loading && filteredDocuments.length > 0 && <div className={styles.pager}>
          <span aria-live="polite">{offset + 1}–{Math.min(offset + 12, filteredDocuments.length)} de {filteredDocuments.length}</span>
          <button className={styles.secondaryButton} disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>Anterior</button>
          <button className={styles.secondaryButton} disabled={currentPage === pageCount} onClick={() => goToPage(currentPage + 1)}>Siguiente</button>
        </div>}
      </section>}

      <ActionConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title}
        description={confirmation?.description}
        checkLabel={confirmation?.checkLabel}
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
