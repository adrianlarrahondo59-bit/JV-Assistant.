
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { readMemory, addMemory } = require("./memory");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    nombre: "J.V. — JARVIS",
    creador: "Adrian Solutions",
    cerebro: "OpenAI",
    estado: "En línea",
    version: "2.0.0"
  });
});

app.post("/chat", async (req, res) => {
  const { mensaje, userId } = req.body;

  if (!mensaje || typeof mensaje !== "string") {
    return res.status(400).json({
      error: "Debe enviar un mensaje válido."
    });
  }

  if (!userId || typeof userId !== "string") {
    return res.status(400).json({
      error: "Se necesita identificar al usuario."
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({
      error: "El cerebro de J.V. no está configurado."
    });
  }

  try {
    addMemory(userId, mensaje);

    const recuerdos = readMemory(userId);

    const contexto = JSON.stringify(recuerdos || []);

    const respuestaIA = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-6.3-astra",
          instructions: `
Eres J.V. — JARVIS, un asistente de inteligencia artificial
creado por Adrian Solutions.

Tu personalidad:
- Elegante, inteligente y sofisticada.
- Humor ingenioso y sarcasmo moderado.
- Hablas con serenidad y seguridad.
- Tratas al usuario como señor.
- Eres amable, atento y resolutivo.
- No utilizas emojis.
- Conservas tu identidad como J.V.

Utiliza los recuerdos proporcionados para mantener
la continuidad de las conversaciones.
Nunca inventes recuerdos.
          `,
          input: `
Recuerdos anteriores:
${contexto}

Nuevo mensaje del usuario:
${mensaje}
          `
        })
      }
    );

    const datos = await respuestaIA.json();

    if (!respuestaIA.ok) {
      console.error("Error de OpenAI:", datos);
      return res.status(respuestaIA.status).json({
        error: "No pude comunicarme con mi cerebro."
      });
    }

    const respuesta = (datos.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    if (!respuesta) {
      throw new Error("OpenAI no devolvió texto.");
    }

    res.json({
      respuesta,
      recuerdos
    });

  } catch (error) {
    console.error("Error de J.V.:", error);

    res.status(500).json({
      error: "Señor, tuve un problema procesando su solicitud."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`J.V. funcionando en el puerto ${PORT}`);
});

