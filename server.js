import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();

// 🔥 FIXED CORS (IMPORTANT)
app.use(cors({
  origin: "*",
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"]
}));

app.use(express.json());

// 🔥 IMPORTANT for Render
app.set("trust proxy", true);

// ✅ CHECK API KEY
if (!process.env.GEMINI_API_KEY) {
  console.error("❌ GEMINI_API_KEY is missing");
}

// ✅ INIT GEMINI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ✅ STABLE MODEL
const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash"
});

// ✅ MAIN ROUTE
app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    console.log("Incoming:", problem?.slice(0, 50), "Level:", hintLevel);

    if (!problem || typeof hintLevel !== "number") {
      return res.status(400).json({ error: "Invalid input" });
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

    const text =
      result?.response?.candidates?.[0]?.content?.parts?.[0]?.text ||
      result?.response?.text?.() ||
      "No response";

    console.log("AI response:", text);

    res.json({ response: text });

  } catch (err) {
    console.error("🔥 ERROR:", err);
    res.status(500).json({
      error: err.message || "Server error",
    });
  }
});

// ✅ TEST ROUTE (IMPORTANT)
app.get("/", (req, res) => {
  res.send("Backend working 🚀");
});

// ✅ START SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});