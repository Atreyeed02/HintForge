import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as GitHubStrategy } from "passport-github2";
import cookieParser from "cookie-parser";
import crypto from "crypto";
import Groq from "groq-sdk";

import User from "./models/User.js";
import { requireAuth } from "./middleware/auth.js";
import { sendResetEmail } from "./utils/email.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

console.log("🚀 Starting Forge Backend OVERHAUL...");

// --- MongoDB URI Validation ---
const validateMongoURI = (uri) => {
  if (!uri) return { valid: false, reason: "MONGO_URI is missing" };
  if (!uri.startsWith("mongodb+srv://")) return { valid: false, reason: "Must start with 'mongodb+srv://'" };
  if (uri.includes("<password>")) return { valid: false, reason: "Contains placeholder '<password>'" };

  const pathPart = uri.split("/")[3] || "";
  const dbName = pathPart.split("?")[0];
  if (!dbName) return { valid: false, reason: "Database name missing in URI path (e.g., ...mongodb.net/forge_db)" };

  return { valid: true, dbName };
};

const MONGO_URI = process.env.MONGO_URI;
const uriStatus = validateMongoURI(MONGO_URI);

if (!uriStatus.valid) {
  console.error(`🔥 FATAL: Invalid MONGO_URI - ${uriStatus.reason}`);
  const maskedURI = MONGO_URI ? MONGO_URI.replace(/:([^@]+)@/, ":****@") : "undefined";
  console.log(`💡 Provided URI: ${maskedURI}`);
}

// --- Connect to MongoDB with Retry ---
let dbState = "disconnected";
const connectWithRetry = async (attempt = 1) => {
  if (!uriStatus.valid) return;
  try {
    console.log(`🔌 Attempting MongoDB connection (Attempt ${attempt}/3)...`);
    await mongoose.connect(MONGO_URI);
    console.log(`✅ MongoDB Connected to ${uriStatus.dbName}`);
    dbState = "connected";
  } catch (err) {
    console.error(`❌ MongoDB Connection Error (Attempt ${attempt}):`, err.message);
    if (attempt < 3) {
      console.log("🔄 Retrying in 5 seconds...");
      setTimeout(() => connectWithRetry(attempt + 1), 5000);
    } else {
      console.error("🔥 Max connection attempts reached. Manual intervention required.");
      dbState = "error";
    }
  }
};

connectWithRetry();

// --- Middleware ---
app.use(express.json());
app.use(cookieParser());

const allowedOrigins = [
  "https://leetcode-ai-helper.vercel.app",
  "https://leetcode-ai-helper.onrender.com",
  "http://localhost:5173",
  "http://localhost:5000"
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(passport.initialize());
app.use(express.static(path.join(__dirname, "public")));

// --- Helper: JWT Token ---
const generateToken = (id) => {
  const secret = process.env.JWT_SECRET || "fallback_forge_secret_332211";
  return jwt.sign({ id: id.toString() }, secret, { expiresIn: "7d" });
};

// --- Passport OAuth Logic ---
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/auth/google/callback"
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const email = profile.emails[0].value.toLowerCase();
      let user = await User.findOne({ email });
      if (!user) {
        user = await User.create({
          name: profile.displayName,
          email,
          provider: "google",
          providerId: profile.id,
          avatar: profile.photos[0]?.value
        });
      }
      return done(null, user);
    } catch (err) {
      return done(err, null);
    }
  }));
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  passport.use(new GitHubStrategy({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: "/auth/github/callback",
    scope: ["user:email"]
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const email = (profile.emails?.[0]?.value || profile.username + "@github.com").toLowerCase();
      let user = await User.findOne({ email });
      if (!user) {
        user = await User.create({
          name: profile.displayName || profile.username,
          email,
          provider: "github",
          providerId: profile.id,
          avatar: profile.photos?.[0]?.value
        });
      }
      return done(null, user);
    } catch (err) {
      return done(err, null);
    }
  }));
}

// --- Health Route ---
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    mongodb: dbState,
    timestamp: new Date()
  });
});

// =============================================================
// AUTH ROUTES (unchanged)
// =============================================================

