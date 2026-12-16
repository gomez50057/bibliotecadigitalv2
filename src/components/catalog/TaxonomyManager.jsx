import { useRef, useState } from "react";
import { normalizeText } from "@/utils/normalizeText";

const NONE = "inexistente";
import { authRequest } from "@/lib/authApi";
import styles from "./CatalogManager.module.css";
import LabelManager from "./LabelManager";

export default function TaxonomyManager({ catalog, reload, setConfirmation, setSaving, setError, setMessage }) {
  const [category, setCategory] = useState("");
  const [manage, setManage] = useState(false);
  const [label, setLabel] = useState("");
  const [selected, setSelected] = useState([]);
  const [pending, setPending] = useState({});
  const [name, setName] = useState("");
  const input = useRef(null);
  const options = { ...catalog.subcategories, ...pending };
  const exclusive = selected.includes(NONE);
  const used = new Set(catalog.documents.filter(doc => doc.categoryKey === category).map(doc => doc.subcategory));
  const locked = [...used].some(key => key !== NONE);

  function toggle(key, checked) {
    setError("");
    if (!checked) setSelected(selected.filter(id => id !== key));
    else if (key === NONE) {
      setSelected([NONE]);
      setName("");
    } else if (!exclusive) setSelected([...selected, key]);
  }

  function add() {
    if (exclusive) return;
    const value = name.trim().replace(/\s+/g, " ");
    if (!value) return input.current.focus();
    const key = Object.keys(options).find(id => normalizeText(options[id]) === normalizeText(value));
    if (key) {
      setError("Esa subcategoría ya existe. Selecciónala en la lista.");
      input.current.select();
      return;
    }
    const id = "+" + value;
    setPending({ ...pending, [id]: value });
    toggle(id, true);
    setName("");
    input.current.focus();
  }

  function resetNew() {
    setPending({});
    setName("");
  }

  function choose(code) {
    setCategory(code);
    setSelected(catalog.taxonomy[code] || []);
    setLabel("");
    resetNew();
    setError("");
    setMessage("");
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!category && !label.trim()) return setError("Escribe un nombre para la categoría.");
    if (name.trim()) return setError("Pulsa Agregar para incluir la nueva subcategoría o borra el texto.");
    if (!selected.length) return setError("Selecciona o crea al menos una subcategoría.");
    const existing = selected.filter(key => !pending[key]);
    const additions = selected.filter(key => pending[key]).map(key => pending[key]);
    setConfirmation({
      title: category ? "¿Actualizar las subcategorías?" : "¿Crear esta categoría?",
      description: [catalog.categories[category] || label.trim(), [...existing.map(key => catalog.subcategories[key]), ...additions].join(", ")].join(" · "),
      confirmLabel: category ? "Guardar cambios" : "Crear categoría",
      action: async () => {
        setSaving(true);
        try {
          const result = await authRequest("/taxonomy", {
            method: "POST", body: JSON.stringify({ category, label, existing, new: additions })
          });
          const updated = await reload();
          if (!updated) return;
          setCategory(result.category);
          setSelected(updated.taxonomy[result.category]);
          resetNew();
          setMessage(category ? "Subcategorías actualizadas." : "Categoría creada. Ya puedes usarla en un documento.");
        } catch (error) {
          setError(error.message);
        } finally {
          setSaving(false);
        }
      }
    });
  }

  return <section className={styles.editorCard}>
    <div className={styles.cardHeading}>
      <h2>Categorías y subcategorías</h2>
      <button type="button" className={styles.secondaryButton} onClick={() => { choose(""); setManage(!manage); }}>
        {manage ? "← Crear y vincular" : "Editar o eliminar etiquetas"}
      </button>
    </div>
    {manage ? <LabelManager catalog={catalog} reload={reload} setConfirmation={setConfirmation}
      setSaving={setSaving} setError={setError} setMessage={setMessage} onClose={() => setManage(false)} /> : <>
    <p className={styles.editorHint}>Define qué opciones aparecerán al elegir cada categoría. Puedes reutilizar una subcategoría en varias categorías.</p>
    <form className={styles.form} onSubmit={submit}>
      <label>Categoría
        <select value={category} onChange={event => choose(event.target.value)}>
          <option value="">＋ Crear nueva categoría</option>
          {Object.entries(catalog.categories).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {!category && <label>Nombre de la categoría
        <input required maxLength={50} value={label} placeholder="Ej. Estudios" onChange={event => setLabel(event.target.value)} />
      </label>}
      <fieldset className={styles.choices}>
        <legend>Subcategorías disponibles</legend>
        {Object.entries(options).map(([key, title]) =>
          <label key={key}>
            <input type="checkbox" checked={selected.includes(key)}
              disabled={used.has(key) || (key === NONE ? locked : exclusive)}
              onChange={event => toggle(key, event.target.checked)} />
            {title}{used.has(key) && " (en uso)"}
            {pending[key] && <small className={styles.newBadge}>Nueva</small>}
          </label>)}
      </fieldset>
      <div className={styles.fieldWide}>
        <div role="status" className={styles.choiceHint}>
          {used.has(NONE) ? "«Sin subcategoría» está en uso. Primero debes reclasificar los documentos asociados para poder desmarcarla."
            : exclusive ? "Desmarca primero «Sin subcategoría» para seleccionar otras opciones o agregar una nueva."
            : locked ? "Las opciones en uso están protegidas. Para elegir «Sin subcategoría», primero debes reclasificar los documentos asociados."
            : "Si eliges «Sin subcategoría», se desmarcarán las demás opciones."}
        </div>
        <label htmlFor="new-subcategory">Nueva subcategoría</label>
        <div className={styles.addChoice}>
          <input id="new-subcategory" ref={input} disabled={exclusive} value={name} maxLength={50}
            placeholder="Ej. Intermunicipales" onChange={event => setName(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                add();
              }
            }} />
          <button type="button" className={styles.secondaryButton} disabled={exclusive || !name.trim()} onClick={add}>＋ Agregar</button>
        </div>
        <small className={styles.fieldHint}>Pulsa Enter o Agregar. Las opciones marcadas se guardan al confirmar la categoría.</small>
      </div>
      <div className={styles.formActions}>
        <button className={styles.primaryButton}>{category ? "Guardar cambios" : "Crear categoría"}</button>
        <button type="button" className={styles.secondaryButton} onClick={() => choose(category)}>Restablecer</button>
      </div>
    </form>
    </>}
  </section>;
}
