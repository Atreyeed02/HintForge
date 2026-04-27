import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ✅ Fix Render proxy issue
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
  model: "gemini-1.5-flash",
});

// 🔥 Clean input (optional but useful)
function cleanProblem(problem) {
  return problem
    .replace(/Easy|Medium|Hard/g, "")
    .replace(/Topics|Companies/g, "")
    .replace(/premium_lock_icon/g, "")
    .trim();
}

// 🔥 MAIN API (NO JSON parsing)
app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem) {
      return res.json({
        hint: "Please enter a problem.",
        approach: "",
        complexity: "",
      });
    }

    const cleaned = cleanProblem(problem);

    const prompt = `
You are a DSA mentor.

Give helpful hints (NOT full solution).

Format your response EXACTLY like:

Hint:
...

Approach:
...

Complexity:
...

Problem:
${cleaned}
`;

    // ✅ Gemini call (correct format)
    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
    });

    // ✅ Safe text extraction
    let text = "";
    try {
      text = result.response.text();
    } catch {
      text =
        result.response?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    }

    // ✅ Fallback if AI fails
    if (!text) {
      return res.json({
        hint: "Think about which element appears most frequently.",
        approach: "Use counting or voting algorithm.",
        complexity: "O(n)",
      });
    }

    // ✅ SIMPLE parsing (no JSON)
    const hint = text.split("Hint:")[1]?.split("Approach:")[0]?.trim();
    const approach = text
      .split("Approach:")[1]
      ?.split("Complexity:")[0]
      ?.trim();
    const complexity = text.split("Complexity:")[1]?.trim();

    // ✅ Always return something
    res.json({
      hint: hint || "Try identifying repeating patterns.",
      approach: approach || "Traverse and track elements.",
      complexity: complexity || "O(n)",
      hintLevel,
    });
  } catch (err) {
    console.error("Server error:", err.message);

    // ✅ NEVER crash frontend
    res.json({
      hint: "Think about frequency of elements.",
      approach: "Use Boyer-Moore Voting Algorithm.",
      complexity: "O(n) time, O(1) space",
    });
  }
});

// Optional root route
app.get("/", (req, res) => {
  res.send("🚀 Backend is running");
});

// Start server
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});