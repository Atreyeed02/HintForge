<div align="center">

# ⚡ HintForge
### Cybernetic DSA Architect

Paste any LeetCode problem → get progressive AI-powered hints that guide your thinking **without spoiling the solution.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-hintforge.onrender.com-4CAF50?style=for-the-badge)](https://leetcode-ai-helper.onrender.com)
[![Status](https://img.shields.io/badge/Status-Active%20Development-orange?style=for-the-badge)]()
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)]()

</div>

---

## The Problem

Most developers who get stuck on LeetCode do one of two things — stare at the screen for an hour, or immediately look up the solution and learn nothing.

HintForge is the middle ground: **AI-powered hints that guide your thinking without giving away the answer.**

---

## Features

| Feature | Description |
|---|---|
| ⚡ 4-level progressive hints | Hint → Deep Hint → Approach → Full Answer — unlock on demand |
| 🔥 Day streak tracker | Stay consistent with a daily solve streak |
| ⏱️ Live solve timer | Track how long you spend on each problem |
| 🗺️ Approach guidance | High-level strategy — no code spoilers |
| 🔒 Secure API handling | OpenAI key lives only on the server, never exposed to the browser |
| 🛡️ Rate limiting | 30 requests per 15 minutes per IP — abuse-proof |
| ✅ Input validation | Both client-side and server-side checks |
| 🔐 Authentication | Email/password + Google OAuth (JWT-based) — in progress |

---

## Tech Stack

**Frontend**
- HTML, CSS, JavaScript
- Cyberpunk-themed custom UI (HintForge design system)
- Material Icons

**Backend**
- Node.js + Express.js
- MongoDB + Mongoose
- Groq API (LLaMA 3 — fast inference)
- Passport.js (Google OAuth 2.0)
- JWT (jsonwebtoken) + bcryptjs
- Express rate-limiter

**DevOps**
- Deployed on Render
- Environment variables for all secrets — API key never touches the client

---

## Architecture

```
Client (Browser)
    │
    │  HTTPS + HttpOnly Cookie
    ▼
Express Server (Render)
    ├── /api/auth       → Register / Login / Google OAuth / JWT
    ├── /api/hints      → AI hint generation (protected route)
    │       │
    │       ├── Rate Limiter (30 req / 15 min / IP)
    │       ├── Input Validator
    │       └── OpenAI API call (server-side only — key never exposed)
    │
    └── MongoDB Atlas (User data + streak tracking)
```

---

## Getting Started

### Prerequisites
- Node.js v18+
- MongoDB URI (Atlas free tier works)
- OpenAI API key
- Google OAuth credentials (from Google Cloud Console)

### Installation

```bash
# Clone the repo
git clone https://github.com/Atreyeed02/leetcode-ai-helper.git
cd leetcode-ai-helper

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Fill in your keys in .env

# Start the server
npm run dev
```

### Environment Variables

```env
MONGO_URI=
OPENAI_API_KEY=
JWT_SECRET=
JWT_EXPIRE=7d
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=
SESSION_SECRET=
CLIENT_URL=
PORT=5000
```

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register with email & password |
| POST | `/api/auth/login` | Login with email & password |
| GET | `/api/auth/google` | Initiate Google OAuth |
| GET | `/api/auth/google/callback` | Google OAuth callback |
| GET | `/api/auth/me` | Get current user (protected) |
| POST | `/api/auth/logout` | Logout & clear cookie |

### Hints
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/hints` | Generate AI hint for a problem (protected) |

---

## Project Status

```
✅ Frontend UI complete (cyberpunk design system)
✅ 4-level progressive hint engine
✅ Streak tracker + solve timer
✅ Rate limiting & input validation
✅ Server-side API key protection
✅ Deployed on Render
🔄 Authentication system (JWT + Google OAuth) — in progress
⏳ User hint history
⏳ Saved problems dashboard
```

---

## What I Learned Building This

- How to keep API keys secure — server-side only, never in the browser
- Implementing Google OAuth 2.0 with Passport.js + JWT
- Rate limiting strategies to prevent API abuse
- Structuring a Node.js/Express backend with clean separation (routes, middleware, models, utils)
- Deploying and managing a full-stack app on Render with environment configs

---

## Author

**Atreyee Debnath**
B.Tech Computer Science @ KIIT University (2024–2028)

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=flat&logo=linkedin)](https://linkedin.com/in/atreyeedebnath)
[![GitHub](https://img.shields.io/badge/GitHub-Follow-181717?style=flat&logo=github)](https://github.com/Atreyeed02)

---

<div align="center">
  <sub>Built with curiosity and a lot of LeetCode frustration. 🔥</sub>
</div>
