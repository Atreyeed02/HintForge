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

// --- Debugging logs for startup ---
console.log("🚀 Starting Forge Backend...");
console.log("📂 Client URL:", process.env.CLIENT_URL);
console.log("📂 MongoDB URI length:", process.env.MONGO_URI ? process.env.MONGO_URI.length : 0);

let dbError = null;

// --- Connect to MongoDB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB Connection Successful");
    dbError = null;
  })
  .catch(err => {
    dbError = err.message;
    console.error("🔥 MongoDB Connection Error:", err.message);
    console.error("📋 Ensure your MONGO_URI is correct and Render's IP is whitelisted (0.0.0.0/0 for testing).");
  });

// --- Health Check ---
app.get("/health", (req, res) => {
  res.json({ 
    status: "Forge Online", 
    db: mongoose.connection.readyState,
    db_error: dbError || "none"
  });
});


// --- Middleware ---
const allowedOrigins = [
  process.env.CLIENT_URL,
  "https://leetcode-ai-helper.vercel.app",
  "https://leetcode-ai-helper.onrender.com"
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow same-origin requests or allowed origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`⚠️ CORS blocked for origin: ${origin}`);
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());
app.use(express.static(path.join(__dirname, "public")));

// --- Passport Config ---
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

// Google OAuth
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/auth/google/callback"
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      console.log("🌐 Google profile received:", profile.emails[0].value);
      let user = await User.findOne({ email: profile.emails[0].value.toLowerCase() });
      if (!user) {
        user = await User.create({
          name: profile.displayName,
          email: profile.emails[0].value.toLowerCase(),
          provider: "google",
          providerId: profile.id,
          avatar: profile.photos[0]?.value
        });
      }
      return done(null, user);
    } catch (err) {
      console.error("🔥 Google OAuth Error:", err.message);
      return done(err, null);
    }
  }));
}

// GitHub OAuth
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  passport.use(new GitHubStrategy({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: "/auth/github/callback",
    scope: ["user:email"]
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const email = profile.emails?.[0]?.value || `${profile.username}@github.com`;
      console.log("🌐 GitHub profile received:", email);
      let user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        user = await User.create({
          name: profile.displayName || profile.username,
          email: email.toLowerCase(),
          provider: "github",
          providerId: profile.id,
          avatar: profile.photos?.[0]?.value
        });
      }
      return done(null, user);
    } catch (err) {
      console.error("🔥 GitHub OAuth Error:", err.message);
      return done(err, null);
    }
  }));
}

// --- Auth Routes ---

app.post("/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    console.log(`📝 Registration attempt: ${email}`);

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Missing name, email, or password." });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      console.log("⚠️ Email already registered:", email);
      return res.status(409).json({ error: "Email already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword
    });

    console.log("✨ User created successfully:", email);
    const token = generateToken(user._id);
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, streak: user.streak, problemsSolved: user.problemsSolved }
    });
  } catch (err) {
    console.error("🔥 Registration Error:", err.message);
    res.status(500).json({ error: "Registration failed. Internal server error." });
  }
});

app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log(`🔑 Login attempt: ${email}`);

    if (!email || !password) return res.status(400).json({ error: "Email and password required." });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      console.log("⚠️ User not found:", email);
      return res.status(401).json({ error: "Invalid credentials." });
    }

    if (user.provider !== "local") {
      return res.status(401).json({ error: `Please log in with ${user.provider.charAt(0).toUpperCase() + user.provider.slice(1)}.` });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log("⚠️ Password mismatch for:", email);
      return res.status(401).json({ error: "Invalid credentials." });
    }

    console.log("✅ Login successful:", email);
    const token = generateToken(user._id);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, streak: user.streak, problemsSolved: user.problemsSolved }
    });
  } catch (err) {
    console.error("🔥 Login Error:", err.message);
    res.status(500).json({ error: "Login failed. Internal server error." });
  }
});

