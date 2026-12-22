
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
    estado: "En línea",
    version: "1.0.0"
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

  try {
    addMemory(userId, mensaje);

    const recuerdos = readMemory(userId);

    res.json({
      respuesta: "Señor, he recibido su mensaje y lo he guardado en mi memoria local.",
      recuerdos: recuerdos
    });
  } catch (error) {
    console.error("Error de memoria:", error);

    res.status(500).json({
      error: "No pude guardar el recuerdo."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`J.V. funcionando en el puerto ${PORT}`);
});
