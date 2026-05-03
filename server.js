import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Groq from "groq-sdk";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors({ origin: "*", methods: ["GET", "POST"], allowedHeaders: ["Content-Type"] }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const GROQ_KEY = process.env.GROQ_API_KEY;
if (!GROQ_KEY) {
  console.error("❌ GROQ_API_KEY is missing.");
} else if (GROQ_KEY.includes("--")) {
  console.error("❌ GROQ_API_KEY looks redacted.");
} else {
  console.log("✅ GROQ_API_KEY loaded.");
}

const groq = new Groq({ apiKey: GROQ_KEY || "" });

app.post("/ask-ai", (req, res) => {
  if (!GROQ_KEY || GROQ_KEY.includes("--")) {
    return res.status(500).json({ error: "API key is missing or invalid." });
  }
  handleAskAI(req, res).catch(err => {
    console.error("🔥 Uncaught route error:", err.message);
    if (!res.headersSent) res.status(500).json({ error: "Unexpected server error." });
  });
});

app.post("/detect-difficulty", (req, res) => {
  if (!GROQ_KEY || GROQ_KEY.includes("--")) {
    return res.status(500).json({ error: "API key is missing or invalid." });
  }
  handleDetectDifficulty(req, res).catch(err => {
    console.error("🔥 Uncaught route error:", err.message);
    if (!res.headersSent) res.status(500).json({ error: "Unexpected server error." });
  });
});

// Auth Routes (Mock for now)
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  console.log(`🔑 Login attempt: ${email}`);
  // In a real app, you'd verify against a database here
  res.json({ success: true, message: "Welcome to the Forge!" });
});

app.post("/api/auth/signup", (req, res) => {
  const { email, password, name } = req.body;
  console.log(`📝 Signup attempt: ${email}`);
  res.json({ success: true, message: "Apprentice registered!" });
});

async function handleAskAI(req, res) {
  const { problem, hintLevel, language } = req.body;

  if (!problem || !hintLevel) {
    return res.status(400).json({ error: "Missing problem or hintLevel in request body." });
  }

  let decodedProblem = problem;
  try {
    decodedProblem = decodeURIComponent(escape(Buffer.from(problem, "base64").toString("binary")));
  } catch { }

  console.log(`📥 Ask AI Level ${hintLevel}: "${decodedProblem.slice(0, 60)}..."`);

  let prompt = `
You are HintForge — a strict DSA and technical interview preparation tutor.

STRICT RULES:
1. You ONLY answer questions related to:
   - Data Structures & Algorithms (arrays, linked lists, trees, graphs, DP, sorting, searching, recursion, etc.)
   - Coding problems (LeetCode, HackerRank, Codeforces, competitive programming, etc.)
   - Technical interview preparation (system design, complexity analysis, bit manipulation, etc.)
   - Core Computer Science concepts (OOP, OS, DBMS, Computer Networks, etc.)

2. If the input is NOT related to any of the above — for example: general knowledge, politics, entertainment, food, jokes, relationships, or anything non-technical — respond ONLY with this exact message and nothing else:
   "⚠️ HintForge only helps with DSA problems, coding challenges, and technical interview prep."

3. Do NOT be helpful for off-topic questions. Do NOT explain. Just return the exact message above.
`;

  if (hintLevel === 4) {
    const lang = language || "the most appropriate language";
    prompt += `
4. For Level 4, you MUST return your response in EXACTLY this format, using ${lang}:
  ##DRY_RUN##
  [step-by-step dry run with a concrete example, variable states, iterations]
  ##CODE##
  [clean well-commented paste-ready code in ${lang}, with time and space complexity as comments at the top. NO markdown backticks]
`;
  } else {
    prompt += `
4. For valid DSA/technical problems, follow these hint levels strictly:
   Level 1 → tiny nudge, 2-3 lines max, no technique name
   Level 2 → deeper hint, name the data structure or algorithm pattern to use
   Level 3 → full approach only, step-by-step, NO code whatsoever

5. Do NOT repeat content from earlier levels.
`;
  }

  prompt += `
Current Level: ${hintLevel}

Problem:
${decodedProblem}
`;

  const maxTokens = hintLevel === 4 ? 2048 : 1024;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      max_tokens: maxTokens,
    });

    const text = completion.choices[0].message.content;
    console.log("✅ AI response:", text?.slice(0, 80));
    return res.json({ response: text });

  } catch (err) {
    return handleGroqError(err, res);
  }
}

async function handleDetectDifficulty(req, res) {
  const { problem } = req.body;

  if (!problem) {
    return res.status(400).json({ error: "Missing problem in request body." });
  }

  let decodedProblem = problem;
  try {
    decodedProblem = decodeURIComponent(escape(Buffer.from(problem, "base64").toString("binary")));
  } catch { }

  console.log(`📥 Detect Difficulty: "${decodedProblem.slice(0, 60)}..."`);

  const prompt = `
Analyze the following Data Structures & Algorithms (DSA) problem and classify its difficulty strictly as exactly one word: "Easy", "Medium", or "Hard".
Do NOT provide any explanations, just the single word.

Problem:
${decodedProblem}
`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 10,
      temperature: 0.1,
    });

    const text = completion.choices[0].message.content.trim();
    
    // Ensure the response is exactly one of the three options, or default to Medium if unsure
    let difficulty = "Medium";
    if (/easy/i.test(text)) difficulty = "Easy";
    else if (/hard/i.test(text)) difficulty = "Hard";

    console.log(`✅ Difficulty detected: ${difficulty}`);
    return res.json({ difficulty });

  } catch (err) {
    return handleGroqError(err, res);
  }
}

function handleGroqError(err, res) {
  console.error("🔥 Groq error:", err.message);
  const msg = err.message || "";
  let userMessage = "Groq API error. Please try again.";
  let statusCode = 500;

  if (msg.includes("429") || msg.toLowerCase().includes("rate limit")) {
    userMessage = "Rate limit exceeded. Wait a few seconds and try again.";
    statusCode = 429;
  } else if (msg.includes("401") || msg.toLowerCase().includes("invalid api key")) {
    userMessage = "Invalid API key. Check your .env file.";
    statusCode = 403;
  } else if (msg.includes("404")) {
    userMessage = "Groq model not found.";
    statusCode = 404;
  }

  return res.status(statusCode).json({ error: userMessage });
}

app.use((err, req, res, _next) => {
  console.error("🔥 Express error handler:", err.message);
  if (!res.headersSent) res.status(500).json({ error: "Internal server error." });
});

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.originalUrl} not found.` });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`✅ Server running on port ${PORT}`));