app.post("/auth/register", async (req, res) => {
  console.log("📥 [POST /auth/register] Body:", { ...req.body, password: "***" });
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      console.log("❌ Registration Failed: Missing fields");
      return res.status(400).json({ error: "Name, email, and password are required." });
    }
    if (mongoose.connection.readyState !== 1) {
      console.log("❌ Registration Failed: Database not connected. State:", mongoose.connection.readyState);
      return res.status(503).json({ error: "Database connection in progress. Please try again in 10 seconds." });
    }
    console.log("🔍 Checking if user exists...");
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      console.log("❌ Registration Failed: Email already taken");
      return res.status(409).json({ error: "Email already registered." });
    }
    console.log("🔐 Hashing password...");
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    console.log("💾 Saving user to MongoDB...");
    const user = await User.create({ name, email: email.toLowerCase(), password: hashedPassword });
    console.log("🎟️ Generating session token...");
    const token = generateToken(user._id);
    console.log("✅ Registration Successful for:", email);
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, streak: user.streak, problemsSolved: user.problemsSolved }
    });
  } catch (err) {
    console.error("🔥 CRITICAL REGISTRATION ERROR:", err);
    res.status(500).json({ error: "Forge internal error: " + err.message });
  }
});

app.post("/auth/login", async (req, res) => {
  console.log("📥 [POST /auth/login] Attempt for:", req.body.email);
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password required." });
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: "Database connecting. Try again shortly." });
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      console.log("❌ Login Failed: User not found");
      return res.status(401).json({ error: "Invalid email or password." });
    }
    if (user.provider !== "local") {
      return res.status(401).json({ error: `Please log in using ${user.provider}.` });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log("❌ Login Failed: Password mismatch");
      return res.status(401).json({ error: "Invalid email or password." });
    }
    console.log("✅ Login Successful:", email);
    const token = generateToken(user._id);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, streak: user.streak, problemsSolved: user.problemsSolved }
    });
  } catch (err) {
    console.error("🔥 LOGIN ERROR:", err);
    res.status(500).json({ error: "Forge internal error." });
  }
});

app.get("/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));
app.get("/auth/google/callback", passport.authenticate("google", { session: false }), (req, res) => {
  const token = generateToken(req.user._id);
  res.redirect(`${process.env.CLIENT_URL || "https://leetcode-ai-helper.vercel.app"}?token=${token}`);
});

app.get("/auth/github", passport.authenticate("github", { scope: ["user:email"] }));
app.get("/auth/github/callback", passport.authenticate("github", { session: false }), (req, res) => {
  const token = generateToken(req.user._id);
  res.redirect(`${process.env.CLIENT_URL || "https://leetcode-ai-helper.vercel.app"}?token=${token}`);
});

app.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch profile." });
  }
});

app.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.json({ message: "If that email exists, a reset link was sent." });
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
    user.resetToken = hashedToken;
    user.resetTokenExpiry = Date.now() + 3600000;
    await user.save();
    await sendResetEmail(email, rawToken);
    res.json({ message: "If that email exists, a reset link was sent." });
  } catch (err) {
    res.status(500).json({ error: "Internal error." });
  }
});

app.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({ resetToken: hashedToken, resetTokenExpiry: { $gt: Date.now() } });
    if (!user) return res.status(400).json({ error: "Invalid or expired token." });
    user.password = await bcrypt.hash(newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();
    res.json({ message: "Password reset successful." });
  } catch (err) {
    res.status(500).json({ error: "Internal error." });
  }
});

app.post("/auth/increment-solved", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    user.problemsSolved += 1;
    const today = new Date().toDateString();
    const lastDate = user.lastSolvedDate ? user.lastSolvedDate.toDateString() : null;
    if (lastDate !== today) {
      user.solvedToday = 1;
      user.streak += 1;
    } else {
      user.solvedToday += 1;
    }
    user.lastSolvedDate = new Date();
    await user.save();
    res.json({ streak: user.streak, problemsSolved: user.problemsSolved });
  } catch (err) {
    res.status(500).json({ error: "Stats update failed." });
  }
});

