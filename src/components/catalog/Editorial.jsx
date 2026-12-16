"use client";

import { useMemo, useState } from "react";
import { API_URL, authRequest } from "@/lib/authApi";
import { normalizeText } from "@/utils/normalizeText";
import s from "./CatalogManager.module.css";

export function status(doc) {
  return doc.draft ? "draft" : doc.hidden ? "hidden" : "published";
}

export function Dashboard({ catalog, navigate }) {
  const { documents, categories, users, monthly, views, favorites, trash } = catalog;
  const byId = new Map(documents.map(d => [d.id,d]));
  const metrics = [
    ["Documentos", documents.length, "list"],
    ["Publicados", documents.filter(d => status(d)==="published").length, "published"],
    ["Borradores", documents.filter(d=>d.draft).length, "draft"],
    ["Ocultos", documents.filter(d=>d.hidden).length, "hidden"],
    ["Categorías", Object.keys(categories).length, "taxonomy"],
    ["Sin portada", documents.filter(d=>!d.coverSrc).length, "quality"],
    ["Papelera", trash.length, "trash"],
    ["Consultas del mes", monthly], ["Usuarios", users]
  ];
  return <>
    <div className={s.metrics}>{metrics.map(([label,value,to])=> {
      const content = <><span>{label}</span><strong>{value}</strong></>;
      return to ? <button key={label} onClick={()=>navigate(to)}>{content}</button> : <div key={label}>{content}</div>;
    })}</div>
    <div className={s.columns}>
      {[[views,"Más consultados"], [favorites,"Más guardados"]].map(([rows,title])=>
        <section className={s.editorCard} key={title}><h2>{title}</h2>
          {!rows.length && <p>Aún no hay actividad.</p>}
          {rows.map(({document_id:id,total})=><div className={s.line} key={id}>
            <span>{byId.get(id)?.title || id}</span><strong>{total}</strong>
            <meter aria-label={title} max={rows[0].total} value={total}/>
          </div>)}
        </section>)}
    </div>
    <section className={s.editorCard}><h2>Últimos cambios</h2>
      {[...documents].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5).map(doc=>
        <div className={s.line} key={doc.id}><span>{doc.title}</span>{new Date(doc.updatedAt).toLocaleString("es-MX")}</div>)}
    </section>
  </>;
}

export function Tree({ catalog, show }) {
  return <section className={s.editorCard}><h2>Mapa del catálogo</h2>
    {Object.entries(catalog.categories).map(([key,label])=>{
      const docs = catalog.documents.filter(d=>d.categoryKey===key);
      return <details key={key} className={s.branch}><summary>{label} · {docs.length}</summary>
        {catalog.taxonomy[key].map(child=><button className={s.textButton} key={child} onClick={()=>show(key,child)}>
          ↳ {catalog.subcategories[child]} · {docs.filter(d=>d.subcategory===child).length}
        </button>)}
      </details>;
    })}
  </section>;
}

export function Quality({ catalog, edit, refresh }) {
  const [filter,setFilter] = useState("");
  const rows = useMemo(()=>{
    const counts = new Map();
    const keys = d=>[normalizeText(d.title),d.pdfSrc].filter(Boolean);
    catalog.documents.forEach(d=>keys(d).forEach(k=>counts.set(k,(counts.get(k)||0)+1)));
    return catalog.documents.map(doc=>{
      const issues = [];
      if(keys(doc).some(k=>counts.get(k)>1)) issues.push("Posible duplicado");
      if(!doc.coverSrc) issues.push("Sin portada");
      if(!catalog.taxonomy[doc.categoryKey]?.includes(doc.subcategory)) issues.push("Clasificación inválida");
      if(doc.verification && doc.verification!=="PDF válido") issues.push("Revisar PDF");
      if(!doc.checkedAt) issues.push("Pendiente");
      return {doc,issues};
    });
  },[catalog]);
  const filtered = rows.filter(r=>filter ? r.issues.includes(filter) : r.issues.length);
  return <section className={s.editorCard}><h2>Calidad del catálogo · {filtered.length}</h2>
    <p>Comprobación diaria de la cabecera PDF. Los dominios externos requieren revisión manual. {rows.filter(r=>r.doc.checkedAt).length} de {rows.length} revisados.</p>
    <div className={s.tools}>
      <select aria-label="Incidencia" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Todas las incidencias</option>
        {["Revisar PDF","Posible duplicado","Sin portada","Clasificación inválida","Pendiente"].map(k=><option key={k}>{k}</option>)}
      </select><button onClick={refresh}>Actualizar resultados</button>
    </div>
    {filtered.map(({doc,issues})=><div key={doc.id} className={s.line}>
      <span>{doc.title}<small>{issues.join(" · ")} {doc.verification} {doc.checkedAt && new Date(doc.checkedAt).toLocaleDateString("es-MX")}</small></span>
      <button className={s.textButton} onClick={()=>edit(doc)}>Revisar</button>
    </div>)}
  </section>;
}

