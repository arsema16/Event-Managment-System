import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import API from "./api";
import { Ctx, homeFor, useAuth, type AuthCtx, type AuthUser, type Role } from "./authContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(!!localStorage.getItem("token"));

  const refresh = useCallback(async () => {
    if (!localStorage.getItem("token")) { setUser(null); setLoading(false); return; }
    try { setUser((await API.get("/auth/me")).data); }
    catch { localStorage.removeItem("token"); setUser(null); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const login: AuthCtx["login"] = async (email, password) => {
    const { data } = await API.post("/auth/login", { email, password });
    localStorage.setItem("token", data.token); setUser(data.user); return data.user;
  };
  const register: AuthCtx["register"] = async (payload) => {
    const { data } = await API.post("/auth/register", payload);
    localStorage.setItem("token", data.token); setUser(data.user); return data.user;
  };
  const logout = () => { localStorage.removeItem("token"); setUser(null); };

  const value = useMemo(() => ({ user, loading, login, register, logout, refresh }), [user, loading, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Gate a route by role. Unauthenticated users go to /login and come back afterwards. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="p-10 text-ink-muted">Loading…</div>;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}
