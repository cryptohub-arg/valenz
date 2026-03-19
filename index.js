const { App } = require("@slack/bolt");
const { google } = require("googleapis");

// ============================================================
// CONFIGURACIÓN
// ============================================================
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
});

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const SHEET_NAME = "VALENZUELA";
// ============================================================

// Autenticación con Google usando OAuth2
async function getSheetsClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials(JSON.parse(process.env.GOOGLE_TOKEN_JSON));
  return google.sheets({ version: "v4", auth: oauth2Client });
}

// Agregar una fila a Google Sheets
async function appendToSheet(fecha, cliente, monto, cuenta) {
  const sheets = await getSheetsClient();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A1:D1`,
  });
  if (!res.data.values || res.data.values.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A1:D1`,
      valueInputOption: "RAW",
      requestBody: { values: [["FECHA", "CLIENTE", "MONTO", "CUENTA"]] },
    });
  }

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A:F`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [[fecha, cliente, monto, cuenta, "Acreditación", "2,5%"]] },
  });
}

// ────────────────────────────────────────────────────────────
// /registro → abre el modal con el formulario
// ────────────────────────────────────────────────────────────
app.command("/registro", async ({ ack, body, client }) => {
  await ack();

  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: "modal",
      callback_id: "modal_registro",
      title: { type: "plain_text", text: "Nuevo registro" },
      submit: { type: "plain_text", text: "Guardar" },
      close: { type: "plain_text", text: "Cancelar" },
      blocks: [
        {
          type: "input",
          block_id: "block_fecha",
          label: { type: "plain_text", text: "Fecha" },
          element: {
            type: "datepicker",
            action_id: "fecha",
            placeholder: { type: "plain_text", text: "Seleccioná una fecha" },
          },
        },
        {
          type: "input",
          block_id: "block_cliente",
          label: { type: "plain_text", text: "Cliente" },
          element: {
            type: "plain_text_input",
            action_id: "cliente",
            placeholder: { type: "plain_text", text: "Ej: Juan García" },
          },
        },
        {
          type: "input",
          block_id: "block_monto",
          label: { type: "plain_text", text: "Monto" },
          element: {
            type: "plain_text_input",
            action_id: "monto",
            placeholder: { type: "plain_text", text: "Ej: 1500.00" },
          },
        },
        {
          type: "input",
          block_id: "block_cuenta",
          label: { type: "plain_text", text: "Cuenta" },
          element: {
            type: "static_select",
            action_id: "cuenta",
            placeholder: { type: "plain_text", text: "Seleccioná una cuenta" },
            options: [
              {
                text: { type: "plain_text", text: "BASA SRL" },
                value: "BASA SRL",
              },
              {
                text: { type: "plain_text", text: "GABRIEL GOIRIZ" },
                value: "GABRIEL GOIRIZ",
              },
            ],
          },
        },
      ],
    },
  });
});

// ────────────────────────────────────────────────────────────
// Envío del modal → guarda en Sheets y postea confirmación
// ────────────────────────────────────────────────────────────
app.view("modal_registro", async ({ ack, body, view, client }) => {
  await ack();

  const values = view.state.values;
  const fecha  = values.block_fecha.fecha.selected_date;
  const cliente = values.block_cliente.cliente.value;
  const monto  = values.block_monto.monto.value;
  const cuenta = values.block_cuenta.cuenta.selected_option.value;

  try {
    await appendToSheet(fecha, cliente, monto, cuenta);

    await client.chat.postMessage({
      channel: body.user.id,
      text: `✅ Registro guardado:\n*FECHA:* ${fecha}\n*CLIENTE:* ${cliente}\n*MONTO:* ${monto}\n*CUENTA:* ${cuenta}`,
    });
  } catch (err) {
    console.error("Error al guardar en Sheets:", err);
    await client.chat.postMessage({
      channel: body.user.id,
      text: "❌ Hubo un error al guardar el registro. Contactá al administrador.",
    });
  }
});

// Iniciar servidor
(async () => {
  await app.start(process.env.PORT || 3000);
  console.log("Bot corriendo en puerto", process.env.PORT || 3000);
})();
