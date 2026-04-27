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

// clean input
function cleanProblem(problem) {
  return problem
    .replace(/Easy|Medium|Hard/g, "")
    .replace(/Topics|Companies/g, "")
    .replace(/premium_lock_icon/g, "")
    .trim();
}

// prompt logic (🔥 NEW FEATURE)
function buildPrompt(problem, level) {
  if (level < 4) {
    return `
You are a DSA mentor.

Give Hint Level ${level}.

DO NOT give full solution.

Format:

Hint:
...

Approach:
...

Complexity:
...

Problem:
${problem}
`;
  } else {
    return `
You are a DSA expert.

Give FULL solution.

Include:
- Explanation
- Code (C++ or Python)
- Complexity

Problem:
${problem}
`;
  }
}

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
        hint: "Think about frequency of elements.",
        approach: "Use counting or voting.",
        complexity: "O(n)",
      });
    }

    // 👉 if final level → send full answer
    if (hintLevel >= 4) {
      return res.json({
        hint: "Full Solution 👇",
        approach: text,
        complexity: "",
      });
    }

    // normal parsing
    const hint = text.split("Hint:")[1]?.split("Approach:")[0]?.trim();
    const approach = text.split("Approach:")[1]?.split("Complexity:")[0]?.trim();
    const complexity = text.split("Complexity:")[1]?.trim();

    res.json({
      hint: hint || "Try identifying patterns.",
      approach: approach || "Think step by step.",
      complexity: complexity || "O(n)",
      hintLevel,
    });

  } catch (err) {
    console.error(err.message);

    res.json({
      hint: "Think about most frequent element.",
      approach: "Use Boyer-Moore Voting Algorithm.",
      complexity: "O(n)",
    });
  }
});

app.get("/", (req, res) => {
  res.send("🚀 Backend running");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});