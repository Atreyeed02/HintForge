import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// 🔥 IMPORTANT for Render
app.set("trust proxy", true);

// ✅ CHECK KEY
if (!process.env.GEMINI_API_KEY) {
  console.error("❌ GEMINI_API_KEY is missing");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ✅ MOST STABLE MODEL RIGHT NOW
const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash",
});

app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem || !hintLevel) {
      return res.status(400).json({ error: "Missing input" });
    }

    const prompt = `
You are a DSA tutor.

Rules:
Level 1 → very small hint
Level 2 → deeper hint
Level 3 → approach only (NO code)
Level 4 → full code + explanation

Do NOT repeat hints.

Level: ${hintLevel}

Problem:
${problem}
`;

    const result = await model.generateContent(prompt);

    const text = result.response.text();

    console.log("AI:", text);

    res.json({ response: text });

  } catch (err) {
    console.error("🔥 ERROR:", err);

    res.status(500).json({
      error: err.message || "Server error",
    });
  }
});

// ✅ TEST ROUTE
app.get("/", (req, res) => {
  res.send("Backend working 🚀");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on ${PORT}`);
});