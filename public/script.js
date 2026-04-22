// public/script.js
"use strict";

// ── DOM refs ────────────────────────────────────────────────────────────────
const problemInput   = document.getElementById("problemInput");
const charCount      = document.getElementById("charCount");
const askBtn         = document.getElementById("askBtn");
const clearBtn       = document.getElementById("clearBtn");
const loader         = document.getElementById("loader");
const errorBanner    = document.getElementById("errorBanner");
const errorText      = document.getElementById("errorText");
const errorClose     = document.getElementById("errorClose");
const results        = document.getElementById("results");
const hintText       = document.getElementById("hintText");
const approachText   = document.getElementById("approachText");
const complexityText = document.getElementById("complexityText");
const resultLevel    = document.getElementById("resultLevel");
const nextHintWrapper = document.getElementById("nextHintWrapper");
const nextHintBtn    = document.getElementById("nextHintBtn");
const nextHintLevel  = document.getElementById("nextHintLevel");
const hintLevelBadge = document.getElementById("hintLevelBadge");
const hintLevelDisplay = document.getElementById("hintLevelDisplay");

// ── State ────────────────────────────────────────────────────────────────────
let currentHintLevel = 1;
let currentProblem   = "";

// ── Character counter ────────────────────────────────────────────────────────
problemInput.addEventListener("input", () => {
  const len = problemInput.value.length;
  const max = 8000;
  charCount.textContent = `${len} / ${max}`;
  charCount.classList.toggle("warn",   len > 6000);
  charCount.classList.toggle("danger", len > 7500);
});

// ── Clear button ─────────────────────────────────────────────────────────────
clearBtn.addEventListener("click", () => {
  problemInput.value = "";
  charCount.textContent = "0 / 8000";
  charCount.classList.remove("warn", "danger");
  hideResults();
  hideError();
  resetHintLevel();
  problemInput.focus();
});

// ── Error close ───────────────────────────────────────────────────────────────
errorClose.addEventListener("click", hideError);

// ── Main "Get Hint" button ────────────────────────────────────────────────────
askBtn.addEventListener("click", () => {
  currentProblem = problemInput.value.trim();
  resetHintLevel();
  fetchHint(currentProblem, 1);
});

// ── "Deeper Hint" button ──────────────────────────────────────────────────────
nextHintBtn.addEventListener("click", () => {
  if (currentHintLevel < 3) {
    fetchHint(currentProblem, currentHintLevel + 1);
  }
});

// ── Enter key shortcut (Ctrl/Cmd + Enter) ─────────────────────────────────────
problemInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    askBtn.click();
  }
});

// ── Core fetch function ───────────────────────────────────────────────────────
async function fetchHint(problem, hintLevel) {
  // Client-side validation
  if (!problem) {
    showError("Please paste a LeetCode problem before clicking Get Hint.");
    return;
  }
  if (problem.length < 20) {
    showError("Problem description is too short. Please paste the full problem text.");
    return;
  }
  if (problem.length > 8000) {
    showError("Problem text is too long (max 8000 characters).");
    return;
  }

  hideError();
  hideResults();
  showLoader();
  setLoading(true);

  try {
    const response = await fetch("https://leetcode-ai-helper.onrender.com/ask-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problem, hintLevel }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Server error (${response.status})`);
    }

    // Validate response shape
    if (!data.hint || !data.approach || !data.complexity) {
      throw new Error("Incomplete response from server. Please try again.");
    }

    currentHintLevel = hintLevel;
    renderResults(data);
  } catch (err) {
    if (err.name === "TypeError") {
      showError("Could not reach the server. Make sure it is running on port 3000.");
    } else {
      showError(err.message || "An unexpected error occurred.");
    }
  } finally {
    hideLoader();
    setLoading(false);
  }
}

// ── Render results ────────────────────────────────────────────────────────────
function renderResults(data) {
  hintText.textContent       = data.hint;
  approachText.textContent   = data.approach;
  complexityText.textContent = data.complexity;

  // Level label
  const levelLabels = { 1: "Level 1 — Gentle nudge", 2: "Level 2 — More guidance", 3: "Level 3 — Clear direction" };
  resultLevel.textContent = levelLabels[data.hintLevel] || "";

  // Update header badge
  hintLevelDisplay.textContent = data.hintLevel;
  hintLevelBadge.classList.add("active");

  // Next Hint button
  if (data.hintLevel < 3) {
    const nextLevel = data.hintLevel + 1;
    nextHintLevel.textContent = `→ Level ${nextLevel}`;
    nextHintWrapper.style.display = "flex";
  } else {
    nextHintWrapper.style.display = "none";
  }

  showResults();
}

// ── UI helpers ────────────────────────────────────────────────────────────────
function showLoader()  { loader.classList.add("visible"); }
function hideLoader()  { loader.classList.remove("visible"); }

function showError(msg) {
  errorText.textContent = msg;
  errorBanner.classList.add("visible");
}
function hideError() {
  errorBanner.classList.remove("visible");
  errorText.textContent = "";
}

function showResults() {
  // Force reflow to re-trigger animations
  results.classList.remove("visible");
  void results.offsetWidth;
  results.classList.add("visible");
}
function hideResults() { results.classList.remove("visible"); }

function setLoading(on) {
  askBtn.disabled    = on;
  clearBtn.disabled  = on;
  nextHintBtn.disabled = on;
}

function resetHintLevel() {
  currentHintLevel = 1;
  hintLevelDisplay.textContent = "1";
  hintLevelBadge.classList.remove("active");
}
