import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.set("trust proxy", 1);

// 🔥 CHECK API KEY FIRST
if (!process.env.GEMINI_API_KEY) {
  console.error("❌ GEMINI_API_KEY missing");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ✅ SAFE MODEL (MOST STABLE)
const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash",
});

app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem) {
      return res.status(400).json({ error: "No problem provided" });
    }

    const prompt = `
You are a DSA tutor.

STRICT RULES:
- Level 1: very small hint
- Level 2: deeper hint
- Level 3: approach only (no code)
- Level 4: full code + explanation

Do NOT repeat same hint.

Level: ${hintLevel}

Problem:
${problem}
`;

    const result = await model.generateContent(prompt);

    // 🔥 SAFE EXTRACTION
    const response = result.response;
    const text = response.text();

    console.log("AI Response:", text);

    res.json({ response: text });

  } catch (err) {
    console.error("🔥 FULL ERROR:", err);

    res.status(500).json({
      error: err.message || "Server error",
    });
  }
});

// ✅ HEALTH CHECK ROUTE
app.get("/", (req, res) => {
  res.send("Backend running 🚀");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});