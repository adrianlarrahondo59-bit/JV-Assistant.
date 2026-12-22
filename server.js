const express = require("express");
const cors = require("cors");
require("dotenv").config();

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
  const { mensaje } = req.body;

  if (!mensaje || typeof mensaje !== "string") {
    return res.status(400).json({
      error: "Debe enviar un mensaje válido."
    });
  }

  res.json({
    respuesta: "Señor, recibí su mensaje. Mi conexión de inteligencia artificial todavía está pendiente."
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`J.V. funcionando en el puerto ${PORT}`);
});