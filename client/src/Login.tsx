import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import API from "./services/api";
import "./login.css";

const IMAGES = {
  register: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80",
  login:    "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=1200&q=80",
};

export default function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (m: "register" | "login") => {
    setMode(m); setError(""); setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setSuccess("");
    setLoading(true);
    try {
      if (mode === "register") {
        await API.post("/auth/register", { name, email, password, phone });
        setSuccess("✓ Account created! Please sign in.");
        switchMode("login");
        setName(""); setPhone(""); setPassword("");
      } else {
        const res = await API.post("/auth/login", { email, password });
        onLogin(res.data.token);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const isRegister = mode === "register";

  const photoPanel = (
    <motion.div
      key={mode}
      className="auth-photo"
      style={{ backgroundImage: `url(${IMAGES[mode]})` }}
      initial={{ opacity: 0, scale: 1.06 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="auth-photo-overlay" />
      <div className="auth-photo-content">
        <div className="auth-left-badge">
          <span className="auth-badge-dot" />
          {isRegister ? "Join the community" : "Welcome back"}
        </div>
        <h2>
          {isRegister
            ? <><em>Create</em> unforgettable<br />event experiences</>
            : <>Your next great<br /><em>event</em> awaits you</>}
        </h2>
        <p>
          {isRegister
            ? "Join thousands of creators managing events that people love."
            : "Sign back in and pick up right where you left off."}
        </p>
        <div className="auth-left-stats">
          <div><div className="auth-stat-num">12K+</div><div className="auth-stat-label">Events</div></div>
          <div><div className="auth-stat-num">50K+</div><div className="auth-stat-label">Attendees</div></div>
          <div><div className="auth-stat-num">98%</div><div className="auth-stat-label">Satisfaction</div></div>
        </div>
      </div>
    </motion.div>
  );

  const formPanel = (
    <motion.div
      key={`form-${mode}`}
      className="auth-right"
      initial={{ opacity: 0, x: isRegister ? -30 : 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: isRegister ? 30 : -30 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="auth-form-wrap">
        <div className="auth-brand">
          <div className="auth-brand-icon">📅</div>
          <span className="auth-brand-name">EventFlow</span>
        </div>

        <h1 className="auth-heading">{isRegister ? "Create account" : "Welcome back"}</h1>
        <p className="auth-subheading">
          {isRegister ? "Join thousands of event creators today" : "Sign in to manage your events"}
        </p>

        <div className="auth-tabs">
          <button className={`auth-tab ${isRegister ? "active" : ""}`} onClick={() => switchMode("register")}>Register</button>
          <button className={`auth-tab ${!isRegister ? "active" : ""}`} onClick={() => switchMode("login")}>Login</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={`auth-field-slide ${isRegister ? "show" : "hide"}`}>
            <label>Full Name</label>
            <input className="auth-input" placeholder="John Doe" value={name}
              onChange={(e) => setName(e.target.value)} required={isRegister} />
          </div>

          <div className={`auth-field-slide ${isRegister ? "show" : "hide"}`}>
            <label>Phone Number</label>
            <input className="auth-input" placeholder="+251 9XX XXX XXXX" value={phone}
              onChange={(e) => setPhone(e.target.value)} />
          </div>

          <div className="auth-field">
            <label>Email</label>
            <input className="auth-input" type="email" placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>

          <div className="auth-field">
            <label>Password</label>
            <input className="auth-input" type="password" placeholder="••••••••"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>

          {error   && <div className="auth-msg error">{error}</div>}
          {success && <div className="auth-msg success">{success}</div>}

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading
              ? <><div className="auth-spinner" />Please wait...</>
              : isRegister ? "Create Account →" : "Sign In →"}
          </button>
        </form>

        <div className="auth-footer">
          {isRegister ? "Already have an account? " : "Don't have an account? "}
          <button onClick={() => switchMode(isRegister ? "login" : "register")}>
            {isRegister ? "Sign in" : "Register"}
          </button>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className={`auth-root ${isRegister ? "photo-right" : "photo-left"}`}>
      <AnimatePresence mode="wait">
        {isRegister ? (
          <>
            {formPanel}
            {photoPanel}
          </>
        ) : (
          <>
            {photoPanel}
            {formPanel}
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
