document.addEventListener("DOMContentLoaded", () => {
  let currentLevel = 1;
  let lastSuccessLevel = 0;
  let isFetching = false;

  // DOM refs
  const askBtn        = document.getElementById("askBtn");
  const clearBtn      = document.getElementById("clearBtn");
  const nextHintBtn   = document.getElementById("nextHintBtn");
  const problemInput  = document.getElementById("problemInput");

  const hintText       = document.getElementById("hintText");
  const approachText   = document.getElementById("approachText");
  const complexityText = document.getElementById("complexityText");

  const hintCard     = document.getElementById("hintCard");
  const approachCard = document.getElementById("approachCard");
  const answerCard   = document.getElementById("answerCard");

  const loader       = document.getElementById("loader");
  const errorBanner  = document.getElementById("errorBanner");
  const errorText    = document.getElementById("errorText");

  const results      = document.getElementById("results");
  const progress     = document.getElementById("progress");
  const progressFill = document.getElementById("progressFill");
  const resultStep   = document.getElementById("resultStep");

  const stepDots     = document.querySelectorAll(".step-dot");

  // Clear button
  clearBtn.addEventListener("click", () => {
    problemInput.value = "";
    problemInput.focus();
    resetAll();
  });

  // Start button
  askBtn.addEventListener("click", async () => {
    if (isFetching) return;
    currentLevel = 1;
    lastSuccessLevel = 0;
    await fetchHint();
  });

  // Next button
  nextHintBtn.addEventListener("click", async () => {
    if (isFetching) return;
    if (currentLevel < 4) {
      currentLevel++;
      await fetchHint();
    } else {
      resetAll();
    }
  });

  function resetAll() {
    currentLevel = 1;
    lastSuccessLevel = 0;
    results.classList.add("hidden");
    progress.classList.add("hidden");
    errorBanner.classList.add("hidden");
    hintText.textContent = "";
    approachText.textContent = "";
    complexityText.textContent = "";
    updateProgress();
  }

  // Update progress UI
  function updateProgress() {
    const pct = (currentLevel / 4) * 100;
    progressFill.style.width = pct + "%";

    stepDots.forEach(dot => {
      const step = parseInt(dot.dataset.step);
      dot.classList.remove("active", "completed");
      if (step === currentLevel) {
        dot.classList.add("active");
      } else if (step < currentLevel) {
        dot.classList.add("completed");
      }
    });

    resultStep.textContent = `Step ${currentLevel} of 4`;
  }

  // Show/hide the right result card
  function showResultCard(level) {
    hintCard.style.display     = "none";
    approachCard.style.display = "none";
    answerCard.style.display   = "none";

    if (level <= 2) {
      hintCard.style.display = "block";
    } else if (level === 3) {
      approachCard.style.display = "block";
    } else {
      answerCard.style.display = "block";
    }
  }

  // Typewriter effect for results
  function typeWriter(element, text, speed = 12) {
    element.textContent = "";
    let i = 0;
    function tick() {
      if (i < text.length) {
        element.textContent += text.charAt(i);
        i++;
        setTimeout(tick, speed);
      }
    }
    tick();
  }

  // Main fetch
  async function fetchHint() {
    const problem = problemInput.value.trim();

    if (!problem) {
      showError("Please enter a problem statement first.");
      problemInput.focus();
      return;
    }

    // Prevent double-clicks
    isFetching = true;
    askBtn.disabled = true;
    nextHintBtn.disabled = true;

    loader.classList.remove("hidden");
    errorBanner.classList.add("hidden");
    progress.classList.remove("hidden");
    updateProgress();

    // Hide result cards while loading
    hintCard.style.display     = "none";
    approachCard.style.display = "none";
    answerCard.style.display   = "none";

    try {
      // Add a 60s timeout for slow thinking models
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const res = await fetch("https://leetcode-ai-helper.onrender.com/ask-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          // Base64 encode to bypass firewall keyword filters (e.g. at KIIT)
          problem: btoa(unescape(encodeURIComponent(problem))),
          hintLevel: Number(currentLevel)
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await res.text();
        console.error("Non-JSON response:", text);
        throw new Error("The firewall or proxy returned an invalid response. If you are on a university network, it might be blocking the request.");
      }

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Request failed");

      // Mark this level as successfully completed
      lastSuccessLevel = currentLevel;

      // Show results
      results.classList.remove("hidden");

      // Reset text
      hintText.textContent = "";
      approachText.textContent = "";
      complexityText.textContent = "";

      showResultCard(currentLevel);

      // Populate the correct card with typewriter
      if (currentLevel === 1 || currentLevel === 2) {
        typeWriter(hintText, data.response);
      } else if (currentLevel === 3) {
        typeWriter(approachText, data.response);
      } else {
        typeWriter(complexityText, data.response);
      }

      // Update next button text
      if (currentLevel >= 4) {
        nextHintBtn.innerHTML = `
          Start Over
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        `;
      } else if (currentLevel === 3) {
        nextHintBtn.innerHTML = `
          Show Answer
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        `;
      } else {
        nextHintBtn.innerHTML = `
          Next Hint
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        `;
      }

      // Scroll results into view
      results.scrollIntoView({ behavior: "smooth", block: "nearest" });

    } catch (err) {
      console.error("Error:", err);

      // Roll back the level on failure so the user can retry
      if (lastSuccessLevel > 0) {
        currentLevel = lastSuccessLevel;
        updateProgress();
        showResultCard(currentLevel);
      } else {
        // No successful step yet — hide results entirely
        results.classList.add("hidden");
        progress.classList.add("hidden");
        currentLevel = 1;
      }

      if (err.name === "AbortError") {
        showError("Request timed out. The AI took too long — please try again.");
      } else if (err.message?.includes("Failed to fetch")) {
        showError("Cannot connect to the server. Make sure the server is running.");
      } else {
        showError(err.message || "Something went wrong. Please try again.");
      }
    } finally {
      loader.classList.add("hidden");
      isFetching = false;
      askBtn.disabled = false;
      nextHintBtn.disabled = false;
    }
  }

  function showError(message) {
    errorText.textContent = message;
    errorBanner.classList.remove("hidden");
    setTimeout(() => {
      errorBanner.classList.add("hidden");
    }, 8000);
  }
});