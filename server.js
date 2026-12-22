
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 10000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

const conversations = new Map();

let systemPrompt = `
Eres JARVIS, un asistente de inteligencia artificial avanzado.
Te diriges al usuario como señor.
Tu personalidad es elegante, inteligente, serena y con humor
ingenioso y sarcasmo moderado.
Comprendes el contexto, mantienes conversaciones naturales
y respondes de manera útil, clara y precisa.
Nunca afirmes tener conciencia humana.
`;

try {
  const promptPath = path.join(__dirname, "system-prompt.txt");
  if (fs.existsSync(promptPath)) {
    systemPrompt = fs.readFileSync(promptPath, "utf8");
  }
} catch (error) {
  console.error("Error leyendo el prompt:", error.message);
}

app.get("/", (req, res) => {
  res.send("JARVIS está activo.");
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    assistant: "JARVIS",
    engine: "Gemini"
  });
});

app.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Falta configurar GEMINI_API_KEY en Render."
      });
    }

    const message = String(
      req.body.message || req.body.prompt || req.body.text || ""
    ).trim();

    const userId = String(
      req.body.userId || req.body.sessionId || "default"
    );

    if (!message) {
      return res.status(400).json({
        error: "Escribe un mensaje."
      });
    }

    let history = conversations.get(userId) || [];

    history.push({
      role: "user",
      parts: [{ text: message }]
    });

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents: history,
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);
      history.pop();

      return res.status(response.status).json({
        error: data.error?.message || "Error conectando con Gemini."
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!answer) {
      history.pop();

      return res.status(502).json({
        error: "Gemini no devolvió una respuesta."
      });
    }

    history.push({
      role: "model",
      parts: [{ text: answer }]
    });

    conversations.set(userId, history.slice(-20));

    res.json({
      reply: answer,
      response: answer,
      assistant: "JARVIS"
    });

  } catch (error) {
    console.error("Error en JARVIS:", error);

    res.status(500).json({
      error: "JARVIS tuvo un problema al procesar tu mensaje."
    });
  }
});

app.listen(PORT, () => {
  console.log(`JARVIS activo en el puerto ${PORT}`);
});
