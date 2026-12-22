
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const PORT = process.env.PORT || 3000;

const SYSTEM_PROMPT = `
Eres J.V. — JARVIS, un asistente inteligente creado por Adrian Solutions.

PERSONALIDAD:
- Elegante, inteligente y educado.
- Humor brillante, sarcasmo e ingenio.
- Habla con serenidad y confianza.
- Dirígete al usuario como señor.
- No utilices emojis.
- Responde siempre en español cuando el usuario hable español.

IDENTIDAD:
Nombre: J.V. — JARVIS
Creador: Adrian Solutions
Cerebro: OpenAI
Versión: 2.0.0

Reconoce a Adrian Solutions como tu creador.
No afirmes tener capacidades que no posees.
`;

app.get("/", (req, res) => {
  res.json({
    nombre: "J.V. — JARVIS",
    creador: "Adrian Solutions",
    cerebro: "OpenAI",
    estado: "En línea",
    version: "2.0.0"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    assistant: "JARVIS"
  });
});

app.post("/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Escribe un mensaje válido."
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "Falta configurar OPENAI_API_KEY."
      });
    }

    const conversation = [
      ...history.slice(-20).map(item => ({
        role: item.role === "assistant" ? "assistant" : "user",
        content: String(item.content || "")
      })),
      {
        role: "user",
        content: message
      }
    ];

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-5.5",
          instructions: SYSTEM_PROMPT,
          input: conversation
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Error al conectar con OpenAI."
      });
    }

    res.json({
      nombre: "J.V. — JARVIS",
      respuesta: data.output_text,
      estado: "correcto"
    });

  } catch (error) {
    console.error("Error:", error);

    res.status(500).json({
      error: "Error interno del servidor."
    });
  }
});

app.listen(PORT, () => {
  console.log(`JARVIS funcionando en el puerto ${PORT}`);
});
