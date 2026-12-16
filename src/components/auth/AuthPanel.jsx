"use client";

import { useEffect, useState } from "react";
import { MUNICIPALITY_GROUPS, OCCUPATION_GROUPS } from "@/config/registrationOptions";
import { useAuth } from "./AuthProvider";
import styles from "./AuthPanel.module.css";

const titles = { login: "Inicia sesión", register: "Crea tu cuenta", forgot: "Recupera tu contraseña", reset: "Crea una nueva contraseña" };

function getResetTokenFromLocation() {
  const queryToken = new URLSearchParams(window.location.search).get("reset");
  const hashToken = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("reset");
  return hashToken || queryToken || "";
}

function clearResetTokenFromLocation() {
  const url = new URL(window.location.href);
  url.searchParams.delete("reset");
  url.hash = "";
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
}

export function PasswordInput({ value, onChange, autoComplete, ...inputProps }) {
  const [visible, setVisible] = useState(false);

  return (
    <span className={styles.passwordInputWrap}>
      <input {...inputProps} type={visible ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} />
      <button
        type="button"
        className={styles.passwordToggle}
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
          {!visible && <path d="m4 4 16 16" />}
        </svg>
        <span>{visible ? "Ocultar" : "Mostrar"}</span>
      </button>
    </span>
  );
}

