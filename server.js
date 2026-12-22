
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

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const promptPath = path.join(__dirname, "system-prompt.txt");

let systemPrompt = "Eres JARVIS, un asistente inteligente, elegante, formal y con humor. Dirígete al usuario como señor. Responde en el idioma que utilice el usuario.";

if (fs.existsSync(promptPath)) {
  systemPrompt = fs.readFileSync(promptPath, "utf8");
}

const conversations = new Map();

app.get("/", (req, res) => {
  res.json({
    name: "JARVIS",
    creator: "Adrian Solutions",
    status: "En línea",
    ai: true
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/chat", async (req, res) => {
  try {
    const { message, userId = "guest" } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Escriba un mensaje."
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        error: "La inteligencia artificial no está configurada."
      });
    }

    const history = conversations.get(userId) || [];

    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: message }
      ]
    });

    const answer =
      response.choices[0]?.message?.content ||
      "No he podido generar una respuesta, señor.";

    const updatedHistory = [
      ...history,
      { role: "user", content: message },
      { role: "assistant", content: answer }
    ].slice(-20);

    conversations.set(userId, updatedHistory);

    res.json({
      assistant: "JARVIS",
      reply: answer,
      status: "success"
    });

  } catch (error) {
    console.error("Error JARVIS:", error.message);

    res.status(500).json({
      error: "Señor, he encontrado un problema al procesar su solicitud."
    });
  }
});

app.listen(PORT, () => {
  console.log(`JARVIS activo en el puerto ${PORT}`);
});
