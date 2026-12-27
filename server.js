import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/index.html", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/app.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

app.get("/styles.css", (_req, res) => {
  res.sendFile(path.join(__dirname, "styles.css"));
});

app.get("/firebase-auth.js", (_req, res) => {
  res.sendFile(path.join(__dirname, "firebase-auth.js"));
});

app.get("/firebase-applet-config.json", (_req, res) => {
  res.sendFile(path.join(__dirname, "firebase-applet-config.json"));
});

app.use("/src/assets/images", express.static(path.join(__dirname, "src/assets/images")));

app.listen(PORT, HOST, () => {
  console.log(`Serving at http://${HOST}:${PORT}`);
});
