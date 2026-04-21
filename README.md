# { LC } LeetCode AI Helper

> **Hints, not handouts.** Paste any LeetCode problem and get a structured hint, approach breakdown, and complexity analysis — without spoiling the solution.

---

## Features

- 🔍 **3-level progressive hints** — start gentle, go deeper on demand
- 🧠 **Approach guidance** — high-level strategy without giving code
- ⏱ **Complexity analysis** — time & space complexity explained
- 🔒 **Secure** — OpenAI API key lives only on the server, never in the browser
- 🛡 **Rate limited** — 30 requests per 15 minutes per IP
- ✅ **Input validated** — both client-side and server-side

---

## Project Structure

```
lc-helper/
├── server.js          ← Express backend + OpenAI integration
├── package.json
├── .env.example       ← Copy to .env and add your API key
├── README.md
└── public/
    ├── index.html     ← App UI
    ├── style.css      ← Dark theme styling
    └── script.js      ← Frontend logic (vanilla JS)
```

---

## Setup & Running

### 1. Install dependencies

```bash
cd lc-helper
npm install
```

### 2. Create your `.env` file

```bash
cp .env.example .env
```

Open `.env` and paste your OpenAI API key:

```env
OPENAI_API_KEY=sk-your-real-key-here
PORT=3000
```

Get your key from: https://platform.openai.com/api-keys

### 3. Start the server

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

### 4. Open the app

Navigate to **http://localhost:3000** in your browser.

---

## Example `.env`

```env
OPENAI_API_KEY=sk-proj-abc123xyz...
PORT=3000
```

---

## How It Works

1. User pastes a LeetCode problem into the textarea
2. Frontend sends a `POST /ask-ai` request to the Express server
3. Server validates input, then calls OpenAI with a structured prompt
4. OpenAI returns JSON with `hint`, `approach`, and `complexity`
5. Frontend renders the result — API key never touches the browser

---

## API Reference

### `POST /ask-ai`

**Request:**
```json
{
  "problem": "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target...",
  "hintLevel": 1
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `problem` | string | Yes | The full problem text (20–8000 chars) |
| `hintLevel` | number | No | 1 = gentle, 2 = medium, 3 = detailed (default: 1) |

**Success Response (200):**
```json
{
  "hint": "Think about how you can store numbers you've seen so far and look them up in constant time.",
  "approach": "1. Use a hash map to store each number and its index as you iterate.\n2. For each number, compute its complement (target - current).\n3. Check if the complement already exists in the map.\n4. If yes, return the current index and the stored index.",
  "complexity": "Time: O(n) — single pass through the array.\nSpace: O(n) — hash map stores up to n elements.",
  "hintLevel": 1
}
```

**Error Response (4xx / 5xx):**
```json
{
  "error": "Problem description is too short. Please paste the full problem."
}
```

---

## Rate Limits

- **30 requests** per IP per 15-minute window
- Exceeding this returns a `429` status with an error message

---

## Requirements

- Node.js >= 18
- An OpenAI API key with access to `gpt-4o-mini`

---

## Security Notes

- The `OPENAI_API_KEY` is loaded via `dotenv` and only used in `server.js`
- No API key is ever sent to or accessible by the frontend
- Add `.env` to `.gitignore` before committing — never commit your key

```bash
echo ".env" >> .gitignore
```