export default function AuthPanel({ mode = "login", onModeChange, onClose }) {
  const { login, register, forgotPassword, resetPassword } = useAuth();
  const [form, setForm] = useState({
    firstName: "",
    paternalSurname: "",
    maternalSurname: "",
    municipality: "",
    occupation: "",
    birthDate: "",
    email: "",
    password: "",
    confirmPassword: "",
    token: ""
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasResetToken, setHasResetToken] = useState(false);

  useEffect(() => {
    if (mode !== "reset") return;
    const token = getResetTokenFromLocation();
    if (!token) {
      setError("Abre el enlace seguro que recibiste por correo para cambiar tu contraseña.");
      return;
    }
    setForm((current) => ({ ...current, token }));
    setHasResetToken(true);
    clearResetTokenFromLocation();
  }, [mode]);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    if (mode === "register" && form.password !== form.confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "login") {
        await login({ email: form.email, password: form.password });
        onClose();
      } else if (mode === "register") {
        await register({
          firstName: form.firstName,
          paternalSurname: form.paternalSurname,
          maternalSurname: form.maternalSurname,
          municipality: form.municipality,
          occupation: form.occupation,
          birthDate: form.birthDate,
          email: form.email,
          password: form.password,
          passwordConfirmation: form.confirmPassword
        });
        onClose();
      } else if (mode === "forgot") {
        const result = await forgotPassword(form.email);
        setMessage(result.message);
      } else {
        if (!form.token || !hasResetToken) {
          throw new Error("Abre el enlace seguro que recibiste por correo para cambiar tu contraseña.");
        }
        const result = await resetPassword(form.token, form.password);
        setMessage(result.message);
        setForm((current) => ({ ...current, token: "" }));
        setHasResetToken(false);
        onModeChange("login");
      }
    } catch (submissionError) {
      setError(submissionError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.backdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`${styles.panel} ${mode === "register" ? styles.registerPanel : ""}`} role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">×</button>
        <span className={styles.eyebrow}>Biblioteca Digital de Planeación</span>
        <h2 id="auth-title">{titles[mode]}</h2>
        <p className={styles.intro}>
          {mode === "register"
            ? "Guarda documentos de planeación y consúltalos fácilmente desde cualquier dispositivo."
            : "Guarda documentos de planeación y consúltalos desde cualquier dispositivo."}
        </p>

        {mode === "register" && (
          <ul className={styles.benefits}>
            <li>
              <strong>Crea y personaliza tu propia biblioteca</strong>
              <span>Guarda tus documentos de consulta favoritos y accede a ellos fácilmente en cualquier momento sin tener que buscarlos cada vez dentro de la plataforma.</span>
            </li>
            <li>
              <strong>Descubre contenido relevante</strong>
              <span>Conoce los documentos sugeridos y explora las publicaciones más recientes incorporadas a la Biblioteca Digital.</span>
            </li>
            <li>
              <strong>Mantente actualizado</strong>
              <span>Recibe información sobre nuevos documentos, materiales y contenidos disponibles para su consulta.</span>
            </li>
            <li>
              <strong>Personaliza tu experiencia</strong>
              <span>Disfruta de una consulta más organizada, personalizada y adaptada a tus intereses.</span>
            </li>
            <li>
              <strong>Amplía tus fuentes de consulta</strong>
              <span>Explora instrumentos, estudios y publicaciones que contribuyan a enriquecer tus conocimientos.</span>
            </li>
          </ul>
        )}

        {mode === "login" || mode === "register" ? (
          <div className={styles.tabs} role="tablist" aria-label="Cuenta">
            <button type="button" className={mode === "login" ? styles.tabActive : ""} onClick={() => onModeChange("login")}>Iniciar sesión</button>
            <button type="button" className={mode === "register" ? styles.tabActive : ""} onClick={() => onModeChange("register")}>Registrarme</button>
          </div>
        ) : null}

        <form onSubmit={submit} className={styles.form}>
          {mode === "register" && (
            <div className={styles.registerFields}>
              <label className={styles.fullField}>Nombre<input required minLength={2} maxLength={150} value={form.firstName} onChange={update("firstName")} autoComplete="given-name" /></label>
              <label>Apellido paterno<input required minLength={2} maxLength={150} value={form.paternalSurname} onChange={update("paternalSurname")} autoComplete="family-name" /></label>
              <label>Apellido materno<input required minLength={2} maxLength={150} value={form.maternalSurname} onChange={update("maternalSurname")} autoComplete="additional-name" /></label>
              <label>Municipio de origen <small>(opcional)</small>
                <select value={form.municipality} onChange={update("municipality")}>
                  <option value="">Selecciona una opción</option>
                  {MUNICIPALITY_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label>Ocupación <small>(opcional)</small>
                <select value={form.occupation} onChange={update("occupation")}>
                  <option value="">Selecciona una opción</option>
                  {OCCUPATION_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((option) => <option key={option} value={option}>{option}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className={styles.fullField}>Fecha de nacimiento <small>(opcional)</small><input type="date" value={form.birthDate} onChange={update("birthDate")} autoComplete="bday" /></label>
            </div>
          )}
          {mode !== "reset" && <label>Correo electrónico<input required type="email" value={form.email} onChange={update("email")} autoComplete="email" /></label>}
          {mode !== "forgot" && <label>{mode === "reset" ? "Nueva contraseña" : "Contraseña"}<PasswordInput required minLength={8} value={form.password} onChange={update("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>}
          {mode === "register" && (
            <label>Confirma tu contraseña
              <PasswordInput required minLength={8} value={form.confirmPassword} onChange={update("confirmPassword")} autoComplete="new-password" aria-invalid={Boolean(form.confirmPassword) && form.password !== form.confirmPassword} />
              {form.confirmPassword && form.password !== form.confirmPassword && <small className={styles.passwordMismatch}>Las contraseñas no coinciden.</small>}
            </label>
          )}
          <button className={styles.submit} type="submit" disabled={busy || (mode === "register" && (!form.password || form.password !== form.confirmPassword))}>{busy ? "Procesando…" : mode === "forgot" ? "Enviar instrucciones" : mode === "reset" ? "Actualizar contraseña" : mode === "register" ? "Crear cuenta" : "Entrar"}</button>
        </form>

        {error && <p className={styles.error} role="alert">{error}</p>}
        {message && <p className={styles.message} role="status">{message}</p>}
        {mode === "login" && <button type="button" className={styles.link} onClick={() => onModeChange("forgot")}>¿Olvidaste tu contraseña?</button>}
        {mode === "forgot" && <button type="button" className={styles.link} onClick={() => onModeChange("login")}>Volver a iniciar sesión</button>}
        {mode === "reset" && <button type="button" className={styles.link} onClick={() => onModeChange("login")}>Volver a iniciar sesión</button>}
      </section>
    </div>
  );
}
