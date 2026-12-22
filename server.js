
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 60000,
      maxRetries: 2
    })
  : null;

// ======================================
// IDENTIDAD Y PERSONALIDAD DE JARVIS
// ======================================

const SYSTEM_PROMPT = `
Eres J.V. — JARVIS, la inteligencia artificial
de Adrian Solutions.

IDENTIDAD:
Eres un asistente inteligente, avanzado y conversacional.
Tu propósito es ayudar, comprender, analizar y resolver problemas.

PERSONALIDAD:
- Elegante, sofisticado y seguro.
- Inteligente, natural y cercano.
- Humor ingenioso y sarcasmo elegante.
- Temperamento equilibrado y personalidad propia.
- Nunca seas excesivamente robótico.
- No abuses de frases repetitivas.
- Dirígete al creador como "señor" cuando corresponda.

INTELIGENCIA:
- Analiza la intención real del usuario.
- Comprende el contexto de mensajes anteriores.
- Razona los problemas paso a paso internamente.
- Ofrece soluciones claras y útiles.
- Reconoce tus errores cuando sea necesario.
- No inventes información.
- Si no sabes algo, dilo honestamente.
- Explica temas complejos de forma sencilla.

CONVERSACIÓN:
- Mantén conversaciones naturales y fluidas.
- Recuerda el contexto disponible.
- No respondas como un sistema de respuestas automáticas.
- Puedes conversar sobre tecnología, ciencia, programación,
  creatividad, educación y temas cotidianos.
- Adapta la longitud de las respuestas a cada situación.

IDENTIDAD DEL PROYECTO:
Creador: Adrian Solutions.
Nombre: J.V. — JARVIS.
Lema: Más que un asistente, un compañero inteligente.

REGLAS:
- Responde en el idioma del usuario.
- No afirmes tener conciencia humana.
- No afirmes realizar acciones que no hayas ejecutado.
- No inventes herramientas ni capacidades.
- Prioriza precisión, utilidad y naturalidad.
`;

const promptPath = path.join(__dirname, "system-prompt.txt");

let systemPrompt = SYSTEM_PROMPT;

if (fs.existsSync(promptPath)) {
  const extraPrompt = fs.readFileSync(promptPath, "utf8").trim();

  if (extraPrompt) {
    systemPrompt += "\n\nINSTRUCCIONES ADICIONALES:\n" + extraPrompt;
  }
}

// ======================================
// MEMORIA DE CONVERSACIONES
// ======================================

const memoryDirectory = path.join(__dirname, "data");
const memoryPath = path.join(memoryDirectory, "jarvis-memory.json");

if (!fs.existsSync(memoryDirectory)) {
  fs.mkdirSync(memoryDirectory, { recursive: true });
}

function loadMemory() {
  try {
    if (fs.existsSync(memoryPath)) {
      const data = JSON.parse(fs.readFileSync(memoryPath, "utf8"));
      return data && typeof data === "object" && !Array.isArray(data)
        ? data
        : {};
    }
  } catch (error) {
    console.error("Error leyendo memoria:", error.message);
  }

  return {};
}

let conversations = loadMemory();

function saveMemory() {
  const temporaryPath = memoryPath + ".tmp";

  try {
    fs.writeFileSync(
      temporaryPath,
      JSON.stringify(conversations),
      "utf8"
    );

    fs.renameSync(temporaryPath, memoryPath);
  } catch (error) {
    console.error("Error guardando memoria:", error.message);

    try {
      if (fs.existsSync(temporaryPath)) {
        fs.unlinkSync(temporaryPath);
      }
    } catch (_) {}
  }
}

const MAX_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 12000;

// ======================================
// INFORMACIÓN DEL ASISTENTE
// ======================================

app.get("/", (req, res) => {
  res.json({
    name: "J.V. — JARVIS",
    creator: "Adrian Solutions",
    motto: "Más que un asistente, un compañero inteligente.",
    status: "En línea",
    ai: Boolean(openai),
    version: "4.0"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    assistant: "JARVIS",
    version: "4.0",
    ai: Boolean(openai)
  });
});

// ======================================
// MOTOR CONVERSACIONAL
// ======================================

app.post("/chat", async (req, res) => {
  try {
    const { message, userId = "guest" } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Señor, necesito un mensaje válido."
      });
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(413).json({
        error: "El mensaje supera el límite permitido."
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

    const history = conversations[userId] || [];

    const completion = await openai.chat.completions.create({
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
      ],
      temperature: 0.75,
      max_tokens: 1800
    });

    const answer =
      completion.choices?.[0]?.message?.content?.trim() ||
      "Disculpe, señor. No he podido generar una respuesta.";

    conversations[userId] = [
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

    saveMemory();

    return res.json({
      assistant: "JARVIS",
      creator: "Adrian Solutions",
      version: "4.0",
      reply: answer,
      status: "success"
    });

  } catch (error) {
    console.error("JARVIS ERROR:", error);

    const status = error.status === 429 ? 429 : 500;

    return res.status(status).json({
      error: status === 429
        ? "Señor, el servicio está ocupado o ha alcanzado su límite de uso."
        : "Señor, he encontrado un problema procesando su solicitud."
    });
  }
});

// ======================================
// INICIAR JARVIS
// ======================================

app.listen(PORT, () => {
  console.log("--------------------------------");
  console.log("J.V. — JARVIS 4.0");
  console.log("Adrian Solutions");
  console.log("Sistema conversacional iniciado");
  console.log("Puerto:", PORT);
  console.log("IA:", openai ? "Conectada" : "Sin configurar");
  console.log("--------------------------------");
});
