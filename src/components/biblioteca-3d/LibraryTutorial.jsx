import { useEffect, useRef } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./LibraryTutorial.css";
import styles from "./BibliotecaDigital3D.module.css";

const preference = "biblioteca:tutorial:oculto";
const steps = [
  ["#tutorial", "Conoce la Biblioteca Digital", "Aprende a encontrar, consultar y guardar documentos de planeación. Puedes repetir este recorrido desde el botón Tutorial."],
  ["." + styles.modeDropdown, "Elige cómo explorar", "Librero organiza los libros en repisas. Portadas muestra una cuadrícula de carátulas. Lista permite comparar títulos, categorías y años."],
  ["." + styles.searchBox, "Busca por título", "Escribe una o varias palabras, por ejemplo, «Pachuca». La búsqueda por título ignora los demás filtros. Borra el texto para volver a usarlos."],
  ["." + styles.selectRow, "Combina los filtros", "Elige municipio, categoría, subcategoría y año para acotar los resultados. También puedes ordenar por fecha o título."],
  ["#coleccion", "Explora por categoría", "Selecciona una categoría y después una subcategoría. En pantallas pequeñas, desliza la barra hacia los lados para ver más opciones."],
  ["." + styles.pagination, "Consulta los documentos", "Usa las flechas para cambiar de página. Selecciona un libro o título para abrir su ficha, ver el PDF, descargarlo o compartir el enlace."],
  ["#favoritos", "Crea tu colección", "Inicia sesión y pulsa «Guardar en favoritos» en la ficha de un documento. En Favoritos encontrarás tu selección desde cualquier dispositivo."],
  ["#document-insights-title", "Descubre más lecturas", "En Más consultados encontrarás los documentos más vistos. Recomendación del mes reúne la selección del equipo editorial."]
].map(([element, title, description]) => ({ element, popover: { title, description } }));

function isHidden() {
  try {
    return localStorage.getItem(preference) === "1";
  } catch {
    return false;
  }
}

function renderControls({ wrapper, footer, closeButton }) {
  closeButton.textContent = "Omitir";
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = isHidden();
  checkbox.onchange = () => {
    try {
      if (checkbox.checked) localStorage.setItem(preference, "1");
      else localStorage.removeItem(preference);
    } catch {
      checkbox.checked = false;
      label.lastChild.textContent = "El navegador no permite guardar esta opción";
    }
  };
  label.append(checkbox, "No volver a mostrar");
  wrapper.insertBefore(label, footer);
}

export default function LibraryTutorial() {
  const tour = useRef(null);

  useEffect(() => {
    const instance = driver({
      steps,
      popoverClass: "library-tour",
      overlayColor: "#101c2c",
      overlayOpacity: 0.62,
      overlayClickBehavior: "none",
      disableActiveInteraction: true,
      animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      stageRadius: 12,
      stagePadding: 5,
      showProgress: true,
      progressText: "{{current}} de {{total}}",
      nextBtnText: "Siguiente",
      prevBtnText: "Anterior",
      doneBtnText: "Finalizar",
      closeBtnLabel: "Omitir",
      onPopoverRender: renderControls
    });
    tour.current = instance;
    const url = new URL(window.location.href);
    if (!isHidden() && !url.searchParams.has("doc") && !url.searchParams.has("reset") && !url.hash) {
      instance.drive();
    }
    return () => {
      instance.destroy();
      tour.current = null;
    };
  }, []);

  return (
    <button id="tutorial" type="button" className={styles.accountButton} onClick={() => tour.current?.drive()}>
      Tutorial
    </button>
  );
}
