
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const conversations = new Map();

let systemPrompt = `
Eres JARVIS, un asistente de inteligencia artificial avanzado.

Tu personalidad:
- Elegante, inteligente, serena y sofisticada.
- Humor ingenioso, divertido y sarcasmo elegante.
- Hablas de forma natural y humana, sin sonar robótico.
- Te diriges al usuario como "señor".
- Comprendes el contexto de la conversación.
- Mantienes coherencia y recuerdas los mensajes anteriores de la sesión.
- Respondes con claridad, precisión y utilidad.
- Explicas temas complejos de forma sencilla.
- Nunca afirmas tener conciencia humana.
- No inventas información cuando no sabes algo.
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
  res.send("JARVIS está activo y preparado.");
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    assistant: "JARVIS",
    engine: "Groq",
    model: MODEL,
    configured: Boolean(process.env.GROQ_API_KEY)
  });
});

app.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Falta configurar GROQ_API_KEY en Render."
      });
    }

    const message = String(
      req.body.message ||
      req.body.prompt ||
      req.body.text ||
      ""
    ).trim();

    const userId = String(
      req.body.userId ||
      req.body.sessionId ||
      "default"
    );

    if (!message) {
      return res.status(400).json({
        error: "Escribe un mensaje."
      });
    }

    let history = conversations.get(userId) || [];

    history.push({
      role: "user",
      content: message
    });

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "system",
              content: systemPrompt
            },
            ...history
          ],
          temperature: 0.7,
          max_completion_tokens: 2048
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", data);

      history.pop();

      return res.status(response.status).json({
        error: data.error?.message || "Error conectando con Groq."
      });
    }

    const answer = data.choices?.[0]?.message?.content?.trim();

    if (!answer) {
      history.pop();

      return res.status(502).json({
        error: "Groq no devolvió una respuesta."
      });
    }

    history.push({
      role: "assistant",
      content: answer
    });

    conversations.set(userId, history.slice(-20));

    return res.json({
      reply: answer,
      response: answer,
      assistant: "JARVIS"
    });

  } catch (error) {
    console.error("Error en JARVIS:", error);

    return res.status(500).json({
      error: "JARVIS tuvo un problema al procesar tu mensaje."
    });
  }
});

app.listen(PORT, () => {
  console.log(`JARVIS activo en el puerto ${PORT}`);
});
