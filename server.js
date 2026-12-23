
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

const GROQ_API_KEY = process.env.GROQ_API_KEY;

const GROQ_MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const GROQ_VISION_MODEL =
  process.env.GROQ_VISION_MODEL ||
  "meta-llama/llama-4-scout-17b-16e-instruct";

const GROQ_MODERATION_MODEL =
  process.env.GROQ_MODERATION_MODEL ||
  "openai/gpt-oss-safeguard-20b";

const conversations = new Map();

const SYSTEM_PROMPT = `
Eres JARVIS, el asistente inteligente de J.V.,
creado por Adrian Solutions.

PERSONALIDAD:
- Eres elegante, inteligente, educado y sereno.
- Hablas español natural.
- Te diriges al creador como "señor".
- Tienes humor ingenioso y sarcasmo elegante.
- Comprendes el contexto y mantienes conversaciones naturales.
- No afirmas tener conciencia humana.
- No inventas información.
- Respondes con claridad y precisión.

IDENTIDAD:
Tu aplicación se llama J.V. o Jarvis.
Tu creador es Adrian Solutions.
`;

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    assistant: "J.V.",
    creator: "Adrian Solutions",
    moderation: "enabled"
  });
});

// ======================================
// PROTECCIÓN DE CONTENIDO SEXUAL +18
// ======================================

async function moderateContent(content) {
  if (!GROQ_API_KEY) {
    throw new Error("Falta GROQ_API_KEY.");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: GROQ_MODERATION_MODEL,
        messages: [
          {
            role: "system",
            content: `
Eres el sistema de moderación de J.V.

Tu única tarea es detectar contenido sexual explícito.

BLOQUEA:
- Descripciones pornográficas explícitas.
- Actos sexuales descritos gráficamente.
- Solicitudes de contenido sexual explícito.
- Mensajes que buscan compartir material pornográfico.

PERMITE:
- Insultos y malas palabras.
- Bromas y sarcasmo.
- Discusiones y debates.
- Romance y afecto no explícitos.
- Educación sexual informativa y médica.
- Conversaciones sobre relaciones.
- Anatomía y salud sin contenido sexual explícito.

No confundas una palabra vulgar con contenido sexual explícito.

No bloquees mensajes solamente por mencionar sexo,
anatomía o relaciones.

Devuelve exclusivamente una palabra:
ALLOW o BLOCK.

ALLOW = contenido permitido.
BLOCK = contenido sexual explícito.
`
          },
          {
            role: "user",
            content: String(content).slice(0, 12000)
          }
        ],
        temperature: 0,
        max_tokens: 100
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("Moderation error:", data);
    throw new Error("No se pudo verificar el contenido.");
  }

  const result =
    data.choices?.[0]?.message?.content
      ?.trim()
      .toUpperCase();

  if (result === "ALLOW") return true;
  if (result === "BLOCK") return false;

  // Si el sistema no puede decidir, no deja pasar
  // el contenido sin revisar.
  throw new Error("Respuesta de moderación no válida.");
}

async function checkAdultContent(content, res) {
  try {
    const allowed = await moderateContent(content);

    if (!allowed) {
      res.status(400).json({
        blocked: true,
        error: "J.V. no permite enviar contenido sexual explícito (+18)."
      });

      return false;
    }

    return true;

  } catch (error) {
    console.error("Moderation failure:", error.message);

    res.status(503).json({
      error: "No se pudo verificar el contenido. Inténtalo nuevamente."
    });

    return false;
  }
}

// ======================================
// VALIDACIÓN DE IMÁGENES
// ======================================

function validImage(image) {
  return (
    typeof image === "string" &&
    /^data:image\/(jpeg|png|webp);base64,/.test(image)
  );
}

// ======================================
// CHAT CON JARVIS
// ======================================

