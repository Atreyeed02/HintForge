document.addEventListener("DOMContentLoaded", () => {
  let currentLevel = 1;
  let lastSuccessLevel = 0;
  let isFetching = false;

  // DOM refs
  const askBtn       = document.getElementById("askBtn");
  const clearBtn     = document.getElementById("clearBtn");
  const nextHintBtn  = document.getElementById("nextHintBtn");
  const problemInput = document.getElementById("problemInput");

  const hintText       = document.getElementById("hintText");
  const approachText   = document.getElementById("approachText");
  const complexityText = document.getElementById("complexityText");

  const hintCard     = document.getElementById("hintCard");
  const approachCard = document.getElementById("approachCard");
  const answerCard   = document.getElementById("answerCard");

  const hintBadge    = document.getElementById("hintBadge");

  const loader       = document.getElementById("loader");
  const errorBanner  = document.getElementById("errorBanner");
  const errorText    = document.getElementById("errorText");
  const results      = document.getElementById("results");
  const resultStep   = document.getElementById("resultStep");

  const levelNodes   = document.querySelectorAll(".level-node");
  const levelConnectors = document.querySelectorAll(".level-connector");

  // Level config
  const levelConfig = {
    1: { color: "var(--l1)", emoji: "💡", label: "Hint",      nextBtn: "Next Hint →",    nextIcon: "→" },
    2: { color: "var(--l2)", emoji: "🔍", label: "Deep Hint", nextBtn: "Get Approach →", nextIcon: "→" },
    3: { color: "var(--l3)", emoji: "🧠", label: "Approach",  nextBtn: "Show Answer ⚡",  nextIcon: "⚡" },
    4: { color: "var(--l4)", emoji: "🔥", label: "Answer",    nextBtn: "Start Over ↺",   nextIcon: "↺" },
  };

  // BACKEND URL — update this to your Render URL
  const BACKEND_URL = "https://leetcode-ai-helper.onrender.com";

  // Clear
  clearBtn.addEventListener("click", () => {
    problemInput.value = "";
    problemInput.focus();
    resetAll();
  });

  // Start
  askBtn.addEventListener("click", async () => {
    if (isFetching) return;
    currentLevel = 1;
    lastSuccessLevel = 0;
    await fetchHint();
  });

  // Next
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
    errorBanner.classList.add("hidden");
    hintText.textContent = "";
    approachText.textContent = "";
    complexityText.textContent = "";
    updateLevelTrack(0);
  }

  // Update level track UI
  function updateLevelTrack(activeLevel) {
    levelNodes.forEach(node => {
      const n = parseInt(node.dataset.level);
      node.classList.remove("active", "completed");
      if (n === activeLevel)       node.classList.add("active");
      else if (n < activeLevel)    node.classList.add("completed");
    });

    levelConnectors.forEach((conn, i) => {
      conn.classList.toggle("filled", i + 1 < activeLevel);
    });
  }

  // Show level-specific card
  function showResultCard(level) {
    hintCard.style.display     = "none";
    approachCard.style.display = "none";
    answerCard.style.display   = "none";

    if (level <= 2) {
      hintCard.style.display = "block";
      // Update hint card to level 2 theme when on level 2
      hintCard.dataset.level = level;
      hintBadge.querySelector(".badge-emoji").textContent = levelConfig[level].emoji;
      hintBadge.querySelector(".badge-label").textContent = levelConfig[level].label;
      resultStep.textContent = `Step ${level} of 4`;
    } else if (level === 3) {
      approachCard.style.display = "block";
    } else {
      answerCard.style.display = "block";
    }

    // Update next button color
    const cfg = levelConfig[level];
    nextHintBtn.style.setProperty("--next-color", cfg.color);
  }

  // Update next button text
  function updateNextBtn(level) {
    const labels = {
      1: { text: "Next Hint", icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>` },
      2: { text: "Get Approach", icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>` },
      3: { text: "Show Full Answer", icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>` },
      4: { text: "Start Over", icon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>` },
    };
    const l = labels[level];
    nextHintBtn.innerHTML = `${l.text} ${l.icon}`;
  }

  // Typewriter
  function typeWriter(element, text, speed = 10) {
    element.textContent = "";
    let i = 0;
    function tick() {
      if (i < text.length) {
        element.textContent += text.charAt(i++);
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

    isFetching = true;
    askBtn.disabled = true;
    nextHintBtn.disabled = true;

    loader.classList.remove("hidden");
    errorBanner.classList.add("hidden");

    hintCard.style.display = "none";
    approachCard.style.display = "none";
    answerCard.style.display = "none";

    updateLevelTrack(currentLevel);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const res = await fetch(`${BACKEND_URL}/ask-ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        throw new Error("The firewall or proxy returned an invalid response.");
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");

      lastSuccessLevel = currentLevel;
      results.classList.remove("hidden");

      hintText.textContent = "";
      approachText.textContent = "";
      complexityText.textContent = "";

      showResultCard(currentLevel);
      updateNextBtn(currentLevel);

      if (currentLevel <= 2)       typeWriter(hintText, data.response);
      else if (currentLevel === 3) typeWriter(approachText, data.response);
      else                         typeWriter(complexityText, data.response);

      results.scrollIntoView({ behavior: "smooth", block: "nearest" });

    } catch (err) {
      console.error("Error:", err);

      if (lastSuccessLevel > 0) {
        currentLevel = lastSuccessLevel;
        updateLevelTrack(currentLevel);
        showResultCard(currentLevel);
      } else {
        results.classList.add("hidden");
        currentLevel = 1;
        updateLevelTrack(0);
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
    setTimeout(() => errorBanner.classList.add("hidden"), 8000);
  }
});