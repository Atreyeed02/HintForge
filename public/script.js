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
const stepNumber = document.getElementById("stepNumber");
const progress = document.getElementById("progress");

let currentProblem = "";
let currentLevel = 1;

const API_URL = "https://leetcode-ai-helper.onrender.com/ask-ai";

// 🔥 Start solving
askBtn.addEventListener("click", () => {
  currentProblem = problemInput.value.trim();

  if (!currentProblem) {
    showError("Paste a problem first");
    return;
  }

  currentLevel = 1;
  progress.classList.remove("hidden");
  results.classList.add("hidden");

  getHint(currentLevel);
});

// 🔥 Next step (hint / answer)
nextHintBtn.addEventListener("click", () => {
  currentLevel++;
  getHint(currentLevel);
});

// 🔥 Clear
clearBtn.addEventListener("click", () => {
  problemInput.value = "";
  results.classList.add("hidden");
  progress.classList.add("hidden");
  currentLevel = 1;
  nextHintBtn.innerText = "Next Hint →";
});

// 🔥 MAIN FUNCTION
async function getHint(level) {
  showLoader();
  hideError();

  // update step number
  stepNumber.innerText = level;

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

    // update UI
    hintText.innerText = data.hint;
    approachText.innerText = data.approach;
    complexityText.innerText = data.complexity;

    results.classList.remove("hidden");

    // 🔥 button logic
    if (currentLevel === 1) {
      nextHintBtn.innerText = "Next Hint →";
    } else if (currentLevel === 2) {
      nextHintBtn.innerText = "Deeper Hint →";
    } else if (currentLevel === 3) {
      nextHintBtn.innerText = "Show Answer 🔥";
    } else {
      nextHintBtn.innerText = "Restart";
    }

    // 🔥 restart after answer
    if (currentLevel > 4) {
      currentLevel = 1;
      results.classList.add("hidden");
      progress.classList.add("hidden");
      nextHintBtn.innerText = "Next Hint →";
    }

  } catch (err) {
    showError("Server error. Try again.");
  } finally {
    hideLoader();
  }
}

// 🔧 Helpers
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