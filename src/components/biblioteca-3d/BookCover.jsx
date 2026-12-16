import { useState } from "react";
import BibliotecaDigitalLogo from "@/components/brand/BibliotecaDigitalLogo";
import styles from "./BookCover.module.css";

export const CITIZEN_COVER = "/img/participacion-ciudadana.png";
const citizenEdition = ["#763521", "center", styles.citizen];

// Color de la encuadernación, posición y lámina opcional del grabado.
const editions = {
  planes: ["#102b49", "0% 0%"],
  programas: ["#741934", "100% 0%"],
  guias: ["#20483b", "0% 48.5%"],
  atlas: ["#13515d", "100% 48.5%"],
  informes: ["#58344e", "center 2%", styles.generic],
  reglamentos: ["#543927", "center 90%", styles.generic]
};

export default function BookCover({ item, thumbnail = false }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const citizen = item.coverSrc === CITIZEN_COVER;
  const [color, engraving, sheet = ""] = citizen
    ? citizenEdition
    : editions[item.categoryKey] ?? [item.colorVariant, "100% 48.5%"];
  const custom = !citizen && item.coverUrl && failedUrl !== item.coverUrl;
  const period = item.title.match(/\b\d{4}\s*[-–]\s*\d{4}$/)?.[0];
  const title = period ? item.title.slice(0, -period.length).trim() : item.title;
  const year = period || (!/\b\d{4}\b/.test(title) && item.year !== "Sin año" ? item.year : "");
  const size = Math.min(8.1, 54 / Math.sqrt(title.length || 1));

  return (
    <span className={styles.book} aria-hidden="true"
      style={{ "--binding": color, "--engraving": engraving, "--title": size + "cqw" }}>
      {custom ? (
        <img className={styles.image} src={item.coverUrl} alt="" loading={thumbnail ? "lazy" : "eager"}
          onError={() => setFailedUrl(item.coverUrl)} />
      ) : (
        <span className={styles.face}>
          <BibliotecaDigitalLogo compact className={styles.brand} />
          <span className={styles.lettering}>
            <span className={styles.series}>{citizen ? "Participación ciudadana" : item.categoryLabel}</span>
            <span className={styles.title}>{title}</span>
            {year && <span className={styles.year}>{year}</span>}
          </span>
          <span className={`${styles.engraving} ${sheet}`} />
        </span>
      )}
    </span>
  );
}
