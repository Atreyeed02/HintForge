document.addEventListener("DOMContentLoaded", () => {
  let currentLevel = 0;
  let isFetching = false;
  let selectedLanguage = "C++";
  let lastProblemText = "";

  // DOM refs
  const problemInput = document.getElementById("problemInput");
  const clearBtn = document.getElementById("clearBtn");
  const startSolvingBtn = document.getElementById("startSolvingBtn");
  const difficultyBadge = document.getElementById("difficultyBadge");
  const historyBadge = document.getElementById("historyBadge");

  // Status Panel (Levels 1-3)
  const statusPanel = document.getElementById("statusPanel");
  const statusIcon = document.getElementById("statusIcon");
  const statusTitle = document.getElementById("statusTitle");
  const statusDesc = document.getElementById("statusDesc");
  const statusIconContainer = document.getElementById("statusIconContainer");

  // Level 4 Panel
  const level4Panel = document.getElementById("level4Panel");
  const dryRunContent = document.getElementById("dryRunContent");
  const codeContent = document.getElementById("codeContent");
  const langButtons = document.querySelectorAll(".lang-btn");

  // Steppers (Desktop)
  const stepBtns = [
    document.getElementById("step1Btn"),
    document.getElementById("step2Btn"),
    document.getElementById("step3Btn"),
    document.getElementById("step4Btn")
  ];

  // Steppers (Mobile)
  const mobileStepBtns = [
    document.getElementById("mobileStep1Btn"),
    document.getElementById("mobileStep2Btn"),
    document.getElementById("mobileStep3Btn"),
    document.getElementById("mobileStep4Btn")
  ];

  // Side Nav (Desktop)
  const sideNavBtns = [
    document.getElementById("sideNavStep1"),
    document.getElementById("sideNavStep2"),
    document.getElementById("sideNavStep3"),
    document.getElementById("sideNavStep4")
  ];

  // Config
  const levelConfig = {
    1: { color: "text-sky-400", borderColor: "border-sky-400/20", icon: "lightbulb", title: "Level 1: Hint" },
    2: { color: "text-violet-400", borderColor: "border-violet-400/20", icon: "search", title: "Level 2: Deep Hint" },
    3: { color: "text-tertiary", borderColor: "border-tertiary/20", icon: "psychology", title: "Level 3: Approach" },
    4: { color: "text-error", borderColor: "border-error/20", icon: "gavel", title: "Level 4: Solution Blueprint" },
  };

  const BACKEND_URL = ""; // Relative if served by the same express server

  // Clear
  clearBtn.addEventListener("click", () => {
    problemInput.value = "";
    problemInput.focus();
    resetAll();
  });

  // Start Solving
  startSolvingBtn.addEventListener("click", async () => {
    const problem = problemInput.value.trim();
    if (!problem) return alert("Please paste a problem first.");
    
    if (problem !== lastProblemText) {
      lastProblemText = problem;
      await detectDifficulty(problem);
    }
    
    // Automatically trigger level 1
    triggerLevel(1);
  });

  // Language Selection
  langButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      langButtons.forEach(b => {
        b.classList.remove("bg-violet-500", "text-white");
        b.classList.add("bg-surface-container-highest", "text-slate-400");
      });
      btn.classList.add("bg-violet-500", "text-white");
      btn.classList.remove("bg-surface-container-highest", "text-slate-400");
      selectedLanguage = btn.dataset.lang;
      
      // If we are already on level 4, re-fetch with new language
      if (currentLevel === 4) {
        triggerLevel(4);
      }
    });
  });

  // Step triggers
  function attachStepTriggers(btnArray) {
    btnArray.forEach((btn, index) => {
      if(btn) {
        btn.addEventListener("click", () => {
          if (!problemInput.value.trim()) return alert("Please paste a problem first.");
          triggerLevel(index + 1);
        });
      }
    });
  }
  attachStepTriggers(stepBtns);
  attachStepTriggers(mobileStepBtns);
  attachStepTriggers(sideNavBtns);

  function resetAll() {
    currentLevel = 0;
    lastProblemText = "";
    level4Panel.classList.add("hidden");
    difficultyBadge.classList.add("hidden");
    
    statusTitle.textContent = "Ready to Forge";
    statusDesc.textContent = "Provide a problem to generate your first conceptual hint.";
    statusIcon.textContent = "lightbulb";
    
    updateStepperUI(0);
  }

  function updateStepperUI(level) {
    // Top Stepper
    stepBtns.forEach((btn, i) => {
      if (!btn) return;
      const n = i + 1;
      const numDiv = btn.querySelector("div");
      const textSpan = btn.querySelector("span:last-child");
      
      if (n <= level) {
        btn.classList.remove("opacity-40");
        numDiv.classList.replace("bg-surface-container-highest", "bg-primary-container");
        numDiv.classList.replace("text-on-surface", "text-on-primary-container");
        textSpan.classList.add("text-primary-container");
      } else {
        btn.classList.add("opacity-40");
        numDiv.classList.replace("bg-primary-container", "bg-surface-container-highest");
        numDiv.classList.replace("text-on-primary-container", "text-on-surface");
        textSpan.classList.remove("text-primary-container");
      }
    });

    // Side Nav (Desktop)
    sideNavBtns.forEach((btn, i) => {
      if (!btn) return;
      const n = i + 1;
      if (n === level) {
        btn.className = \`side-nav-item bg-sky-500/20 text-sky-400 border-r-4 border-sky-400 flex items-center p-4 gap-4 transition-all cursor-pointer\`;
      } else {
        btn.className = \`side-nav-item text-slate-500 flex items-center p-4 gap-4 hover:bg-white/5 transition-all cursor-pointer\`;
      }
    });

    // Mobile Bottom Nav
    mobileStepBtns.forEach((btn, i) => {
      if (!btn) return;
      const n = i + 1;
      if (n === level) {
        btn.className = \`mobile-step-item flex flex-col items-center text-sky-400\`;
      } else {
        btn.className = \`mobile-step-item flex flex-col items-center text-slate-500\`;
      }
    });
  }

  const TOKEN = localStorage.getItem("forge_token");
  const USER = JSON.parse(localStorage.getItem("forge_user") || "{}");

  // Update UI with user info
  if (USER.name) {
    const brandSpan = document.querySelector(".text-2xl.font-black");
    if (brandSpan) brandSpan.textContent = `Forge | ${USER.name.split(' ')[0]}`;
  }

  async function detectDifficulty(problem) {
    try {
      difficultyBadge.classList.remove("hidden");
      difficultyBadge.textContent = "Detecting...";
      difficultyBadge.className = "px-3 py-1 rounded-full border border-slate-500/30 text-slate-500 text-[10px] font-bold uppercase tracking-tighter";
      
      const res = await fetch(`${BACKEND_URL}/detect-difficulty`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${TOKEN}`
        },
        body: JSON.stringify({ problem: btoa(unescape(encodeURIComponent(problem))) })
      });
      
      if (!res.ok) throw new Error("Failed to detect difficulty");
      const data = await res.json();
      
      difficultyBadge.textContent = data.difficulty;
      difficultyBadge.className = "px-3 py-1 rounded-full border text-[10px] font-bold uppercase tracking-tighter ";
      
      if (data.difficulty === "Easy") {
        difficultyBadge.classList.add("border-sky-400", "text-sky-400", "bg-sky-400/10");
      } else if (data.difficulty === "Medium") {
        difficultyBadge.classList.add("border-orange-400", "text-orange-400", "bg-orange-400/10");
      } else {
        difficultyBadge.classList.add("border-error", "text-error", "bg-error/10");
      }
      
    } catch (err) {
      console.error(err);
      difficultyBadge.classList.add("hidden");
    }
  }

  async function triggerLevel(level) {
    if (isFetching) return;
    const problem = problemInput.value.trim();
    if (!problem) return;

    currentLevel = level;
    isFetching = true;
    updateStepperUI(level);

    if (level < 4) {
      level4Panel.classList.add("hidden");
      statusTitle.textContent = levelConfig[level].title;
      statusIcon.textContent = levelConfig[level].icon;
      statusDesc.textContent = "Forging logic... please wait.";
      statusIconContainer.className = `w-20 h-20 rounded-full border-4 ${levelConfig[level].borderColor} flex items-center justify-center mb-4 relative`;
      statusIcon.className = `material-symbols-outlined text-4xl ${levelConfig[level].color} animate-pulse`;
    } else {
      level4Panel.classList.remove("hidden");
      dryRunContent.innerHTML = "<p class='animate-pulse text-sky-400'>Generating Dry Run...</p>";
      codeContent.innerHTML = "<span class='animate-pulse text-violet-400'>Writing optimal code...</span>";
    }

    try {
      const res = await fetch(`${BACKEND_URL}/ask-ai`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${TOKEN}`
        },
        body: JSON.stringify({
          problem: btoa(unescape(encodeURIComponent(problem))),
          hintLevel: level,
          language: selectedLanguage
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");

      if (level < 4) {
        statusIcon.classList.remove("animate-pulse");
        typeWriter(statusDesc, data.response);
      } else {
        // Success at Level 4 - Increment Solved Stats
        incrementSolvedStats();

        // Parse ##DRY_RUN## and ##CODE##
        const rawText = data.response;
        let dryRunText = "Could not parse Dry Run";
        let codeText = "Could not parse Code";

        const dryRunSplit = rawText.split("##DRY_RUN##");
        if (dryRunSplit.length > 1) {
          const codeSplit = dryRunSplit[1].split("##CODE##");
          dryRunText = codeSplit[0].trim();
          if (codeSplit.length > 1) {
            codeText = codeSplit[1].trim();
          }
        } else {
          const codeSplit = rawText.split("##CODE##");
          if (codeSplit.length > 1) {
             dryRunText = codeSplit[0].trim();
             codeText = codeSplit[1].trim();
          } else {
             dryRunText = "Formatting error. Raw Output:\n" + rawText;
          }
        }

        dryRunContent.innerHTML = dryRunText.split("\n").map(line => `<p>${line}</p>`).join("");
        codeContent.textContent = codeText;
      }

    } catch (err) {
      console.error(err);
      if (level < 4) {
        statusDesc.textContent = `Error: ${err.message}`;
        statusIcon.classList.remove("animate-pulse");
      } else {
        dryRunContent.innerHTML = `<p class="text-error">Error: ${err.message}</p>`;
        codeContent.textContent = "Error loading code.";
      }
    } finally {
      isFetching = false;
    }
  }

  async function incrementSolvedStats() {
    try {
      const res = await fetch(`${BACKEND_URL}/auth/increment-solved`, {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${TOKEN}`
        }
      });
      if (res.ok) {
        const stats = await res.json();
        console.log("📈 Stats updated:", stats);
        // Optionally update streak UI here if elements exist
      }
    } catch (err) {
      console.error("🔥 Failed to update stats:", err);
    }
  }

  function typeWriter(element, text, speed = 15) {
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
});