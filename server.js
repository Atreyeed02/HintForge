import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
});
app.use(limiter);

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash",
});

// 🔥 CLEAN INPUT
function cleanProblem(problem) {
  return problem
    .replace(/Easy|Medium|Hard/g, "")
    .replace(/Topics|Companies/g, "")
    .replace(/premium_lock_icon/g, "")
    .trim();
}

// 🔥 SMART PROMPT (KEY FIX)
function buildPrompt(problem, level) {
  if (level === 1) {
    return `
Give ONLY a tiny hint (1-2 lines).
DO NOT give approach or solution.

Problem:
${problem}
`;
  }

  if (level === 2) {
    return `
Give a clearer hint and direction.
Still DO NOT give full solution.

Problem:
${problem}
`;
  }

  if (level === 3) {
    return `
Give detailed approach.
Explain logic clearly.
NO CODE.

Problem:
${problem}
`;
  }

  // 🔥 FINAL LEVEL
  return `
Give COMPLETE solution.

Include:
- Explanation
- Code (C++ or Python)
- Time & Space complexity

Problem:
${problem}
`;
}

app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel } = req.body;

    if (!problem) {
      return res.json({
        hint: "Paste a problem first.",
        approach: "",
        complexity: "",
      });
    }

    const cleaned = cleanProblem(problem);

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: buildPrompt(cleaned, hintLevel) }],
        },
      ],
    });

    let text = "";
    try {
      text = result.response.text();
    } catch {
      text =
        result.response?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    }

    if (!text) {
      return res.json({
        hint: "Try thinking about frequency.",
        approach: "Use counting or voting.",
        complexity: "O(n)",
      });
    }

    // 🔥 LEVEL 4 = FULL ANSWER
    if (hintLevel >= 4) {
      return res.json({
        hint: "🔥 Full Solution",
        approach: text,
        complexity: "",
      });
    }

    // 🔥 SIMPLE PARSING
    return res.json({
      hint: text,
      approach: "",
      complexity: "",
    });

  } catch (err) {
    console.error(err.message);

    res.json({
      hint: "Think about repeating elements.",
      approach: "",
      complexity: "",
    });
  }
});

app.get("/", (req, res) => {
  res.send("🚀 Backend running");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});