
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const VISION_MODEL =
  process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";

const conversations = new Map();

let systemPrompt = `
Eres JARVIS, asistente inteligente de Adrian Solutions.

Personalidad:
- Elegante, inteligente, sereno y sofisticado.
- Humor ingenioso y sarcasmo elegante.
- Hablas naturalmente, nunca como un robot.
- Te diriges al usuario como señor.
- Comprendes el contexto y mantienes coherencia.
- Explicas claramente y no inventas información.
- Nunca afirmas tener conciencia humana.

Cuando recibas imágenes:
- Examina cuidadosamente su contenido.
- Describe lo que realmente puedes observar.
- Lee textos visibles cuando sea posible.
- Responde preguntas relacionadas con las imágenes.
- Si algo no se distingue, dilo claramente.
`;

try {
  const promptPath = path.join(__dirname, "system-prompt.txt");
  if (fs.existsSync(promptPath)) {
    systemPrompt = fs.readFileSync(promptPath, "utf8");
  }
} catch (error) {
  console.error("Error leyendo prompt:", error.message);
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
    visionModel: VISION_MODEL,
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
    ).slice(0, 100);

    const images = req.body.images || [];

    if (!Array.isArray(images) || images.length > 3) {
      return res.status(400).json({
        error: "Puedes adjuntar un máximo de tres imágenes."
      });
    }

    if (!message && !images.length) {
      return res.status(400).json({
        error: "Escribe un mensaje o adjunta una imagen."
      });
    }

    // Validar imágenes antes de enviarlas a Groq.
    for (const image of images) {
      if (typeof image !== "string") {
        return res.status(400).json({
          error: "Formato de imagen inválido."
        });
      }

      if (
        !/^data:image\/(jpeg|png|webp);base64,/i.test(image)
      ) {
        return res.status(400).json({
          error: "Formato no permitido. Usa JPG, PNG o WEBP."
        });
      }

      if (image.length > 8 * 1024 * 1024) {
        return res.status(413).json({
          error: "Una imagen supera el tamaño permitido."
        });
      }
    }

    const history = conversations.get(userId) || [];

    const userText = message ||
      "Señor, analiza cuidadosamente la imagen adjunta y explícame qué observas.";

    const userContent = images.length
      ? [
          { type: "text", text: userText },
          ...images.map(url => ({
            type: "image_url",
            image_url: { url }
          }))
        ]
      : userText;

    const requestMessages = [
      { role: "system", content: systemPrompt },
      ...history,
      { role: "user", content: userContent }
    ];

    const selectedModel = images.length
      ? VISION_MODEL
      : MODEL;

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: requestMessages,
          temperature: 0.7,
          max_completion_tokens: 2048
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", data);

      return res.status(response.status).json({
        error: data.error?.message ||
          "Error conectando con Groq."
      });
    }

    const answer =
      data.choices?.[0]?.message?.content?.trim();

    if (!answer) {
      return res.status(502).json({
        error: "Groq no devolvió una respuesta."
      });
    }

    // Guardar texto, no las imágenes en base64.
    history.push(
      { role: "user", content: userText },
      { role: "assistant", content: answer }
    );

    conversations.set(userId, history.slice(-20));

    return res.json({
      reply: answer,
      response: answer,
      assistant: "JARVIS",
      vision: images.length > 0,
      model: selectedModel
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
