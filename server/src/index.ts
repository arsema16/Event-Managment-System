import "dotenv/config";
import express from "express";
import cors from "cors";
import eventRoutes from "./routes/eventRoutes";
import authRoutes from "./routes/authRoutes";
import userRoutes from "./routes/userRoutes";
import wishlistRoutes from "./routes/wishlistRoutes";
import adminRoutes from "./routes/adminRoutes";
import promotionRoutes from "./routes/promotionRoutes";

const app = express();

const allowedOrigins = [
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "http://localhost:3000",
  "http://localhost:5173",
  process.env.FRONTEND_URL,        // set this in Render once you have the Vercel URL
].filter(Boolean) as string[];

app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (mobile apps, curl, Render health checks)
    if (!origin) return callback(null, true);
    if (allowedOrigins.some(o => origin.startsWith(o))) return callback(null, true);
    // also allow any vercel.app subdomain
    if (origin.endsWith(".vercel.app")) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
}));

app.use(express.json());
app.use("/api/events", eventRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/promo", promotionRoutes);
app.get("/", (req, res) => {
  res.send("EventFlow API is running...");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`[ENV] EMAIL_USER=${process.env.EMAIL_USER} | EMAIL_PASS set=${!!process.env.EMAIL_PASS}`);
  console.log(`[ENV] AT_API_KEY set=${!!process.env.AT_API_KEY} | AT_USERNAME=${process.env.AT_USERNAME}`);
  console.log(`[ENV] JWT_SECRET set=${!!process.env.JWT_SECRET} | FRONTEND_URL=${process.env.FRONTEND_URL}`);
});