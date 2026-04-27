import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.set("trust proxy", 1);

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash-latest",
});

app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem || !hintLevel) {
      return res.status(400).json({ error: "Missing problem or level" });
    }

    const prompt = `
You are a DSA tutor helping a student step-by-step.

STRICT RULES:
- NEVER give full answer before level 4
- Each level MUST be different and progressively deeper
- Be concise

LEVEL BEHAVIOR:
Level 1 → VERY SMALL hint (1 line)
Level 2 → Deeper hint
Level 3 → Full approach (NO code)
Level 4 → FULL code + explanation

Current Level: ${hintLevel}

Problem:
${problem}
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    console.log("AI:", text);

    res.json({
      response: text.trim(),
    });

  } catch (err) {
    console.error("Server error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});