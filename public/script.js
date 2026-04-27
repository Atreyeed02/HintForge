const problemInput = document.getElementById("problemInput");
const askBtn = document.getElementById("askBtn");
const clearBtn = document.getElementById("clearBtn");
const loader = document.getElementById("loader");
const errorBanner = document.getElementById("errorBanner");
const results = document.getElementById("results");

const hintText = document.getElementById("hintText");
const approachText = document.getElementById("approachText");
const complexityText = document.getElementById("complexityText");

const nextHintBtn = document.getElementById("nextHintBtn");

let currentProblem = "";
let currentLevel = 1;

// ✅ IMPORTANT → your backend URL
const API_URL = "https://leetcode-ai-helper.onrender.com/ask-ai";

askBtn.addEventListener("click", () => {
  currentProblem = problemInput.value.trim();
  currentLevel = 1;
  getHint(currentLevel);
});

nextHintBtn.addEventListener("click", () => {
  currentLevel++;
  getHint(currentLevel);
});

clearBtn.addEventListener("click", () => {
  problemInput.value = "";
  results.classList.add("hidden");
});

async function getHint(level) {
  if (!currentProblem) {
    showError("Paste a problem first");
    return;
  }

  showLoader();
  askBtn.innerText = "Thinking...";

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        problem: currentProblem,
        hintLevel: level,
      }),
    });

    const data = await res.json();

    if (!res.ok) throw new Error(data.error);

    hintText.innerText = data.hint;
    approachText.innerText = data.approach;
    complexityText.innerText = data.complexity;

    results.classList.remove("hidden");
    hideError();

  } catch (err) {
    showError(err.message || "Server error");
  } finally {
    hideLoader();
    askBtn.innerText = "Get Hint →";
  }
}

function showLoader() {
  loader.classList.remove("hidden");
}

function hideLoader() {
  loader.classList.add("hidden");
}

function showError(msg) {
  errorBanner.innerText = msg;
  errorBanner.classList.remove("hidden");
}

function hideError() {
  errorBanner.classList.add("hidden");
}