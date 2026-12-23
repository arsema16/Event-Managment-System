import { createContext, useContext } from "react";

export type Role = "attendee" | "organizer" | "admin";
export interface AuthUser {
  id: string; name: string; email: string; phone?: string | null; role: Role;
  avatarUrl?: string | null; city?: string | null; emailVerified?: boolean;
  orgName?: string | null; kycStatus?: string;
}

export interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (data: { name: string; email: string; password: string; phone?: string; role: "attendee" | "organizer" }) => Promise<AuthUser>;
  logout: () => void;
  refresh: () => Promise<void>;
}
export const Ctx = createContext<AuthCtx | null>(null);

/** Where each role lands after sign-in. */
export const homeFor = (role?: Role) =>
  role === "admin" ? "/admin" : role === "organizer" ? "/organizer" : "/attendee";

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
};
