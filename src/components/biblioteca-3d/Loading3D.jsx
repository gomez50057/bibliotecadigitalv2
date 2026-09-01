import BibliotecaDigitalLogo from "@/components/brand/BibliotecaDigitalLogo";
import styles from "./BibliotecaDigital3D.module.css";

export default function Loading3D() {
  return (
    <div className={styles.loader} role="status" aria-label="Preparando sala digital">
      <BibliotecaDigitalLogo compact />
      <span className={styles.loaderMessage}>Preparando la sala virtual…</span>
    </div>
  );
}
