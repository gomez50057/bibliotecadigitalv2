"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authRequest } from "@/lib/authApi";

const AuthContext = createContext(null);

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authRequest("/auth/me")
      .then((session) => {
        setUser(session.user);
        if (!session.user) return null;
        return authRequest("/favorites");
      })
      .then((saved) => saved && setFavorites(saved.favorites || []))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (credentials) => {
    const result = await authRequest("/auth/login", { method: "POST", body: JSON.stringify(credentials) });
    setUser(result.user);
    const saved = await authRequest("/favorites");
    setFavorites(saved.favorites || []);
    return result.user;
  };

  const register = async (details) => {
    const result = await authRequest("/auth/register", { method: "POST", body: JSON.stringify(details) });
    setUser(result.user);
    setFavorites([]);
    return result.user;
  };

  const logout = async () => {
    await authRequest("/auth/logout", { method: "POST", body: "{}" });
    setUser(null);
    setFavorites([]);
  };

  const forgotPassword = (email) => authRequest("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
  const resetPassword = (token, password) => authRequest("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });

  const toggleFavorite = async (document) => {
    if (!user) {
      const error = new Error("Inicia sesión para guardar favoritos.");
      error.code = "AUTH_REQUIRED";
      throw error;
    }
    const favorite = favorites.some((item) => item.id === document.id);
    if (favorite) {
      await authRequest(`/favorites/${encodeURIComponent(document.id)}`, { method: "DELETE" });
      setFavorites((current) => current.filter((item) => item.id !== document.id));
      return false;
    }
    const result = await authRequest("/favorites", {
      method: "POST",
      body: JSON.stringify({
        id: document.id,
        title: document.title,
        categoryKey: document.categoryKey,
        subcategory: document.subcategory,
        year: document.year,
        url: document.url
      })
    });
    setFavorites((current) => [result.favorite, ...current]);
    return true;
  };

  const value = useMemo(() => ({
    user,
    favorites,
    loading,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    toggleFavorite,
    isFavorite: (id) => favorites.some((item) => item.id === id)
  }), [user, favorites, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}
