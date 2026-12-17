(() => {
  const game = document.getElementById("game");
  const track = document.getElementById("track");
  const entitiesEl = document.getElementById("entities");
  const player = document.getElementById("player");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const screenMenu = document.getElementById("screen-menu");
  const screenOver = document.getElementById("screen-over");
  const finalScoreEl = document.getElementById("final-score");
  const finalBestEl = document.getElementById("final-best");
  const factEl = document.getElementById("fact");
  const btnStart = document.getElementById("btn-start");
  const btnRestart = document.getElementById("btn-restart");

  const LANES = 3;
  const BEST_KEY = "durbar-dodge-best";

  const FACTS = [
    "Kano's Kofar Mata dye pits have been colouring cloth indigo for over 500 years.",
    "The Kano city walls (Ganjar Gwadura) once stretched around 14 km.",
    "Kano was the northern terminus of trans-Saharan trade caravans.",
    "The Durbar festival showcases thousands of horses of the Kano Emirate.",
    "Kano's groundnut pyramids were once a world-famous sight.",
    "Gidan Makama museum stands inside the old Kano city.",
    "Kurmi Market in Kano dates back to the 14th century.",
  ];

  const BAD_TYPES = ["🛒", "🚪", "🧱"];

  const store = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch {}
    },
  };

  let state = "menu";
  let lane = 1;
  let score = 0;
  let best = Number(store.get(BEST_KEY) || 0);
  let speed = 260;
  let spawnTimer = 0;
  let spawnGap = 1.05;
  let lastTime = 0;
  let rafId = 0;
  let ents = [];
  let playerZone = { top: 0, bottom: 0 };

  bestEl.textContent = best;

  function measurePlayer() {
    const h = track.clientHeight;
    const ph = player.offsetHeight || 64;
    const bottom = h - player.offsetTop;
    playerZone.top = bottom - ph + 8;
    playerZone.bottom = bottom + 8;
  }

  function setLane(next) {
    lane = Math.max(0, Math.min(LANES - 1, next));
    player.className = "lane-" + lane;
  }

  // ---------- spawning ----------
  function spawn(type) {
    const el = document.createElement("div");
    const usedLanes = new Set(
      ents.filter((e) => e.y < 120).map((e) => e.lane)
    );
    let l;
    if (type === "bad") {
      const free = [0, 1, 2].filter((n) => !usedLanes.has(n));
      l = free.length ? free[(Math.random() * free.length) | 0] : (Math.random() * LANES) | 0;
    } else {
      const badLanes = new Set(
        ents.filter((e) => e.kind === "bad" && e.y < 220).map((e) => e.lane)
      );
      const free = [0, 1, 2].filter((n) => !badLanes.has(n));
      l = free.length ? free[(Math.random() * free.length) | 0] : (Math.random() * LANES) | 0;
    }

    el.className = "ent " + (type === "nut" ? "nut" : "bad");
    el.style.left = (l * 100) / LANES + "%";
    if (type === "nut") {
      el.innerHTML = '<span class="stack">🌰</span>';
    } else {
      el.textContent = BAD_TYPES[(Math.random() * BAD_TYPES.length) | 0];
    }
    entitiesEl.appendChild(el);

    ents.push({
      el,
      lane: l,
      kind: type,
      y: -70,
      size: type === "nut" ? 34 : 54,
    });
  }

  function recycle(ent) {
    ent.el.remove();
    ents = ents.filter((e) => e !== ent);
  }

  function clearEntities() {
    ents.forEach((e) => e.el.remove());
    ents = [];
  }

  // ---------- loop ----------
  function frame(now) {
    if (state !== "playing") return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    speed = Math.min(700, 260 + score * 1.1);

    // score from distance
    score += (speed * dt) / 10;
    scoreEl.textContent = Math.floor(score);

    // spawn
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnGap = Math.max(0.5, 1.05 - score / 900);
      spawnTimer = spawnGap;
      if (Math.random() < 0.72) spawn("bad");
      if (Math.random() < 0.85) spawn("nut");
    }

    // move + collide
    for (const ent of [...ents]) {
      ent.y += speed * dt;
      ent.el.style.transform = `translateY(${ent.y}px)`;

      if (ent.y > track.clientHeight + 60) {
        recycle(ent);
        continue;
      }

      if (ent.lane !== lane) continue;

      const size = ent.size;
      if (ent.y + size > playerZone.top && ent.y < playerZone.bottom) {
        if (ent.kind === "bad") return gameOver();
        score += 10;
        ent.el.classList.add("popped");
        setTimeout(() => recycle(ent), 280);
        ents = ents.filter((e) => e !== ent);
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  // ---------- state ----------
  function startGame() {
    clearEntities();
    score = 0;
    speed = 260;
    spawnTimer = 0.5;
    scoreEl.textContent = "0";
    setLane(1);
    screenMenu.classList.add("hidden");
    screenOver.classList.add("hidden");
    game.classList.remove("menu", "over");
    state = "playing";
    measurePlayer();
    lastTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frame);
  }

  function gameOver() {
    state = "over";
    game.classList.add("over");
    cancelAnimationFrame(rafId);

    const s = Math.floor(score);
    let isRecord = false;
    if (s > best) {
      best = s;
      store.set(BEST_KEY, best);
      bestEl.textContent = best;
      isRecord = true;
    }

    finalScoreEl.textContent = s;
    finalBestEl.textContent = best;
    factEl.textContent = (isRecord ? "🏆 New record! " : "") + FACTS[(Math.random() * FACTS.length) | 0];
    screenOver.classList.remove("hidden");
  }

  // ---------- input ----------
  function onKey(e) {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
      e.preventDefault();
      if (state === "playing") setLane(lane - 1);
    } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
      e.preventDefault();
      if (state === "playing") setLane(lane + 1);
    } else if (e.key === " " || e.key === "Enter" || e.key.toLowerCase() === "r") {
      e.preventDefault();
      if (state === "menu") startGame();
      else if (state === "over") startGame();
    }
  }

  let touchX = null;
  function onTouchStart(e) {
    touchX = e.changedTouches[0].clientX;
  }
  function onTouchEnd(e) {
    if (touchX === null || state !== "playing") return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 24) setLane(lane + (dx > 0 ? 1 : -1));
    touchX = null;
  }

  window.addEventListener("keydown", onKey);
  track.addEventListener("touchstart", onTouchStart, { passive: true });
  track.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("resize", measurePlayer);

  document.querySelectorAll(".ctrl").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state === "playing") setLane(lane + Number(btn.dataset.dir));
    });
  });

  btnStart.addEventListener("click", startGame);
  btnRestart.addEventListener("click", startGame);

  game.classList.add("menu");
})();
