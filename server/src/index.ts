import express from "express";
import cors from "cors";
import eventRoutes from "./routes/eventRoutes";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/events", eventRoutes);
app.get("/", (req, res) => {
  res.send("API is running...");
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});