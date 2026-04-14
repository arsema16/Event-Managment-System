import { useState } from "react";
import Login from "./Login";
import UserDashboard from "./UserDashboard";
import AdminDashboard from "./AdminDashboard";

function parseRole(token: string): string {
  try { return JSON.parse(atob(token.split(".")[1])).role ?? "user"; }
  catch { return "user"; }
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const role = token ? parseRole(token) : null;

  const handleLogout = () => { localStorage.removeItem("token"); setToken(null); };

  if (!token) {
    return <Login onLogin={(t) => { localStorage.setItem("token", t); setToken(t); }} />;
  }

  if (role === "admin") {
    return <AdminDashboard onLogout={handleLogout} />;
  }

  return <UserDashboard onLogout={handleLogout} />;
}
