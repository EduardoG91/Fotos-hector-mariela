require("dotenv").config();
const express = require("express");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;
const TOKEN = process.env.GALLERY_TOKEN;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const BUCKET = process.env.SUPABASE_BUCKET || "fotos";
const SIGNED_URL_SECONDS = 60 * 60;
const ALLOWED = new Set(["jpg", "jpeg", "png", "webp"]);

if (!TOKEN || TOKEN.length < 20) {
  console.error("Configura GALLERY_TOKEN con al menos 20 caracteres.");
  process.exit(1);
}
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

function authorized(req, res, next) {
  if (req.query.token !== TOKEN) return res.status(404).send("No encontrada");
  next();
}

function safeImageName(name) {
  if (typeof name !== "string" || name.length > 250) return false;
  if (name.includes("/") || name.includes("\\") || name === "." || name === "..") return false;
  const ext = name.split(".").pop().toLowerCase();
  return ALLOWED.has(ext);
}

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.use("/assets", express.static(path.join(__dirname, "public"), { index: false }));

app.get("/api/photos", authorized, async (req, res) => {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).list("", {
      limit: 1000,
      sortBy: { column: "name", order: "asc" }
    });
    if (error) throw error;

    const files = (data || []).filter(item => item && item.name && safeImageName(item.name));
    const photos = await Promise.all(files.map(async item => {
      const { data: signed, error: signedError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(item.name, SIGNED_URL_SECONDS);
      if (signedError) throw signedError;
      return { name: item.name, url: signed.signedUrl };
    }));
    res.set("Cache-Control", "no-store");
    res.json(photos);
  } catch (error) {
    console.error("Error al consultar Supabase Storage:", error.message);
    res.status(502).json({ error: "No fue posible consultar las fotografías." });
  }
});

app.get("/photo/:name", authorized, async (req, res) => {
  const name = req.params.name;
  if (!safeImageName(name)) return res.status(404).send("No encontrada");
  try {
    const { data, error } = await supabase.storage.from(BUCKET)
      .createSignedUrl(name, SIGNED_URL_SECONDS);
    if (error) throw error;
    res.redirect(302, data.signedUrl);
  } catch (error) {
    console.error("Error al generar vista previa:", error.message);
    res.status(404).send("No encontrada");
  }
});

app.get("/download/:name", authorized, async (req, res) => {
  const name = req.params.name;
  if (!safeImageName(name)) return res.status(404).send("No encontrada");
  try {
    const { data, error } = await supabase.storage.from(BUCKET)
      .createSignedUrl(name, SIGNED_URL_SECONDS, { download: name });
    if (error) throw error;
    res.redirect(302, data.signedUrl);
  } catch (error) {
    console.error("Error al generar descarga:", error.message);
    res.status(404).send("No encontrada");
  }
});

app.listen(PORT, () => console.log(`Galería privada iniciada en el puerto ${PORT}.`));