// OAuth Redirects
app.get("/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));
app.get("/auth/google/callback", passport.authenticate("google", { session: false }), (req, res) => {
  const token = generateToken(req.user._id);
  res.redirect(`${process.env.CLIENT_URL}?token=${token}`);
});

app.get("/auth/github", passport.authenticate("github", { scope: ["user:email"] }));
app.get("/auth/github/callback", passport.authenticate("github", { session: false }), (req, res) => {
  const token = generateToken(req.user._id);
  res.redirect(`${process.env.CLIENT_URL}?token=${token}`);
});

app.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: "Profile fetch failed." });
  }
});

app.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    console.log(`✉️ Forgot password request for: ${email}`);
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
    console.error("🔥 Forgot Password Error:", err.message);
    res.status(500).json({ error: "Internal server error." });
  }
});

app.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetToken: hashedToken,
      resetTokenExpiry: { $gt: Date.now() }
    });

    if (!user) return res.status(400).json({ error: "Invalid or expired token." });

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();

    res.json({ message: "Password reset successful. Please log in." });
  } catch (err) {
    console.error("🔥 Reset Password Error:", err.message);
    res.status(500).json({ error: "Internal server error." });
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
    console.log(`📈 Stats updated for ${user.email}. New streak: ${user.streak}`);
    res.json({ streak: user.streak, problemsSolved: user.problemsSolved, solvedToday: user.solvedToday });
  } catch (err) {
    console.error("🔥 Stats Update Error:", err.message);
    res.status(500).json({ error: "Could not update stats." });
  }
});

// --- AI Endpoints ---

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

app.post("/ask-ai", async (req, res) => {
  try {
    const { problem, hintLevel, language } = req.body;
    console.log(`🤖 AI Request: Level ${hintLevel} in ${language}`);
    
    let decodedProblem = "";
    try {
      decodedProblem = Buffer.from(problem, "base64").toString("utf-8");
    } catch { decodedProblem = problem; }

    const systemPrompt = `You are HintForge, a professional DSA tutor.
    ${hintLevel == 4 ? "Return response in EXACTLY this format (no extra text, no markdown backticks):" : "Help the user with a DSA problem."}
    If the problem is not about DSA, coding, or technical interviews, strictly return: "⚠️ HintForge only helps with DSA problems, coding challenges, and technical interview prep."`;

    let userPrompt = "";
    if (hintLevel == 1) userPrompt = `Give a tiny 2-3 line nudge for this problem: ${decodedProblem}`;
    else if (hintLevel == 2) userPrompt = `Give a hint that mentions the specific data structure or pattern needed for: ${decodedProblem}`;
    else if (hintLevel == 3) userPrompt = `Give a full conceptual approach for this problem, but do NOT provide any code: ${decodedProblem}`;
    else if (hintLevel == 4) userPrompt = `Provide a full solution for the problem below in ${language}.
    Format:
    ##DRY_RUN##
    [step by step dry run with a concrete example showing variable states]
    ##CODE##
    [clean commented paste-ready code in ${language}, time+space complexity as comments at top]
    
    Problem: ${decodedProblem}`;

    const completion = await groq.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      model: "llama-3.3-70b-versatile",
      max_tokens: 2048
    });

    res.json({ response: completion.choices[0].message.content });
  } catch (err) {
    console.error("🔥 AI Forge Error:", err.message);
    res.status(500).json({ error: "AI Forge is currently cooling down. Try again later." });
  }
});

app.post("/detect-difficulty", async (req, res) => {
  try {
    const { problem } = req.body;
    let decodedProblem = Buffer.from(problem, "base64").toString("utf-8");

    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: `Classify this coding problem as exactly one word: Easy, Medium, or Hard. Problem: ${decodedProblem}` }],
      model: "llama-3.3-70b-versatile"
    });

    const difficulty = completion.choices[0].message.content.trim().replace(/[^a-zA-Z]/g, "");
    console.log(`📊 Detected difficulty: ${difficulty}`);
    res.json({ difficulty });
  } catch (err) {
    console.error("🔥 Difficulty Detection Error:", err.message);
    res.status(500).json({ error: "Failed to detect difficulty." });
  }
});

// --- Final Config ---

app.use((req, res) => res.status(404).json({ error: "Route not found." }));

app.use((err, req, res, next) => {
  console.error("🔥 Global Error Handler:", err.stack);
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error." });
  }
});

app.listen(PORT, () => console.log(`🚀 Forge cooling systems online at port ${PORT}`));