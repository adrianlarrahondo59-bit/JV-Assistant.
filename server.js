
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
const MAX_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 12000;

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 60000,
      maxRetries: 2
    })
  : null;

const promptPath = path.join(__dirname, "system-prompt.txt");

const DEFAULT_PROMPT = `
Eres J.A.R.V.I.S., el asistente inteligente de J.V.
Tu creador es Adrian Solutions.

PERSONALIDAD:
- Elegante, educado e inteligente.
- Humor ingenioso y sarcasmo elegante.
- Comprensivo y natural.
- Dirígete al creador como señor.
- Evita respuestas repetitivas y robóticas.
- Responde en el idioma del usuario.

IDENTIDAD:
J.V. — JARVIS
Adrian Solutions.
Más que un asistente, un compañero inteligente.

No afirmes que tienes funciones, recuerdos o capacidades
que realmente no estén disponibles.
`;

let systemPrompt = DEFAULT_PROMPT;

if (fs.existsSync(promptPath)) {
  const savedPrompt = fs.readFileSync(promptPath, "utf8").trim();
  if (savedPrompt) systemPrompt = savedPrompt;
}

// Historial temporal de conversaciones.
// La persistencia se implementará con una base de datos.
const conversations = new Map();

app.get("/", (req, res) => {
  res.json({
    name: "J.V. — JARVIS",
    creator: "Adrian Solutions",
    motto: "Más que un asistente, un compañero inteligente.",
    status: "En línea",
    ai: Boolean(openai),
    version: "2.0"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    assistant: "JARVIS",
    ai: Boolean(openai)
  });
});

app.post("/chat", async (req, res) => {
  try {
    const { message, userId = "guest" } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Escriba un mensaje válido."
      });
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(413).json({
        error: "El mensaje es demasiado largo."
      });
    }

    if (
      typeof userId !== "string" ||
      userId.length > 80 ||
      !/^[a-zA-Z0-9_-]+$/.test(userId)
    ) {
      return res.status(400).json({
        error: "Identificador de usuario no válido."
      });
    }

    if (!openai) {
      return res.status(503).json({
        error: "La inteligencia artificial no está configurada."
      });
    }

    const history = conversations.get(userId) || [];

    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        ...history,
        {
          role: "user",
          content: message.trim()
        }
      ]
    });

    const answer =
      response.choices?.[0]?.message?.content ||
      "No he podido generar una respuesta, señor.";

    const updatedHistory = [
      ...history,
      {
        role: "user",
        content: message.trim()
      },
      {
        role: "assistant",
        content: answer
      }
    ].slice(-MAX_HISTORY);

    conversations.set(userId, updatedHistory);

    return res.json({
      assistant: "JARVIS",
      creator: "Adrian Solutions",
      reply: answer,
      status: "success"
    });

  } catch (error) {
    console.error("Error JARVIS:", error.message);

    return res.status(500).json({
      error: "Señor, he encontrado un problema al procesar su solicitud."
    });
  }
});

app.listen(PORT, () => {
  console.log(`JARVIS activo en el puerto ${PORT}`);
});
