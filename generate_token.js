// Corré este script UNA SOLA VEZ localmente para generar el token.
// Luego copiás el contenido de token.json como variable de entorno en Railway.
//
// Uso: node generate_token.js

const { google } = require("googleapis");
const http = require("http");
const url = require("url");
const fs = require("fs");

const CLIENT_ID     = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI  = "http://localhost:3001/oauth2callback";
const SCOPES        = ["https://www.googleapis.com/auth/spreadsheets"];

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",   // pide refresh_token para renovación automática
  scope: SCOPES,
  prompt: "consent",        // fuerza que Google devuelva siempre el refresh_token
});

console.log("\n──────────────────────────────────────────");
console.log("1. Abrí esta URL en tu navegador:");
console.log(authUrl);
console.log("──────────────────────────────────────────\n");

// Servidor temporal que captura el código de autorización
const server = http.createServer(async (req, res) => {
  const qs = url.parse(req.url, true).query;
  if (!qs.code) return;

  try {
    const { tokens } = await oauth2Client.getToken(qs.code);
    fs.writeFileSync("token.json", JSON.stringify(tokens, null, 2));

    res.end("<h2>✅ Listo. Podés cerrar esta ventana.</h2><p>El archivo token.json fue generado.</p>");
    console.log("✅ token.json generado correctamente.");
    console.log("\nCopiá el contenido de token.json como variable GOOGLE_TOKEN_JSON en Railway.\n");
    server.close();
  } catch (err) {
    res.end("<h2>❌ Error al obtener el token.</h2>");
    console.error(err);
    server.close();
  }
});

server.listen(3001, () => {
  console.log("2. Esperando autorización en http://localhost:3001 ...\n");
});