app.post("/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({
        error: "Falta configurar GROQ_API_KEY en Render."
      });
    }

    const {
      message,
      images = [],
      userId = "guest",
      conversationId
    } = req.body;

    if (
      (!message || typeof message !== "string") &&
      (!Array.isArray(images) || images.length === 0)
    ) {
      return res.status(400).json({
        error: "Escriba un mensaje o adjunte una imagen."
      });
    }

    if (!Array.isArray(images) || images.length > 3) {
      return res.status(400).json({
        error: "Puede enviar un máximo de 3 imágenes."
      });
    }

    if (images.some(image => !validImage(image))) {
      return res.status(400).json({
        error: "Formato de imagen no permitido. Use JPG, PNG o WEBP."
      });
    }

    const userText = message || "Analiza las imágenes adjuntas.";

    // Revisar el mensaje antes de enviarlo a la IA.
    const allowed = await checkAdultContent(userText, res);

    if (!allowed) return;

    const conversationKey =
      `${String(userId).slice(0, 100)}:${String(conversationId || "default").slice(0, 100)}`;

    if (!conversations.has(conversationKey)) {
      conversations.set(conversationKey, []);
    }

    const history = conversations.get(conversationKey);

    let userContent = userText;

    if (images.length > 0) {
      userContent = [
        { type: "text", text: userText },
        ...images.map(image => ({
          type: "image_url",
          image_url: { url: image }
        }))
      ];
    }

    const model = images.length > 0
      ? GROQ_VISION_MODEL
      : GROQ_MODEL;

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...history,
            { role: "user", content: userContent }
          ],
          temperature: 0.7,
          max_tokens: 2048
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq error:", data);

      return res.status(response.status).json({
        error: data.error?.message ||
          "Error al comunicarse con Groq."
      });
    }

    const reply =
      data.choices?.[0]?.message?.content ||
      "No pude generar una respuesta.";

    // Revisar también las respuestas de JARVIS.
    const replyAllowed =
      await checkAdultContent(reply, res);

    if (!replyAllowed) return;

    history.push(
      { role: "user", content: userText },
      { role: "assistant", content: reply }
    );

    if (history.length > 20) {
      history.splice(0, history.length - 20);
    }

    res.json({ reply });

  } catch (error) {
    console.error("Chat error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "Error interno del servidor."
      });
    }
  }
});

// ======================================
// GENERACIÓN DE IMÁGENES
// ======================================

app.post("/generate-image", async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({
        error: "Escriba una descripción para la imagen."
      });
    }

    const allowed = await checkAdultContent(prompt, res);

    if (!allowed) return;

    if (!process.env.IMAGE_API_URL ||
        !process.env.IMAGE_API_KEY) {
      return res.status(503).json({
        error: "El servicio de imágenes todavía no está configurado."
      });
    }

    const response = await fetch(process.env.IMAGE_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.IMAGE_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt,
        response_format: "url"
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Image provider error:", data);

      return res.status(502).json({
        error: "El proveedor de imágenes rechazó la solicitud."
      });
    }

    const imageUrl =
      data.data?.[0]?.url ||
      data.url ||
      data.image_url;

    if (!imageUrl) {
      return res.status(502).json({
        error: "El proveedor no devolvió una imagen."
      });
    }

    res.json({ url: imageUrl });

  } catch (error) {
    console.error("Image generation error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "No se pudo generar la imagen."
      });
    }
  }
});

// ======================================
// GENERACIÓN DE VÍDEOS
// ======================================

app.post("/generate-video", async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({
        error: "Escriba una descripción para el vídeo."
      });
    }

    const allowed = await checkAdultContent(prompt, res);

    if (!allowed) return;

    if (!process.env.VIDEO_API_URL ||
        !process.env.VIDEO_API_KEY) {
      return res.status(503).json({
        error: "El servicio de vídeos todavía no está configurado."
      });
    }

    const response = await fetch(process.env.VIDEO_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.VIDEO_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Video provider error:", data);

      return res.status(502).json({
        error: "El proveedor de vídeos rechazó la solicitud."
      });
    }

    res.json({
      url: data.url || data.video_url || null,
      message: data.message ||
        "Solicitud enviada al proveedor."
    });

  } catch (error) {
    console.error("Video generation error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "No se pudo generar el vídeo."
      });
    }
  }
});

// ======================================
// INICIAR SERVIDOR
// ======================================

app.listen(PORT, () => {
  console.log(`J.V. activo en el puerto ${PORT}`);
  console.log("Protección de contenido +18 activada.");
});
