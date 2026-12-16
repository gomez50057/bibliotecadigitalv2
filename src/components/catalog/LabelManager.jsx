import { useState } from "react";
import { authRequest } from "@/lib/authApi";
import styles from "./CatalogManager.module.css";

export default function LabelManager({ catalog, reload, setConfirmation, setSaving, setError, setMessage, onClose }) {
  const { taxonomy, categories, subcategories, documents } = catalog;
  const [scope, setScope] = useState("");
  const [sub, setSub] = useState("");
  const [action, setAction] = useState("rename");
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const code = sub || scope;
  const original = sub ? subcategories[sub] : categories[scope];
  const children = taxonomy[scope] || [];
  const rename = action === "rename";
  const affected = documents.filter(doc => doc.categoryKey === scope && (!sub || doc.subcategory === sub));
  const destinations = sub ? children.filter(key => key !== sub) : Object.keys(categories).filter(key =>
    key !== scope && taxonomy[key].includes("inexistente") === children.includes("inexistente"));
  const labels = sub ? subcategories : categories;
  const needsTarget = affected.length > 0;
  const blocked = sub ? children.length === 1 : Object.keys(categories).length === 1;

  function choose(category, child = "") {
    setScope(category);
    setSub(child);
    setLabel(child ? subcategories[child] : categories[category] || "");
    setAction("rename");
    setTarget("");
    setError("");
    setMessage("");
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const summary = target ? `Destino: ${labels[target]}. Se moverán los ${affected.length} documentos y se eliminará la etiqueta de origen en esta sección.` : "Se eliminará esta etiqueta sin documentos.";
    setConfirmation({
      title: `${categories[scope]} · ¿${rename ? "Renombrar" : "Eliminar"} «${original}»?`,
      description: rename ? `Nuevo nombre: «${label.trim()}». Se aplicará a los ${affected.length} documentos de esta sección.` : summary,
      variant: rename ? "gold" : "danger",
      checkLabel: rename ? undefined : `Confirmo la operación sobre ${affected.length} documentos. Esta acción no se puede deshacer desde el panel.`,
      confirmLabel: rename ? "Guardar nombre" : target ? "Mover y eliminar" : "Eliminar",
      action: async () => {
        setSaving(true);
        try {
          const result = await authRequest("/taxonomy/change", {
            method: "POST", body: JSON.stringify({
              kind: sub ? "subcategory" : "category", code, original, action, scope, label, target,
              children: [...children].sort(), ids: affected.map(doc => doc.id).sort()
            })
          });
          if (await reload()) {
            choose("");
            setMessage(rename ? "Nombre actualizado." : `Clasificación actualizada. Documentos reasignados: ${result.moved}.`);
          }
        } catch (error) {
          setError(error.message);
        } finally {
          setSaving(false);
        }
      }
    });
  }

  return <form className={styles.form} onSubmit={submit}>
    <label>Categoría de origen
      <select required value={scope} onChange={event => choose(event.target.value)}>
        <option value="">Selecciona una categoría</option>
        {Object.entries(categories).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    <label>Alcance del cambio
      <select disabled={!scope} value={sub} onChange={event => choose(scope, event.target.value)}>
        <option value="">Toda la categoría y sus documentos</option>
        {children.filter(key => key !== "inexistente").map(key => <option key={key} value={key}>Solo {subcategories[key]}</option>)}
      </select>
    </label>
    {scope && <>
      <label>Acción
        <select value={action} onChange={event => { setAction(event.target.value); setTarget(""); }}>
          <option value="rename">Editar nombre</option>
          <option value="delete">Eliminar y reasignar si hay documentos</option>
        </select>
      </label>
      {rename ? <label>Nuevo nombre<input required maxLength={100} value={label} onChange={event => setLabel(event.target.value)} /></label>
        : needsTarget && <label>{sub ? "Subcategoría de destino" : "Categoría de destino"}
          <select required value={target} onChange={event => setTarget(event.target.value)}>
            <option value="">Selecciona un destino</option>
            {destinations.map(key => <option key={key} value={key}>{labels[key]}</option>)}
          </select>
        </label>}
      <div role="status" className={`${styles.choiceHint} ${styles.fieldWide}`}>
        <strong>{categories[scope]}{sub && " / " + original} · {affected.length} documentos asociados · {affected.filter(doc => doc.hidden).length} ocultos</strong>
        <p>{sub ? "Solo se modificarán los documentos de esta subcategoría dentro de la categoría elegida. Las demás categorías conservarán su clasificación." :
          "El cambio abarca toda la categoría. Se conservarán las subcategorías de sus documentos."}</p>
        {!rename && needsTarget && <p>No pueden quedar documentos sin clasificar. Elige un único destino para todos los documentos de esta sección.</p>}
        {!rename && !sub && needsTarget && <p>El destino incorporará las subcategorías de origen. Solo se muestran categorías compatibles con la regla «Sin subcategoría».</p>}
        {!rename && blocked && <p>{sub ? "Agrega otra subcategoría en esta sección antes de continuar." : "Debe quedar al menos una categoría."}</p>}
        {!rename && !blocked && needsTarget && !destinations.length && <p>Primero crea un destino compatible.</p>}
      </div>
      <div className={styles.formActions}>
        <button className={styles.primaryButton} disabled={rename ? !label.trim() || label.trim() === original : blocked || (needsTarget && !target)}>
          {rename ? "Guardar nombre" : "Revisar cambios"}
        </button>
        <button type="button" className={styles.secondaryButton} onClick={onClose}>Cancelar</button>
      </div>
    </>}
  </form>;
}
