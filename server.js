import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Fix for Render / proxy environments
app.set("trust proxy", 1);

// Gemini setup
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash-latest",
});

// ================= ROUTE =================
app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem || !hintLevel) {
      return res.status(400).json({ error: "Missing problem or level" });
    }

    // 🔥 STRONG PROMPT (prevents same output issue)
    const prompt = `
You are a DSA tutor helping a student step-by-step.

STRICT RULES:
- NEVER give full answer before level 4
- Each level MUST be different and progressively deeper
- Be concise and clear

LEVEL BEHAVIOR:
Level 1 → Give a VERY SMALL hint (1 line)
Level 2 → Give a deeper hint (directional thinking)
Level 3 → Explain full APPROACH (NO code)
Level 4 → Give FULL CODE + explanation

Current Level: ${hintLevel}

Problem:
${problem}
`;

    const result = await model.generateContent(prompt);

    let text = result?.response?.text?.();

    if (!text) {
      throw new Error("Empty AI response");
    }

    // Clean response (optional but useful)
    text = text.trim();

    console.log(`✅ Level ${hintLevel} response:\n`, text);

    return res.json({
      success: true,
      response: text,
      level: hintLevel,
    });

  } catch (err) {
    console.error("❌ Server error:", err.message);

    return res.status(500).json({
      success: false,
      error: "AI request failed. Try again.",
    });
  }
});

// ================= START SERVER =================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});