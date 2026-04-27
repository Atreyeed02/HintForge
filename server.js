require("dotenv").config();
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Gemini Setup ─────────────────────────────────────────────
if (!process.env.GEMINI_API_KEY) {
  console.error("❌ GEMINI_API_KEY is missing. Check your .env file");
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ─── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "16kb" }));
app.use(express.static(path.join(__dirname, "public")));

// ─── Rate Limiting ────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
});
app.use("/ask-ai", limiter);

// ─── Prompt Builder ───────────────────────────────────────────
function buildPrompt(problem, hintLevel = 1) {
  const levelNote =
    hintLevel === 1
      ? "Give a very small hint."
      : hintLevel === 2
      ? "Give a moderate hint."
      : "Give a strong directional hint.";

  return `
You are a DSA tutor.

Return ONLY valid JSON. No extra text.

{
  "hint": "small hint only",
  "approach": "step by step idea",
  "complexity": "time and space complexity"
}

Hint Level: ${hintLevel}
${levelNote}

Problem:
${problem}
`;
}

// ─── Route ────────────────────────────────────────────────────
app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel = 1 } = req.body;

    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
    });

    const result = await model.generateContent(
      buildPrompt(problem, hintLevel)
    );

    let text = result.response.text();

    // 🔥 FIX: Extract JSON safely (Gemini adds extra text sometimes)
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}") + 1;

    if (start === -1 || end === -1) {
      return res.status(500).json({ error: "Invalid AI response format" });
    }

    text = text.slice(start, end);

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      console.error("JSON parse error:", text);
      return res.status(500).json({ error: "AI returned invalid JSON" });
    }

    res.json({
      hint: parsed.hint || "No hint generated",
      approach: parsed.approach || "No approach generated",
      complexity: parsed.complexity || "Not specified",
      hintLevel,
    });

  } catch (err) {
    console.error("Server error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── Start ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});