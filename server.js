import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ✅ IMPORTANT (Render fix)
app.set("trust proxy", 1);

// Middleware
app.use(cors());
app.use(express.json());

// Rate limit
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
});
app.use(limiter);

// ✅ Gemini setup
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash", // ✅ correct model
});

// 🔥 Prompt builder
function buildPrompt(problem, hintLevel) {
  return `
You are a DSA mentor. Give structured hints only (not full solution).

Return ONLY JSON like:
{
  "hint": "...",
  "approach": "...",
  "complexity": "..."
}

Problem:
${problem}

Hint Level: ${hintLevel}
`;
}

// 🔥 Clean input (important)
function cleanProblem(problem) {
  return problem
    .replace(/Easy|Medium|Hard/g, "")
    .replace(/Topics|Companies/g, "")
    .replace(/premium_lock_icon/g, "")
    .trim();
}

// ✅ MAIN API
app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem) {
      return res.status(400).json({ error: "Problem is required" });
    }

    const cleaned = cleanProblem(problem);

    // ✅ Gemini call (NEW FORMAT)
    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: buildPrompt(cleaned, hintLevel) }],
        },
      ],
    });

    // ✅ Extract text safely
    let text;
    try {
      text = result.response.text();
    } catch {
      text =
        result.response?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    }

    if (!text) {
      console.error("No AI response:", result);
      return res.status(500).json({ error: "AI response empty" });
    }

    // ✅ Extract JSON using regex
    const match = text.match(/\{[\s\S]*\}/);

    if (!match) {
      console.error("No JSON found:", text);
      return res.status(500).json({ error: "Invalid AI response format" });
    }

    let parsed;

    try {
      parsed = JSON.parse(match[0]);
    } catch (e) {
      console.error("JSON parse error:", e.message);
      console.error("Extracted JSON:", match[0]);
      console.error("Full AI response:", text);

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

// Start server
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});