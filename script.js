/* ==========================================================================
   VELVET GIFT — interaction engine
   Plain JavaScript, no backend, no dependencies.
   ========================================================================== */

(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     01. DOM references
     --------------------------------------------------------------------- */
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const orientationScreen = $("#orientationScreen");
  const orientationHint = $("#orientationHint");
  const enterAnyway = $("#enterAnyway");
  const phoneIllustration = $("#phoneIllustration");
  const bookOpening = $("#bookOpening");
  const magazineShell = $("#magazineShell");
  const readerStage = $("#readerStage");
  const book = $("#book");
  const pages = $$(".page");
  const previousButton = $("#previousButton");
  const nextButton = $("#nextButton");
  const coverButton = $("#coverButton");
  const restartButton = $("#restartButton");
  const progressFill = $("#progressFill");
  const pageCounter = $("#pageCounter");
  const musicButton = $("#musicButton");
  const soundButton = $("#soundButton");
  const backgroundMusic = $("#backgroundMusic");
  const pageSound = $("#pageSound");
  const lightbox = $("#lightbox");
  const lightboxClose = $("#lightboxClose");
  const lightboxArt = $("#lightboxArt");
  const lightboxCaption = $("#lightboxCaption");
  const magicCanvas = $("#magicCanvas");

  /* ------------------------------------------------------------------------
     02. Reader state
     --------------------------------------------------------------------- */
  const state = {
    currentPage: 0,
    pageCount: pages.length,
    entered: false,
    musicEnabled: false,
    soundEnabled: true,
    isAnimating: false,
    pointerStartX: null,
    pointerStartY: null,
    pointerStartTime: 0,
    quizIndex: 0,
    quizAnswered: false,
    giftOpened: false,
    envelopeOpened: false,
    animationFrame: null
  };

  const pageNames = [
    "COVER",
    "WELCOME",
    "MEMORIES",
    "2026 RECAP",
    "LITTLE QUIZ",
    "YOUR GIFT",
    "MY WISHES",
    "COUNTDOWN",
    "SECRET NOTE",
    "FINAL CHAPTER"
  ];

  /* ------------------------------------------------------------------------
     03. Small utilities
     --------------------------------------------------------------------- */
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isLandscape = () =>
    window.matchMedia("(orientation: landscape)").matches;

  const safePlay = async (audio) => {
    if (!audio) return false;
    try {
      await audio.play();
      return true;
    } catch (error) {
      return false;
    }
  };

  const pauseAudio = (audio) => {
    if (!audio) return;
    audio.pause();
  };

  const setButtonPressed = (button, pressed) => {
    if (!button) return;
    button.classList.toggle("is-on", Boolean(pressed));
    button.setAttribute("aria-pressed", String(Boolean(pressed)));
  };

  /* ------------------------------------------------------------------------
     04. Orientation gate and progressive Screen Orientation API
     --------------------------------------------------------------------- */
  function updateOrientationHint() {
    if (!orientationHint) return;
    if (isLandscape()) {
      orientationHint.textContent = "Perfect! Your little magazine is ready to open ♡";
    } else {
      orientationHint.textContent =
        "Rotate your phone to landscape. If rotation is locked, use the button below.";
    }
  }

  async function requestLandscapeLock() {
    if (!screen.orientation || typeof screen.orientation.lock !== "function") {
      return false;
    }
    try {
      await screen.orientation.lock("landscape");
      return true;
    } catch (error) {
      // Browser may require fullscreen or may not permit orientation locking.
      return false;
    }
  }

  function unlockOrientationIfPossible() {
    if (screen.orientation && typeof screen.orientation.unlock === "function") {
      try {
        screen.orientation.unlock();
      } catch (error) {
        // Unsupported implementations can safely ignore this.
      }
    }
  }

  function enterMagazine(force = false) {
    if (state.entered) return;
    if (!force && !isLandscape()) return;

    state.entered = true;
    orientationScreen.classList.add("is-hidden");
    bookOpening.classList.add("is-active");

    window.setTimeout(() => {
      magazineShell.classList.add("is-visible");
      bookOpening.classList.remove("is-active");
      initializeBook();
      spawnConfetti(28);
    }, prefersReducedMotion() ? 40 : 1050);
  }

  function handleOrientationChange() {
    updateOrientationHint();
    if (!state.entered && isLandscape()) {
      enterMagazine(false);
    }
  }

  window.addEventListener("orientationchange", handleOrientationChange);
  window.addEventListener("resize", handleOrientationChange);
  if (screen.orientation && screen.orientation.addEventListener) {
    screen.orientation.addEventListener("change", handleOrientationChange);
  }

  enterAnyway.addEventListener("click", () => enterMagazine(true));

  orientationScreen.addEventListener("click", (event) => {
    if (event.target === orientationScreen && isLandscape()) {
      enterMagazine(false);
    }
  });

  updateOrientationHint();

  // A desktop or tablet in landscape should enter without needing a fake rotation.
  if (isLandscape() && window.innerWidth > 700) {
    window.setTimeout(() => enterMagazine(false), 500);
  }

  /* ------------------------------------------------------------------------
     05. Book page layout
     Every sheet is a physical leaf. Left/right positioning plus rotateY
     creates a simple 3D book-like page turn without a library.
     --------------------------------------------------------------------- */
  function initializeBook() {
    pages.forEach((page, index) => {
      page.classList.remove("is-left", "is-right", "is-flipped");
      page.style.zIndex = String(pages.length - index);
      if (index % 2 === 0) {
        page.classList.add("is-right");
      } else {
        page.classList.add("is-left");
      }
    });
    renderReader();
  }

  function renderReader() {
    const spread = Math.floor(state.currentPage / 2);
    pages.forEach((page, index) => {
      const isPast = index < state.currentPage;
      page.classList.toggle("is-flipped", isPast);
      page.style.zIndex = String(isPast ? index + 1 : pages.length - index);
    });

    // The first leaf is the cover; later leaves turn as a real magazine.
    pages.forEach((page, index) => {
      page.setAttribute("aria-hidden", String(index !== state.currentPage &&
        index !== state.currentPage + 1));
    });

    previousButton.disabled = state.currentPage <= 0;
    nextButton.disabled = state.currentPage >= state.pageCount - 1;

    const progress = ((state.currentPage + 1) / state.pageCount) * 100;
    progressFill.style.width = `${progress}%`;
    pageCounter.textContent =
      `${pageNames[state.currentPage] || "PAGE"} · ${String(state.currentPage + 1).padStart(2, "0")} / ${state.pageCount}`;

    if (state.currentPage === 0) {
      previousButton.disabled = true;
    }
    if (spread > 0) {
      book.dataset.spread = String(spread);
    }
  }

  function playPageSound() {
    if (!state.soundEnabled || !pageSound) return;
    pageSound.currentTime = 0;
    safePlay(pageSound);
  }

  function turnTo(nextPage) {
    if (state.isAnimating) return;
    const target = clamp(nextPage, 0, state.pageCount - 1);
    if (target === state.currentPage) return;

    state.isAnimating = true;
    playPageSound();
    state.currentPage = target;
    renderReader();

    window.setTimeout(() => {
      state.isAnimating = false;
    }, prefersReducedMotion() ? 30 : 980);
  }

  function nextPage() {
    turnTo(state.currentPage + 1);
  }

  function previousPage() {
    turnTo(state.currentPage - 1);
  }

  function goToCover() {
    turnTo(0);
  }

  previousButton.addEventListener("click", previousPage);
  nextButton.addEventListener("click", nextPage);
  coverButton.addEventListener("click", goToCover);
  restartButton.addEventListener("click", goToCover);

  $$("[data-next]").forEach((button) => {
    button.addEventListener("click", nextPage);
  });

  // Click near either outer edge to turn the current leaf.
  readerStage.addEventListener("click", (event) => {
    if (event.target.closest("button, a, .quiz-card, .envelope, .gift-box")) return;
    const bounds = readerStage.getBoundingClientRect();
    const localX = event.clientX - bounds.left;
    const edgeZone = Math.max(34, bounds.width * 0.08);
    if (localX > bounds.width - edgeZone) nextPage();
    if (localX < edgeZone) previousPage();
  });

  /* ------------------------------------------------------------------------
     06. Touch / pointer swipe support
     --------------------------------------------------------------------- */
  readerStage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    state.pointerStartX = event.clientX;
    state.pointerStartY = event.clientY;
    state.pointerStartTime = Date.now();
  });

  readerStage.addEventListener("pointerup", (event) => {
    if (state.pointerStartX === null) return;

    const deltaX = event.clientX - state.pointerStartX;
    const deltaY = event.clientY - state.pointerStartY;
    const elapsed = Date.now() - state.pointerStartTime;
    state.pointerStartX = null;
    state.pointerStartY = null;

    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
    if (elapsed > 1100) return;

    if (deltaX < 0) nextPage();
    else previousPage();
  });

  readerStage.addEventListener("pointercancel", () => {
    state.pointerStartX = null;
    state.pointerStartY = null;
  });

  /* ------------------------------------------------------------------------
     07. Keyboard support
     --------------------------------------------------------------------- */
  window.addEventListener("keydown", (event) => {
    if (lightbox.classList.contains("is-visible")) {
      if (event.key === "Escape") closeLightbox();
      return;
    }

    if (event.key === "ArrowRight" || event.key === "PageDown") {
      event.preventDefault();
      nextPage();
    }
    if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      previousPage();
    }
    if (event.key === "Home") {
      event.preventDefault();
      goToCover();
    }
  });

  /* ------------------------------------------------------------------------
     08. Audio controls
     Browser autoplay is intentionally not forced. The user starts music.
     --------------------------------------------------------------------- */
  musicButton.addEventListener("click", async () => {
    if (!state.musicEnabled) {
      const played = await safePlay(backgroundMusic);
      state.musicEnabled = played;
    } else {
      pauseAudio(backgroundMusic);
      state.musicEnabled = false;
    }
    setButtonPressed(musicButton, state.musicEnabled);
    musicButton.textContent = state.musicEnabled ? "♫" : "♪";
  });

  soundButton.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    setButtonPressed(soundButton, state.soundEnabled);
  });

  backgroundMusic.addEventListener("ended", () => {
    state.musicEnabled = false;
    setButtonPressed(musicButton, false);
  });

  /* ------------------------------------------------------------------------
     09. Memory photo lightbox
     The default scrapbook art is editable; users can replace each photo-art
     span with an img element and keep the same .photo-trigger button.
     --------------------------------------------------------------------- */
  const photoArt = {
    "photo-art-one": "🌷",
    "photo-art-two": "🎠",
    "photo-art-three": "🌸",
    "photo-art-four": "🧸"
  };

  function openLightbox(button) {
    const caption = button.dataset.caption || "A little memory ♡";
    const art = $(".photo-art", button);
    let symbol = "♡";

    if (art) {
      const className = [...art.classList].find((name) => photoArt[name]);
      if (className) symbol = photoArt[className];
    }

    lightboxArt.textContent = symbol;
    lightboxCaption.textContent = caption;
    lightbox.classList.add("is-visible");
    lightbox.setAttribute("aria-hidden", "false");
    lightboxClose.focus();
  }

  function closeLightbox() {
    lightbox.classList.remove("is-visible");
    lightbox.setAttribute("aria-hidden", "true");
  }

  $$(".photo-trigger").forEach((button) => {
    button.addEventListener("click", () => openLightbox(button));
  });

  lightboxClose.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  /* ------------------------------------------------------------------------
     10. Little quiz data and engine
     --------------------------------------------------------------------- */
  const quizQuestions = [
    {
      question: "What makes an ordinary day feel special?",
      options: [
        "A. A giant pile of homework",
        "B. A little moment shared with you",
        "C. Running out of snacks"
      ],
      correct: 1,
      correctText: "Exactly! The little moments are the big ones ♡",
      wrongText: "Hehe, cute try! Pick the answer that feels like us."
    },
    {
      question: "What should we collect more of in 2027?",
      options: [
        "A. Beautiful memories",
        "B. Unread notifications",
        "C. Lost socks"
      ],
      correct: 0,
      correctText: "Yesss! Let's fill the year with lovely memories ✨",
      wrongText: "Not quite, sweetheart. We need more happy memories!"
    },
    {
      question: "What's the most important ingredient for a lovely year?",
      options: [
        "A. Perfect weather every day",
        "B. Unlimited cake",
        "C. Kindness, courage, and people who care"
      ],
      correct: 2,
      correctText: "You got it! And I hope you feel all three, every day 💗",
      wrongText: "Cake is a strong contender... but kindness wins!"
    }
  ];

  const quizQuestion = $("#quizQuestion");
  const quizOptions = $("#quizOptions");
  const quizProgress = $("#quizProgress");
  const quizFeedback = $("#quizFeedback");
  const quizNext = $("#quizNext");

  function renderQuizQuestion() {
    const item = quizQuestions[state.quizIndex];
    if (!item) return;

    state.quizAnswered = false;
    quizQuestion.textContent = item.question;
    quizProgress.textContent =
      `QUESTION ${state.quizIndex + 1} / ${quizQuestions.length}`;
    quizFeedback.textContent = "Choose the answer that feels right ♡";
    quizNext.disabled = true;
    quizNext.textContent = state.quizIndex === quizQuestions.length - 1
      ? "Finish quiz ✨"
      : "Next question →";

    quizOptions.innerHTML = "";
    item.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-option";
      button.textContent = option;
      button.addEventListener("click", () => chooseQuizAnswer(index));
      quizOptions.appendChild(button);
    });
  }

  function chooseQuizAnswer(selectedIndex) {
    if (state.quizAnswered) return;
    const item = quizQuestions[state.quizIndex];
    const buttons = $$(".quiz-option", quizOptions);
    state.quizAnswered = true;

    buttons.forEach((button, index) => {
      button.disabled = true;
      if (index === item.correct) button.classList.add("is-correct");
      else if (index === selectedIndex) button.classList.add("is-wrong");
    });

    const isCorrect = selectedIndex === item.correct;
    quizFeedback.textContent = isCorrect ? item.correctText : item.wrongText;
    quizNext.disabled = false;
    if (isCorrect) spawnConfetti(12);
  }

  quizNext.addEventListener("click", () => {
    if (!state.quizAnswered) return;
    if (state.quizIndex < quizQuestions.length - 1) {
      state.quizIndex += 1;
      renderQuizQuestion();
      return;
    }

    quizQuestion.textContent = "You did it, little star!";
    quizOptions.innerHTML = '<p class="quiz-finish">Your official score: 3/3 in being absolutely lovely. ♡</p>';
    quizFeedback.textContent = "That was the cutest little quiz!";
    quizNext.disabled = true;
    quizNext.textContent = "All done ♡";
    spawnConfetti(35);
  });

  renderQuizQuestion();

  /* ------------------------------------------------------------------------
     11. Gift box interaction
     --------------------------------------------------------------------- */
  const giftBox = $("#giftBox");
  const giftReveal = $("#giftReveal");
  const giftInstruction = $("#giftInstruction");

  giftBox.addEventListener("click", () => {
    if (state.giftOpened) {
      giftReveal.classList.toggle("is-visible");
      return;
    }

    state.giftOpened = true;
    giftBox.classList.add("is-open");
    giftReveal.classList.add("is-visible");
    giftInstruction.textContent = "A LITTLE LOVE, WRAPPED JUST FOR YOU ♡";
    spawnConfetti(45);
  });

  /* ------------------------------------------------------------------------
     12. Secret envelope interaction
     --------------------------------------------------------------------- */
  const envelope = $("#envelope");
  const envelopeHint = $("#envelopeHint");

  envelope.addEventListener("click", () => {
    state.envelopeOpened = !state.envelopeOpened;
    envelope.classList.toggle("is-open", state.envelopeOpened);
    envelopeHint.textContent = state.envelopeOpened
      ? "A LITTLE SECRET, STRAIGHT FROM THE HEART ♡"
      : "TAP THE ENVELOPE TO READ YOUR SECRET NOTE";
    if (state.envelopeOpened) spawnConfetti(14);
  });

  /* ------------------------------------------------------------------------
     13. Countdown to local New Year 2027
     Uses the visitor's local timezone and updates once per second.
     --------------------------------------------------------------------- */
  const countdownTarget = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
  const daysNode = $("#days");
  const hoursNode = $("#hours");
  const minutesNode = $("#minutes");
  const secondsNode = $("#seconds");
  const countdownMessage = $("#countdownMessage");

  const twoDigits = (value) => String(value).padStart(2, "0");

  function updateCountdown() {
    const now = Date.now();
    const distance = countdownTarget - now;

    if (distance <= 0) {
      daysNode.textContent = "00";
      hoursNode.textContent = "00";
      minutesNode.textContent = "00";
      secondsNode.textContent = "00";
      countdownMessage.textContent = "HELLO, 2027! LET THE MAGIC BEGIN ♡";
      return;
    }

    const days = Math.floor(distance / 86400000);
    const hours = Math.floor((distance % 86400000) / 3600000);
    const minutes = Math.floor((distance % 3600000) / 60000);
    const seconds = Math.floor((distance % 60000) / 1000);

    daysNode.textContent = twoDigits(days);
    hoursNode.textContent = twoDigits(hours);
    minutesNode.textContent = twoDigits(minutes);
    secondsNode.textContent = twoDigits(seconds);
  }

  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  /* ------------------------------------------------------------------------
     14. Canvas particles: soft sparkles, hearts, confetti and falling stars
     --------------------------------------------------------------------- */
  const canvasContext = magicCanvas.getContext("2d");
  const particles = [];
  let canvasWidth = 0;
  let canvasHeight = 0;
  let lastParticleTime = 0;

  const particleSymbols = ["✦", "♡", "✧", "·", "✿"];

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = window.innerWidth;
    canvasHeight = window.innerHeight;
    magicCanvas.width = Math.floor(canvasWidth * ratio);
    magicCanvas.height = Math.floor(canvasHeight * ratio);
    canvasContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function makeParticle(options = {}) {
    const x = options.x ?? Math.random() * canvasWidth;
    const y = options.y ?? -20;
    return {
      x,
      y,
      vx: options.vx ?? (Math.random() - .5) * .45,
      vy: options.vy ?? Math.random() * .8 + .25,
      size: options.size ?? Math.random() * 13 + 7,
      alpha: options.alpha ?? Math.random() * .5 + .25,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - .5) * .025,
      symbol: options.symbol ?? particleSymbols[
        Math.floor(Math.random() * particleSymbols.length)
      ],
      life: options.life ?? 1,
      decay: options.decay ?? .0015,
      color: options.color ?? ["#d99ab8", "#b9a8e7", "#e8b98a", "#b5d9e9"][
        Math.floor(Math.random() * 4)
      ]
    };
  }

  function spawnConfetti(amount = 24) {
    for (let index = 0; index < amount; index += 1) {
      particles.push(makeParticle({
        x: canvasWidth * (.2 + Math.random() * .6),
        y: canvasHeight * (.18 + Math.random() * .45),
        vx: (Math.random() - .5) * 3.2,
        vy: -Math.random() * 3 - .5,
        size: Math.random() * 17 + 8,
        alpha: .9,
        decay: .006 + Math.random() * .004,
        symbol: ["✦", "♡", "✿", "🎀"][Math.floor(Math.random() * 4)]
      }));
    }
  }

  function drawParticles(time) {
    if (!canvasContext) return;
    canvasContext.clearRect(0, 0, canvasWidth, canvasHeight);

    if (time - lastParticleTime > 500 && particles.length < 42) {
      particles.push(makeParticle());
      lastParticleTime = time;
    }

    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += particle.symbol === "·" ? 0 : .006;
      particle.rotation += particle.rotationSpeed;
      particle.life -= particle.decay;
      particle.alpha = Math.min(particle.alpha, particle.life);

      canvasContext.save();
      canvasContext.translate(particle.x, particle.y);
      canvasContext.rotate(particle.rotation);
      canvasContext.globalAlpha = Math.max(0, particle.alpha);
      canvasContext.fillStyle = particle.color;
      canvasContext.font = `${particle.size}px "Nunito", sans-serif`;
      canvasContext.textAlign = "center";
      canvasContext.fillText(particle.symbol, 0, 0);
      canvasContext.restore();

      if (particle.y > canvasHeight + 30 || particle.life <= 0) {
        particles.splice(index, 1);
      }
    }

    state.animationFrame = window.requestAnimationFrame(drawParticles);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  if (!prefersReducedMotion()) {
    state.animationFrame = window.requestAnimationFrame(drawParticles);
  }

  /* ------------------------------------------------------------------------
     15. Interactive sticker behavior
     Decorative stickers get a tiny wiggle when clicked.
     --------------------------------------------------------------------- */
  $$(".cover-sticker, .cover-bunny, .welcome-bunny, .quiz-mascot").forEach((sticker) => {
    sticker.setAttribute("tabindex", "0");
    sticker.setAttribute("role", "button");
    sticker.setAttribute("aria-label", "Cute interactive sticker");
    const wiggle = () => {
      sticker.animate(
        [
          { transform: "rotate(0deg) scale(1)" },
          { transform: "rotate(-12deg) scale(1.15)" },
          { transform: "rotate(10deg) scale(1.12)" },
          { transform: "rotate(0deg) scale(1)" }
        ],
        { duration: 480, easing: "ease-out" }
      );
      spawnConfetti(5);
    };
    sticker.addEventListener("click", wiggle);
    sticker.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        wiggle();
      }
    });
  });

  /* ------------------------------------------------------------------------
     16. Visibility and lifecycle
     --------------------------------------------------------------------- */
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pauseAudio(backgroundMusic);
      state.musicEnabled = false;
      setButtonPressed(musicButton, false);
    }
  });

  window.addEventListener("pagehide", () => {
    if (state.animationFrame) {
      window.cancelAnimationFrame(state.animationFrame);
    }
    pauseAudio(backgroundMusic);
    unlockOrientationIfPossible();
  });

  /* ------------------------------------------------------------------------
     17. Optional orientation lock request after a deliberate gesture
     The site still works if the browser rejects this request.
     --------------------------------------------------------------------- */
  orientationScreen.addEventListener("dblclick", async () => {
    await requestLandscapeLock();
    updateOrientationHint();
  });

  /* ------------------------------------------------------------------------
     18. Public customization helpers
     Exposed only as a small, documented API for easy editing in DevTools.
     --------------------------------------------------------------------- */
  window.VelvetGift = Object.freeze({
    goToCover,
    nextPage,
    previousPage,
    openGift: () => giftBox.click(),
    openSecretLetter: () => envelope.click(),
    confetti: spawnConfetti,
    get currentPage() {
      return state.currentPage + 1;
    }
  });

  /* ------------------------------------------------------------------------
     19. Initial state
     --------------------------------------------------------------------- */
  setButtonPressed(musicButton, false);
  setButtonPressed(soundButton, true);
  renderReader();
})();
