







































<div align="center">
  
<br/>


```
██╗  ██╗██╗███╗   ██╗████████╗███████╗ ██████╗ ██████╗  ██████╗ ███████╗
██║  ██║██║████╗  ██║╚══██╔══╝██╔════╝██╔═══██╗██╔══██╗██╔════╝ ██╔════╝
███████║██║██╔██╗ ██║   ██║   █████╗  ██║   ██║██████╔╝██║  ███╗█████╗  
██╔══██║██║██║╚██╗██║   ██║   ██╔══╝  ██║   ██║██╔══██╗██║   ██║██╔══╝  
██║  ██║██║██║ ╚████║   ██║   ██║     ╚██████╔╝██║  ██║╚██████╔╝███████╗
╚═╝  ╚═╝╚═╝╚═╝  ╚═══╝   ╚═╝   ╚═╝      ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝
```

### *AI hints that teach. Not spoil.*

<br/>

[![Live Demo](https://img.shields.io/badge/▶_Live_Demo-hintforge.onrender.com-00FF88?style=for-the-badge&labelColor=0A0A0A)](https://leetcode-ai-helper.onrender.com)
&nbsp;
[![Status](https://img.shields.io/badge/Status-Active_Development-FF6B35?style=for-the-badge&labelColor=0A0A0A)]()
&nbsp;
[![License](https://img.shields.io/badge/License-MIT-7B68EE?style=for-the-badge&labelColor=0A0A0A)]()

<br/>

</div>

---

## The Problem with How We Learn DSA

You hit a wall on a LeetCode problem. Two options:

**Option A:** Stare at it for 90 minutes, stress-spiral, give up.  
**Option B:** Google the solution, read someone's code, feel like you "kind of" get it, move on — and forget it by tomorrow.

Neither builds real skill.

**HintForge is the third option** — a Socratic hint engine that nudges your thinking forward without doing your thinking for you. Four escalating levels of guidance, unlocked one step at a time. You stay in the driver's seat.

---

## How It Works

Paste a LeetCode problem. HintForge generates a personalized hint sequence using AI (LLaMA 3 via Groq). Reveal only what you need.

```
┌─────────────────────────────────────────────────┐
│                                                 │
│   ⚡ LEVEL 1 — Hint                             │
│   A gentle nudge on what concept to think about │
│                          ↓ stuck? unlock more   │
│   🔥 LEVEL 2 — Deep Hint                        │
│   Narrows the approach without naming it        │
│                          ↓ still stuck?         │
│   🗺️  LEVEL 3 — Approach                        │
│   High-level strategy. No code.                 │
│                          ↓ need the answer?     │
│   🔓 LEVEL 4 — Full Solution                    │
│   Complete explanation — you earned it          │
│                                                 │
└─────────────────────────────────────────────────┘
```

The design forces deliberate choices. You can't skip to the answer without consciously unlocking each step.

---

## Features

| | Feature | What It Does |
|---|---|---|
| ⚡ | **4-level progressive hints** | Socratic guidance — unlock each level on demand |
| 🔥 | **Daily streak tracker** | Builds the consistency muscle |
| ⏱️ | **Live solve timer** | Know where your time actually goes |
| 🔒 | **Server-side API keys** | Your credentials never touch the browser |
| 🛡️ | **Rate limiting** | 30 requests / 15 min per IP — abuse-proof |
| ✅ | **Dual validation** | Client + server checks on every input |
| 🔐 | **Auth system** | Email/password + Google OAuth via JWT *(in progress)* |

---

## Tech Stack

**Frontend**
```
HTML · CSS · Vanilla JavaScript
Custom cyberpunk design system (HintForge UI)
Material Icons
```

**Backend**
```
Node.js + Express.js
MongoDB + Mongoose
Groq API (LLaMA 3 — fast inference, low latency)
Passport.js (Google OAuth 2.0)
JWT (jsonwebtoken) + bcryptjs
express-rate-limit
```

**Infrastructure**
```
Deployed on Render
All secrets via environment variables — zero client exposure
```

---

## Architecture

```
Browser
  │
  │  HTTPS + HttpOnly Cookie (JWT)
  ▼
Express Server  ──────────────────── Render (Node.js)
  │
  ├── /api/auth
  │     ├── Email/password register + login
  │     ├── Google OAuth 2.0 (Passport.js)
  │     └── JWT issuance + cookie management
  │
  ├── /api/hints  [protected]
  │     ├── Rate Limiter ──── 30 req / 15 min / IP
  │     ├── Input Validator ── client + server
  │     └── Groq API call ─── server-side only, key never leaves
  │
  └── MongoDB Atlas
        ├── User accounts
        └── Streak data
```

---

## Getting Started

### Prerequisites

- Node.js v18+
- MongoDB URI (Atlas free tier works fine)
- Groq API key (free tier available at [console.groq.com](https://console.groq.com))
- Google OAuth credentials (from [Google Cloud Console](https://console.cloud.google.com))

### Installation

```bash
# Clone the repo
git clone https://github.com/Atreyeed02/leetcode-ai-helper.git
cd leetcode-ai-helper

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# → Fill in your keys (see table below)

# Start development server
npm run dev
```

### Environment Variables

```env
# Database
MONGO_URI=mongodb+srv://...

# AI
OPENAI_API_KEY=gsk_...          # Groq API key (despite the name)

# Auth
JWT_SECRET=your-secret-here
JWT_EXPIRE=7d
SESSION_SECRET=your-session-secret

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# App
CLIENT_URL=http://localhost:3000
PORT=5000
```

---

## API Reference

### Auth  `/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/register` | Public | Create account with email + password |
| `POST` | `/login` | Public | Login, receive JWT cookie |
| `GET` | `/google` | Public | Initiate Google OAuth flow |
| `GET` | `/google/callback` | Public | OAuth redirect handler |
| `GET` | `/me` | 🔒 JWT | Fetch current user profile |
| `POST` | `/logout` | 🔒 JWT | Clear session + cookie |

### Hints  `/api/hints`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/` | 🔒 JWT | Generate AI hint for a problem |

**Request body:**
```json
{
  "problem": "Given an array of integers...",
  "level": 1
}
```

**Response:**
```json
{
  "hint": "Think about what data structure would let you check for complements in O(1) time.",
  "level": 1
}
```

---

## Roadmap

```
✅  Frontend UI — cyberpunk design system
✅  4-level progressive hint engine
✅  Streak tracker + solve timer
✅  Rate limiting + input validation
✅  Server-side API key protection
✅  Deployed on Render

🔄  Authentication — JWT + Google OAuth  (in progress)
⏳  User hint history
⏳  Saved problems dashboard
⏳  Problem difficulty tagging
⏳  Spaced repetition for weak areas
```

---

## What I Learned

Building this pushed me into corners I hadn't been in before:

- **API security in practice** — understanding *why* server-side key handling matters, not just that it does
- **OAuth 2.0 flow** — implementing Google login end-to-end with Passport.js, session management, and JWT handoff
- **Rate limiting design** — balancing user experience vs. abuse prevention
- **Backend structure at scale** — clean separation of routes, middleware, models, and utilities before it becomes spaghetti
- **Prompt engineering for pedagogy** — getting AI to *hint* rather than *answer* requires more nuance than it sounds

---

## Contributing

Found a bug? Have a feature idea? PRs and issues are welcome.

```bash
# Fork → branch → PR
git checkout -b feature/your-idea
git commit -m "feat: describe what you did"
git push origin feature/your-idea
```

---

<div align="center">

## Author

**Atreyee Debnath**  
B.Tech Computer Science · KIIT University · 2024–2028

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://linkedin.com/in/atreyeedebnath)
&nbsp;
[![GitHub](https://img.shields.io/badge/GitHub-Follow-181717?style=flat&logo=github&logoColor=white)](https://github.com/Atreyeed02)

<br/>

*Built with curiosity, frustration, and a stubborn refusal to just look up the answer.*

</div>
