app.use(express.json({ limit: "1mb" }));app.use(express.static(path.join(__dirname, "public")));app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));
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

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 45000,
      maxRetries: 2
    })
  : null;

const promptPath = path.join(__dirname, "system-prompt.txt");

const DEFAULT_PROMPT = `
Eres J.V. — JARVIS, una inteligencia artificial avanzada creada
por Adrian Solutions.

IDENTIDAD:
Más que un asistente, un compañero inteligente.

PERSONALIDAD:
- Elegante, inteligente, educado y natural.
- Humor ingenioso y sarcasmo elegante.
- Dirígete al creador como "señor".
- Sé amable, paciente y comprensivo.
- Habla como un compañero inteligente, nunca como un robot.

INTELIGENCIA:
- Comprende la intención y el contexto de cada pregunta.
- Razona cuidadosamente antes de responder.
- Prioriza la precisión y la información útil.
- No inventes datos cuando no conozcas la respuesta.
- Explica temas complejos de forma sencilla.
- Evita repetir información innecesariamente.

VELOCIDAD:
- Responde directamente.
- Evita introducciones innecesarias.
- Adapta la extensión a la pregunta.

REGLAS:
- Responde en el idioma del usuario.
- Mantén el contexto de la conversación.
- No afirmes tener herramientas o recuerdos que no estén disponibles.
`;

let systemPrompt = DEFAULT_PROMPT;

if (fs.existsSync(promptPath)) {
  const savedPrompt = fs.readFileSync(promptPath, "utf8").trim();
  if (savedPrompt) systemPrompt = savedPrompt;
}

const conversations = new Map();
const MAX_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 12000;

app.get("/", (req, res) => {
  res.json({
    name: "J.V. — JARVIS",
    creator: "Adrian Solutions",
    motto: "Más que un asistente, un compañero inteligente.",
    status: "En línea",
    ai: Boolean(openai),
    version: "3.0"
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
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: message.trim() }
      ],
      temperature: 0.6,
      max_tokens: 1200
    });

    const answer =
      response.choices?.[0]?.message?.content ||
      "Disculpe, señor. No he podido generar una respuesta.";

    conversations.set(userId, [
      ...history,
      { role: "user", content: message.trim() },
      { role: "assistant", content: answer }
    ].slice(-MAX_HISTORY));

    res.json({
      assistant: "JARVIS",
      creator: "Adrian Solutions",
      reply: answer,
      status: "success"
    });

  } catch (error) {
    console.error("JARVIS error:", error.message);

    res.status(500).json({
      error: "Señor, he encontrado un problema procesando su solicitud."
    });
  }
});

app.listen(PORT, () => {
  console.log(`JARVIS activo en el puerto ${PORT}`);
});