export function Excel({ confirm, run, setError }) {
  const [report,setReport] = useState(null);
  const [busy,setBusy] = useState(false);
  async function validate(event) {
    const file = event.target.files[0];
    if(!file) return;
    event.target.value="";
    setReport(null);
    setBusy(true);
    const body = new FormData();
    body.append("file",file);
    const send = ()=>authRequest("/editor/excel",{method:"POST",body});
    try {
      const result = await send();
      setReport(result);
      if(!result.errors.length) confirm({
        title:"¿Crear "+result.valid+" borradores?",
        description:file.name+" · No se publicarán automáticamente.",
        confirmLabel:"Importar Excel",
        action:()=>run(async()=>{
          body.set("confirm","yes");
          const saved = await send();
          setReport(saved);
          if(saved.errors.length) throw new Error("El catálogo cambió. Revisa las filas.");
          return saved.valid+" borradores agregados.";
        })
      });
    } catch(err){setError(err.message);}
    finally {setBusy(false);}
  }
  return <section className={s.editorCard}>
    <h2>Intercambio con Excel</h2>
    <p>Descarga la plantilla y usa la segunda hoja para consultar las clasificaciones. Solo se agregan registros nuevos con enlaces HTTP o HTTPS. Máximo 1,000 filas y 5 MB.</p>
    <div className={s.tools}>
      <a href={API_URL+"/editor/excel?template=1"}>Plantilla .xlsx</a>
      <a href={API_URL+"/editor/excel"}>Exportar catálogo</a>
      <label>Validar Excel <input type="file" accept=".xlsx" disabled={busy} onChange={validate}/></label>
    </div>
    {busy && <p>Validando…</p>}
    {report && <div role="status"><p>{report.valid} filas válidas · {report.errors.length} errores</p>
      {report.errors.map(e=><p key={e}>{e}</p>)}</div>}
  </section>;
}

export function Bulk({ catalog, ids, restore=false, run, confirm, clear }) {
  const [action,setAction] = useState(restore?"restore":"");
  const [category,setCategory] = useState("");
  const [sub,setSub] = useState("");
  const [town,setTown] = useState("");
  const actions = {published:"Publicar", hidden:"Ocultar", draft:"Pasar a borrador", classify:"Reclasificar", municipality:"Asignar municipio", trash:"Enviar a papelera"};
  function review(event) {
    event.preventDefault();
    const label = restore ? "Restaurar como borrador" : actions[action];
    const detail = action==="municipality" ? town : (action==="classify" || restore) && category ?
      catalog.categories[category]+" / "+catalog.subcategories[sub] : "";
    confirm({
      title:label+" · "+ids.length+" documento(s)",
      description:"Se aplicará a toda la selección. "+detail,
      variant:action==="trash"?"danger":"gold",
      checkLabel:"Confirmo el cambio en los documentos seleccionados.",
      confirmLabel:label,
      action:()=>run(async()=>{
        const result = await authRequest("/editor/bulk",{method:"POST",body:JSON.stringify({ids,action,category,sub,town})});
        clear();
        return "Documentos actualizados: "+result.count;
      })
    });
  }
  return <form className={s.tools} onSubmit={review}>
    <strong>{ids.length} seleccionados</strong>
    {!restore && <select required aria-label="Acción masiva" value={action} onChange={e=>setAction(e.target.value)}>
      <option value="">Elige una acción</option>
      {Object.entries(actions).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select>}
    {(action==="classify" || restore) && <>
      <select required={!restore} aria-label="Categoría de destino" value={category} onChange={e=>{setCategory(e.target.value);setSub("");}}>
        <option value="">{restore?"Conservar clasificación":"Categoría"}</option>
        {Object.entries(catalog.categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
      {category && <select required aria-label="Subcategoría de destino" value={sub} onChange={e=>setSub(e.target.value)}>
        <option value="">Subcategoría</option>
        {catalog.taxonomy[category].map(k=><option key={k} value={k}>{catalog.subcategories[k]}</option>)}
      </select>}
    </>}
    {action==="municipality" && <select required aria-label="Municipio de destino" value={town} onChange={e=>setTown(e.target.value)}>
      <option value="">Municipio</option>
      {[...new Set(["No Aplica",...catalog.municipalities])].map(k=><option key={k}>{k}</option>)}
    </select>}
    <button>{restore?"Restaurar como borrador":"Revisar cambios"}</button>
    <button type="button" onClick={clear}>Cancelar</button>
  </form>;
}
