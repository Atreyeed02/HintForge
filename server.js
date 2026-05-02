import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenerativeAI } from "@google/generative-ai";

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

// Serve static frontend (index.html, style.css, script.js live in root)
app.use(express.static(__dirname));

// CHECK API KEY
if (!process.env.GEMINI_API_KEY) {
  console.error("❌ GEMINI_API_KEY is missing. Rename your _env file to .env and restart.");
}

// INIT GEMINI — gemini-2.0-flash is stable and free-tier supported
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

// MAIN ROUTE
app.post("/ask-ai", async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not set. Rename _env to .env and restart the server." });
  }

  try {
    const { problem, hintLevel } = req.body;

    // Decode Base64 problem
    let decodedProblem = problem;
    try {
      decodedProblem = decodeURIComponent(escape(Buffer.from(problem, 'base64').toString('binary')));
    } catch (e) {
      console.log("Problem was not base64 encoded, using as is");
    }

    console.log("Incoming:", decodedProblem.slice(0, 50), "Level:", hintLevel);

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

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    console.log("AI response:", text?.slice(0, 100));

    res.json({ response: text });

  } catch (err) {
    console.error("🔥 FULL ERROR:", err.message);

    // Provide user-friendly error messages based on error type
    let userMessage = "Server error. Try again.";
    let statusCode = 500;

    if (err.message?.includes("429") || err.message?.includes("quota")) {
      userMessage = "API quota exceeded. Your free-tier limit has been reached. Please wait a few minutes or check your Google AI billing at https://ai.google.dev";
      statusCode = 429;
    } else if (err.message?.includes("403") || err.message?.includes("API_KEY")) {
      userMessage = "Invalid API key. Check your GEMINI_API_KEY in the .env file.";
      statusCode = 403;
    } else if (err.message?.includes("404")) {
      userMessage = "Model not found. The Gemini model may have been updated.";
      statusCode = 404;
    }

    res.status(statusCode).json({ error: userMessage });
  }
});

// Handle 404 as JSON
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.originalUrl} not found on this server.` });
});

// START SERVER
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});