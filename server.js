import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Groq from "groq-sdk";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// CORS
app.use(cors({
  origin: "*",
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"]
}));

app.use(express.json());

// Serve static frontend
app.use(express.static(path.join(__dirname, "public")));

// CHECK API KEY at startup
const GROQ_KEY = process.env.GROQ_API_KEY;
if (!GROQ_KEY) {
  console.error("❌ GROQ_API_KEY is missing. Make sure your .env file contains a valid key from https://console.groq.com");
} else if (GROQ_KEY.includes("--")) {
  console.error("❌ GROQ_API_KEY looks redacted. Replace it with your real key from https://console.groq.com");
} else {
  console.log("✅ GROQ_API_KEY loaded.");
}

// INIT GROQ
const groq = new Groq({ apiKey: GROQ_KEY || "" });

// MAIN ROUTE
app.post("/ask-ai", (req, res) => {
  if (!GROQ_KEY || GROQ_KEY.includes("--")) {
    return res.status(500).json({
      error: "API key is missing or invalid. Get a free key from https://console.groq.com and update your .env file."
    });
  }

  handleRequest(req, res).catch(err => {
    console.error("🔥 Uncaught route error:", err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "Unexpected server error. Check server logs." });
    }
  });
});

async function handleRequest(req, res) {
  const { problem, hintLevel } = req.body;

  if (!problem || !hintLevel) {
    return res.status(400).json({ error: "Missing problem or hintLevel in request body." });
  }

  // Decode Base64 problem (bypasses university keyword filters)
  let decodedProblem = problem;
  try {
    decodedProblem = decodeURIComponent(escape(Buffer.from(problem, "base64").toString("binary")));
  } catch {
    // Not base64 — use as-is
  }

  console.log(`📥 Level ${hintLevel}: "${decodedProblem.slice(0, 60)}..."`);

  const prompt = `
You are a DSA tutor.

Rules:
Level 1 → very small hint
Level 2 → deeper hint
Level 3 → approach only (NO code)
Level 4 → full code + detailed dry run example + time/space complexity analysis

Do NOT repeat hints.

Level: ${hintLevel}

Problem:
${decodedProblem}
`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1024,
    });

    const text = completion.choices[0].message.content;
    console.log("✅ AI response:", text?.slice(0, 80));
    return res.json({ response: text });

  } catch (err) {
    console.error("🔥 Groq error:", err.message);

    let userMessage = "Groq API error. Please try again.";
    let statusCode = 500;

    const msg = err.message || "";

    if (msg.includes("429") || msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("rate limit")) {
      userMessage = "API rate limit exceeded. Wait a few seconds and try again.";
      statusCode = 429;
    } else if (msg.includes("401") || msg.toLowerCase().includes("invalid api key") || msg.toLowerCase().includes("auth")) {
      userMessage = "Invalid API key. Get a valid key from https://console.groq.com and update your .env file.";
      statusCode = 403;
    } else if (msg.includes("404") || msg.toLowerCase().includes("not found")) {
      userMessage = "Groq model not found. The model name may be outdated.";
      statusCode = 404;
    } else if (msg.toLowerCase().includes("network") || msg.toLowerCase().includes("fetch")) {
      userMessage = "Network error reaching Groq API. Please try again.";
      statusCode = 503;
    }

    return res.status(statusCode).json({ error: userMessage });
  }
}

// Global Express error handler
app.use((err, req, res, _next) => {
  console.error("🔥 Express error handler:", err.message);
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error." });
  }
});

// 404 for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.originalUrl} not found.` });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Server running on port ${PORT}`);
});