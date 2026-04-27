document.addEventListener("DOMContentLoaded", () => {
  let currentLevel = 1;

  const askBtn = document.getElementById("askBtn");
  const nextHintBtn = document.getElementById("nextHintBtn");

  const problemInput = document.getElementById("problemInput");

  const hintText = document.getElementById("hintText");
  const approachText = document.getElementById("approachText");
  const complexityText = document.getElementById("complexityText");

  const loader = document.getElementById("loader");
  const errorBanner = document.getElementById("errorBanner");

  const results = document.getElementById("results");
  const progress = document.getElementById("progress");

  const stepNumber = document.getElementById("stepNumber");

  // START BUTTON
  askBtn.addEventListener("click", async () => {
    currentLevel = 1;
    await fetchHint();
  });

  // NEXT BUTTON
  nextHintBtn.addEventListener("click", async () => {
    if (currentLevel < 4) {
      currentLevel++;
      await fetchHint();
    } else {
      location.reload();
    }
  });

  // MAIN FUNCTION
  async function fetchHint() {
    const problem = problemInput.value.trim();

    if (!problem) {
      alert("Enter a problem first");
      return;
    }

    loader.classList.remove("hidden");
    errorBanner.classList.add("hidden");

    try {
      console.log("Sending request...", problem, currentLevel);

      const res = await fetch("https://leetcode-ai-helper.onrender.com/ask-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          problem: problem,
          hintLevel: Number(currentLevel) // ✅ FORCE NUMBER
        })
      });

      const data = await res.json();
      console.log("Response:", data);

      if (!res.ok) throw new Error(data.error || "Failed");

      // SHOW UI
      results.classList.remove("hidden");
      progress.classList.remove("hidden");

      stepNumber.innerText = currentLevel;

      // RESET TEXT
      hintText.innerText = "";
      approachText.innerText = "";
      complexityText.innerText = "";

      // LEVEL LOGIC
      if (currentLevel === 1 || currentLevel === 2) {
        hintText.innerText = data.response;
      } else if (currentLevel === 3) {
        approachText.innerText = data.response;
      } else {
        complexityText.innerText = data.response;
      }

      // BUTTON TEXT
      if (currentLevel >= 3) {
        nextHintBtn.innerText = "Show Answer 🔥";
      } else {
        nextHintBtn.innerText = "Next Hint →";
      }

    } catch (err) {
      console.error("FULL ERROR:", err);
      alert(err.message);
      errorBanner.innerText = "Server error. Try again.";
      errorBanner.classList.remove("hidden");
    } finally {
      loader.classList.add("hidden");
    }
  }
});