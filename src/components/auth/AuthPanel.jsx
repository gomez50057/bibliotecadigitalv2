"use client";

import { useEffect, useState } from "react";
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

export default function AuthPanel({ mode = "login", onModeChange, onClose }) {
  const { login, register, forgotPassword, resetPassword } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", token: "" });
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
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "login") {
        await login({ email: form.email, password: form.password });
        onClose();
      } else if (mode === "register") {
        await register({ name: form.name, email: form.email, password: form.password });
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
      <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">×</button>
        <span className={styles.eyebrow}>Biblioteca Digital de Planeación</span>
        <h2 id="auth-title">{titles[mode]}</h2>
        <p className={styles.intro}>Guarda documentos de planeación y consúltalos desde cualquier dispositivo.</p>

        {mode === "login" || mode === "register" ? (
          <div className={styles.tabs} role="tablist" aria-label="Cuenta">
            <button type="button" className={mode === "login" ? styles.tabActive : ""} onClick={() => onModeChange("login")}>Iniciar sesión</button>
            <button type="button" className={mode === "register" ? styles.tabActive : ""} onClick={() => onModeChange("register")}>Registrarme</button>
          </div>
        ) : null}

        <form onSubmit={submit} className={styles.form}>
          {mode === "register" && <label>Nombre<input required minLength={2} value={form.name} onChange={update("name")} autoComplete="name" /></label>}
          {mode !== "reset" && <label>Correo electrónico<input required type="email" value={form.email} onChange={update("email")} autoComplete="email" /></label>}
          {mode !== "forgot" && <label>{mode === "reset" ? "Nueva contraseña" : "Contraseña"}<input required minLength={8} type="password" value={form.password} onChange={update("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>}
          <button className={styles.submit} type="submit" disabled={busy}>{busy ? "Procesando…" : mode === "forgot" ? "Enviar instrucciones" : mode === "reset" ? "Actualizar contraseña" : mode === "register" ? "Crear cuenta" : "Entrar"}</button>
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
