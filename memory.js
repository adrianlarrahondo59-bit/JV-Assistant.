const fs = require("fs");
const path = require("path");

const MEMORY_DIR = path.join(__dirname, "memories");

function ensureMemoryDir() {
  if (!fs.existsSync(MEMORY_DIR)) {
    fs.mkdirSync(MEMORY_DIR, { recursive: true });
  }
}

function getMemoryPath(userId) {
  const safeId = String(userId).replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(MEMORY_DIR, `${safeId}.json`);
}

function readMemory(userId) {
  ensureMemoryDir();
  const file = getMemoryPath(userId);

  if (!fs.existsSync(file)) return [];

  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return [];
  }
}

function saveMemory(userId, memories) {
  ensureMemoryDir();
  const file = getMemoryPath(userId);
  fs.writeFileSync(file, JSON.stringify(memories, null, 2), "utf8");
}

function addMemory(userId, content) {
  const memories = readMemory(userId);
  memories.push({
    content: String(content),
    createdAt: new Date().toISOString()
  });

  saveMemory(userId, memories);
  return memories;
}

module.exports = {
  readMemory,
  saveMemory,
  addMemory
};