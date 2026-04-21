// server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const OpenAI = require("openai");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── OpenAI Client ────────────────────────────────────────────────────────────
if (!process.env.OPENAI_API_KEY) {
  console.error("❌  OPENAI_API_KEY is missing. Create a .env file from .env.example");
  process.exit(1);
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "16kb" }));
app.use(express.static(path.join(__dirname, "public")));

// ─── Rate Limiting ────────────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,                   // max 30 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please wait a few minutes before trying again.",
  },
});
app.use("/ask-ai", limiter);

// ─── Helper: build system prompt ─────────────────────────────────────────────
function buildPrompt(problem, hintLevel = 1) {
  const levelNote =
    hintLevel === 1
      ? "Give a very small nudge — just enough to start thinking in the right direction."
      : hintLevel === 2
      ? "Give a moderately detailed hint — mention the key data structure or algorithm family."
      : "Give a clear directional hint — describe the high-level strategy without writing code.";

  return `You are a DSA tutor. Given the following coding problem, respond ONLY in valid JSON with exactly these three keys:
{
  "hint": "small hint only, no full solution",
  "approach": "step by step idea",
  "complexity": "time and space complexity"
}

Hint level: ${hintLevel}/3. ${levelNote}
Do NOT provide full code. Do NOT add any text outside the JSON object.

Problem:
${problem}`;
}

// ─── POST /ask-ai ─────────────────────────────────────────────────────────────
app.post("/ask-ai", async (req, res) => {
  const { problem, hintLevel = 1 } = req.body;

  // ── Input validation ──────────────────────────────────────────────────────
  if (!problem || typeof problem !== "string") {
    return res.status(400).json({ error: "A 'problem' string is required." });
  }

  const trimmed = problem.trim();

  if (trimmed.length === 0) {
    return res.status(400).json({ error: "Problem text cannot be empty." });
  }

  if (trimmed.length < 20) {
    return res
      .status(400)
      .json({ error: "Problem description is too short. Please paste the full problem." });
  }

  if (trimmed.length > 8000) {
    return res
      .status(400)
      .json({ error: "Problem text is too long (max 8000 characters)." });
  }

  const level = parseInt(hintLevel, 10);
  if (isNaN(level) || level < 1 || level > 3) {
    return res.status(400).json({ error: "hintLevel must be 1, 2, or 3." });
  }

  // ── Call OpenAI ───────────────────────────────────────────────────────────
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: buildPrompt(trimmed, level),
        },
      ],
      temperature: 0.4,
      max_tokens: 700,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content;

    if (!raw) {
      return res.status(502).json({ error: "Empty response from AI. Please try again." });
    }

    // ── Safe JSON parse ───────────────────────────────────────────────────
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return res
        .status(502)
        .json({ error: "AI returned malformed JSON. Please try again." });
    }

    // ── Validate expected keys ────────────────────────────────────────────
    const { hint, approach, complexity } = parsed;
    if (!hint || !approach || !complexity) {
      return res
        .status(502)
        .json({ error: "AI response was missing required fields. Please try again." });
    }

    return res.json({
      hint: String(hint),
      approach: String(approach),
      complexity: String(complexity),
      hintLevel: level,
    });
  } catch (err) {
    // OpenAI API errors
    if (err?.status === 401) {
      return res.status(500).json({ error: "Invalid OpenAI API key. Check your .env file." });
    }
    if (err?.status === 429) {
      return res
        .status(429)
        .json({ error: "OpenAI rate limit reached. Please wait a moment and try again." });
    }
    if (err?.status === 503) {
      return res.status(503).json({ error: "OpenAI service is temporarily unavailable." });
    }

    console.error("OpenAI Error:", err?.message || err);
    return res.status(500).json({ error: "An unexpected server error occurred." });
  }
});

// ─── Catch-all: serve index.html for unknown routes ───────────────────────────
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅  LeetCode AI Helper running at http://localhost:${PORT}\n`);
});
