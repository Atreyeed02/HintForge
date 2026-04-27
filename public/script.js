let currentLevel = 1;

const textarea = document.getElementById("problemInput");
const nextBtn = document.getElementById("nextHintBtn");
const clearBtn = document.getElementById("clearBtn");
const askBtn = document.getElementById("askBtn");

const hintText = document.getElementById("hintText");
const approachText = document.getElementById("approachText");
const answerText = document.getElementById("answerText");

const stepText = document.getElementById("stepNumber");
const results = document.getElementById("results");
const progress = document.getElementById("progress");
const loader = document.getElementById("loader");
const errorBanner = document.getElementById("errorBanner");

// RESET FUNCTION
function resetAll() {
  currentLevel = 1;

  hintText.innerText = "";
  approachText.innerText = "";
  answerText.innerText = "";

  results.classList.add("hidden");
  progress.classList.add("hidden");
  errorBanner.classList.add("hidden");

  nextBtn.innerText = "Next Hint →";
  stepText.innerText = "1";
}

// CLEAR
clearBtn.addEventListener("click", () => {
  textarea.value = "";
  resetAll();
});

// START
askBtn.addEventListener("click", () => {
  if (!textarea.value.trim()) {
    alert("Enter problem first");
    return;
  }

  resetAll();
  results.classList.remove("hidden");
  progress.classList.remove("hidden");

  getHint();
});

// NEXT BUTTON
nextBtn.addEventListener("click", getHint);

// MAIN FUNCTION
async function getHint() {
  const problem = textarea.value.trim();

  try {
    loader.classList.remove("hidden");
    errorBanner.classList.add("hidden");
    nextBtn.disabled = true;

    const res = await fetch("https://leetcode-ai-helper.onrender.com/ask-ai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        problem,
        hintLevel: currentLevel,
      }),
    });

    const data = await res.json();

    if (data.error) throw new Error(data.error);

    // DISPLAY BASED ON LEVEL
    if (currentLevel === 1 || currentLevel === 2) {
      hintText.innerText = data.response;
    } else if (currentLevel === 3) {
      approachText.innerText = data.response;
    } else if (currentLevel === 4) {
      answerText.innerText = data.response;
    }

    currentLevel++;
    stepText.innerText = currentLevel;

    // BUTTON TEXT LOGIC
    if (currentLevel === 2) {
      nextBtn.innerText = "Deeper Hint →";
    } else if (currentLevel === 3) {
      nextBtn.innerText = "Show Approach 🧠";
    } else if (currentLevel === 4) {
      nextBtn.innerText = "Show Answer 🔥";
    } else {
      nextBtn.innerText = "Restart ↺";
      currentLevel = 1;
    }

  } catch (err) {
    console.error(err);
    errorBanner.innerText = "Server error. Try again.";
    errorBanner.classList.remove("hidden");
  } finally {
    loader.classList.add("hidden");
    nextBtn.disabled = false;
  }
}