// =============================================================
// GROQ AI ROUTES (unchanged)
// =============================================================

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel, language } = req.body;
    if (!problem) return res.status(400).json({ error: "Problem description is required." });
    let decodedProblem = "";
    try { decodedProblem = Buffer.from(problem, "base64").toString("utf-8"); }
    catch { decodedProblem = problem; }

    const systemPrompt = `You are HintForge, a world-class DSA tutor.
    RULES:
    1. If the problem is NOT about Data Structures and Algorithms (DSA), strictly return: "⚠️ HintForge only helps with DSA problems. Please provide a coding challenge."
    2. If hintLevel is 4, you MUST return the response with exactly these two sections:
       ##DRY_RUN##
       [Step-by-step logic and dry run here]
       
       ##CODE##
       [Complete solution in ${language || "Javascript"} here]
    3. For hintLevels 1-3, provide concise hints without full code.
    4. Never include extra conversational filler.`;

    const completion = await groq.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Hint Level: ${hintLevel}\nProblem: ${decodedProblem}` }
      ],
      model: "llama-3.3-70b-versatile",
      max_tokens: 2048,
      temperature: 0.3
    });

    res.json({ response: completion.choices[0].message.content });
  } catch (err) {
    console.error("🔥 AI FORGE ERROR:", err);
    res.status(500).json({ error: "The AI Forge is cooling down. Please try again." });
  }
});

app.post("/detect-difficulty", async (req, res) => {
  try {
    const { problem } = req.body;
    if (!problem) return res.status(400).json({ error: "Problem description required." });
    let decodedProblem = "";
    try { decodedProblem = Buffer.from(problem, "base64").toString("utf-8"); }
    catch { decodedProblem = problem; }

    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: `Classify this DSA problem as exactly one word: "Easy", "Medium", or "Hard". Problem: ${decodedProblem}` }],
      model: "llama-3.3-70b-versatile"
    });

    const difficulty = completion.choices[0].message.content.trim().split(" ")[0].replace(/[^a-zA-Z]/g, "");
    res.json({ difficulty: ["Easy", "Medium", "Hard"].includes(difficulty) ? difficulty : "Medium" });
  } catch (err) {
    console.error("🔥 DIFFICULTY DETECTION ERROR:", err);
    res.status(500).json({ error: "Difficulty assessment failed." });
  }
});

// =============================================================
// STITCH MCP ROUTES  ← NEW
// =============================================================

const STITCH_API_KEY  = process.env.STITCH_API_KEY || "AQ.Ab8RN6LiHPRWxEBYOhNDUma4PMkVQWadR1dh_Ax_9NV3Z_Stdg";
const STITCH_MCP_URL  = process.env.STITCH_MCP_URL || "https://stitch.googleapis.com/mcp";

const STITCH_SYSTEM_PROMPT = `You are a world-class UI/UX Design Assistant connected to Google Stitch via MCP.
You help users manage and build their frontend UI designs, screens, variants, and design systems for HintForge.
Use the Stitch MCP tools to fetch and manipulate real project design data (like listing projects, fetching screen details, generating screens, creating screen variants, and updating design systems) whenever relevant to the user's request.
Provide beautiful, detailed descriptions of designs, screens, and variants. If you are generating a screen or editing screens, explain the design choices you made.
Always keep track of the projectId you are working with. The default or active project is usually the HintForge AI Dashboard (projects/11628706599933815741). If the user asks for design systems, projects, or screens, call the appropriate tools to fetch the actual live data.`;

async function callStitchMCP(method, params = {}) {
  const res = await fetch(STITCH_MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": STITCH_API_KEY
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: method,
      params: params
    })
  });
  if (!res.ok) {
    throw new Error(`Stitch MCP HTTP error: ${res.status}`);
  }
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || JSON.stringify(data.error));
  }
  return data.result;
}

// Stitch dashboard health
app.get("/api/health", async (req, res) => {
  let stitchStatus = "disconnected";
  try {
    const result = await callStitchMCP("tools/list");
    if (result && result.tools) {
      stitchStatus = "connected";
    }
  } catch (err) {
    console.error("Stitch health check failed:", err.message);
  }
  
  res.json({
    status: "ok",
    mongodb: dbState,
    model: "llama-3.3-70b-versatile",
    stitch_mcp: stitchStatus,
    timestamp: new Date().toISOString()
  });
});

// Chat — proxies to Groq with Stitch MCP tools
app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages array is required." });
  }

  // Normalize message history for Groq (convert blocks array back to simple string)
  const normalizedMessages = messages.map(m => {
    let content = "";
    if (typeof m.content === "string") {
      content = m.content;
    } else if (Array.isArray(m.content)) {
      content = m.content
        .filter(b => b.type === "text")
        .map(b => b.text)
        .join("\n");
    }
    return { role: m.role, content };
  });

  try {
    // 1. Fetch available tools from Stitch MCP
    const stitchToolsResult = await callStitchMCP("tools/list");
    const groqTools = (stitchToolsResult.tools || [])
      .filter(t => t.name !== "create_design_system" && t.name !== "update_design_system") // Filter out huge schemas to avoid Groq TPM limits
      .map(t => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.inputSchema || { type: "object", properties: {} }
        }
      }));

    // 2. Setup messages array for Groq
    let currentMessages = [
      { role: "system", content: STITCH_SYSTEM_PROMPT },
      ...normalizedMessages
    ];

    const toolUses = [];
    const toolResults = [];
    let loop = true;
    let maxIterations = 5;
    let finalAssistantText = "";

    // 3. Execution loop
    while (loop && maxIterations > 0) {
      maxIterations--;

      const completion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: currentMessages,
        tools: groqTools.length > 0 ? groqTools : undefined,
        tool_choice: groqTools.length > 0 ? "auto" : undefined
      });

      const responseMessage = completion.choices[0].message;
      currentMessages.push(responseMessage);

      if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
        for (const toolCall of responseMessage.tool_calls) {
          const toolName = toolCall.function.name;
          const toolArgs = JSON.parse(toolCall.function.arguments);

          console.log(`[Stitch MCP Agent] Calling tool ${toolName} with args:`, toolArgs);

          // Save the tool call representation to return to the UI
          toolUses.push({
            type: "mcp_tool_use",
            name: toolName,
            input: toolArgs
          });

          let resultText = "";
          try {
            const result = await callStitchMCP("tools/call", {
              name: toolName,
              arguments: toolArgs
            });

            // Extract text from result
            if (result && Array.isArray(result.content)) {
              resultText = result.content.map(c => c.text || JSON.stringify(c)).join("\n");
            } else {
              resultText = JSON.stringify(result);
            }
          } catch (toolErr) {
            console.error(`Error calling Stitch MCP tool ${toolName}:`, toolErr);
            resultText = `Error: ${toolErr.message}`;
          }

          // Save the tool result to return to the UI
          toolResults.push({
            type: "mcp_tool_result",
            name: toolName,
            content: [{ type: "text", text: resultText }]
          });

          // Append tool response to the LLM context
          currentMessages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            name: toolName,
            content: resultText
          });
        }
      } else {
        finalAssistantText = responseMessage.content || "";
        loop = false;
      }
    }

    // Format content blocks for frontend
    const contentBlocks = [];
    for (let i = 0; i < toolUses.length; i++) {
      contentBlocks.push(toolUses[i]);
      contentBlocks.push(toolResults[i]);
    }

    if (finalAssistantText) {
      contentBlocks.push({
        type: "text",
        text: finalAssistantText
      });
    }

    return res.json({ content: contentBlocks });

  } catch (err) {
    console.error("[/api/chat] Error in Groq Stitch Agent loop:", err);
    return res.status(500).json({ error: err.message || "Internal server error." });
  }
});

// =============================================================
// ERROR HANDLERS (unchanged)
// =============================================================

app.use((req, res) => {
  res.status(404).json({ error: "Forge route not found." });
});

app.use((err, req, res, next) => {
  console.error("🔥 GLOBAL FORGE ERROR:", err.stack);
  res.status(500).json({
    error: "Something went wrong in the Forge.",
    message: process.env.NODE_ENV === "development" ? err.message : "Internal Server Error"
  });
});

app.listen(PORT, () => console.log(`🚀 Forge Cooling Systems online at port ${PORT}`));