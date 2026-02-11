const $ = (sel) => document.querySelector(sel);

function fitCanvasToScreen(canvas) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function lerp(a, b, t) { return a + (b - a) * t; }

function nextValentinesTarget() {
  const now = new Date();
  const year = now.getFullYear();
  const targetThis = new Date(year, 1, 14, 0, 0, 0);
  if (now < targetThis) return targetThis;
  return new Date(year + 1, 1, 14, 0, 0, 0);
}

function formatCountdown(ms) {
  const total = Math.max(0, ms);
  const sec = Math.floor(total / 1000);
  const days = Math.floor(sec / (24 * 3600));
  const rem = sec % (24 * 3600);
  const hh = Math.floor(rem / 3600);
  const mm = Math.floor((rem % 3600) / 60);
  const ss = rem % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return `${days} días ${pad(hh)}:${pad(mm)}:${pad(ss)}`;
}

function insideHeart(nx, ny) {
  const a = nx * nx + ny * ny - 1;
  return (a * a * a - nx * nx * ny * ny * ny) <= 0;
}

const heartBtn = $("#heartBtn");
const dropDot = $("#dropDot");
const treeCanvas = $("#treeCanvas");
const confettiCanvas = $("#confettiCanvas");

const bottomPanel = $("#bottomPanel");
const countdownEl = $("#countdown");

const messageEl = $("#message");
const questionEl = $("#question");
const btnYes = $("#btnYes");
const btnNo = $("#btnNo");
const hintEl = $("#hint");

let treeCtx;
let confettiCtx;

let state = "intro";
let growStartMs = 0;

const TREE = {
  baseY: 0,
  baseX: 0,
  leaves: [],
  leafSpawned: false
};

const COUNT = {
  target: nextValentinesTarget(),
  timer: null
};

const TEXT = {
  preAsk: `Para el amor de mi vida:\n\nOtro año con la posibilidad de pasar esta fecha a tu lado,\ny me siento el hombre mas feliz del mundo, asi que...`
};

const FLOW = {
  start: "q1",
  q1: {
    title: `Me permitirias ser tu San Valentín?`,
    a: { label: "Sí", next: "q2_yes" },
    b: { label: "No", next: "q2_no" }
  },
  q2_yes: {
    title: `Ahuevo!\n\nEntonces este 14, te robare :D\nPrometo comer como unos puercos, reir como locos y amarnos un dia mas del año.\n\nAhora, ¿Que me pongo?`,
    a: { label: "Yo te ayudo, mi amor", next: "end_yes_formal" },
    b: { label: "Alch no se, es tu pedo", next: "end_yes_casual" }
  },
  q2_no: {
    title: `¿Segura!!!?\n\nTe dare otra oportunidad.\n¿ME PERMITES SER TU SAN VALENTIN!?`,
    a: { label: "Perdon, mi amor. Claro que quiero.", next: "end_no_cafe" },
    b: { label: "Si, mi vida. Obviamento quiero que seas mi San Valentin", next: "end_no_respect" }
  },
  end_yes_formal: {
    endText: `Perfecto\n\n¿Que haria sin ti? jajaja\nNos vemos este 14 de febrero/15 de febrero\n\nTe amo, preciosa.`
  },
  end_yes_casual: {
    endText: `Vaya\n\nMe ire encuerado tons.\n\nTe amo.`
  },
  end_no_cafe: {
    endText: `Te perdono, mi cielo.\nTodos cometemos errores, pero nos hace mejores personas aprender de ello.\n\nTe amo.`
  },
  end_no_respect: {
    endText: `Lo sabia\n\nClaro que sere tu San Valentin, mi cielo:D.\nNos vemos en el carnaval. Te amo!`
  }
};

let currentNodeId = null;

function drawHeart(ctx, x, y, size, rot = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  const s = size;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.bezierCurveTo(0, -s * 0.2, -s * 0.8, -s * 0.2, -s * 0.8, s * 0.3);
  ctx.bezierCurveTo(-s * 0.8, s * 0.8, -s * 0.2, s * 0.95, 0, s * 1.2);
  ctx.bezierCurveTo(s * 0.2, s * 0.95, s * 0.8, s * 0.8, s * 0.8, s * 0.3);
  ctx.bezierCurveTo(s * 0.8, -s * 0.2, 0, -s * 0.2, 0, s * 0.3);
  ctx.closePath();

  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, "rgba(200,29,58,0.95)");
  g.addColorStop(1, "rgba(255,107,138,0.95)");
  ctx.fillStyle = g;
  ctx.fill();

  ctx.restore();
}

function spawnLeavesHeart(W, H) {
  TREE.leaves.length = 0;

  const cx = TREE.baseX;
  const cy = TREE.baseY - H * 0.45;

  const scaleX = W * 0.18;
  const scaleY = H * 0.22;

  const N = 1100;

  for (let i = 0; i < N; i++) {
    let nx, ny;
    let tries = 0;
    do {
      nx = (Math.random() * 2.4) - 1.2;
      ny = (Math.random() * 2.4) - 1.2;
      tries++;
      if (tries > 80) break;
    } while (!insideHeart(nx, ny));

    const tx = cx + nx * scaleX + (Math.random() - 0.5) * 8;
    const ty = cy - ny * scaleY + (Math.random() - 0.5) * 8;

    const size = 7 + Math.random() * 8;

    const pop = 0.35 + Math.random() * 0.9;
    const baseAlpha = 0.45 + Math.random() * 0.55;

    const sx = cx + (Math.random() - 0.5) * 14;
    const sy = TREE.baseY - H * 0.18 + (Math.random() - 0.5) * 20;

    TREE.leaves.push({
      x: sx,
      y: sy,
      tx: tx,
      ty: ty,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      rot: (Math.random() - 0.5) * 0.45,
      vr: (Math.random() - 0.5) * 0.006,
      size,
      alpha: 0,
      baseAlpha,
      pop
    });
  }
}

function updateLeaves() {
  for (const p of TREE.leaves) {
    p.alpha = clamp(p.alpha + 0.02 * p.pop, 0, p.baseAlpha);
    p.rot += p.vr;
    p.x += p.vx;
    p.y += p.vy;
    p.x = lerp(p.x, p.tx, 0.020);
    p.y = lerp(p.y, p.ty, 0.020);
  }
}

function renderLeaves(ctx) {
  for (const p of TREE.leaves) {
    drawHeart(ctx, p.x, p.y, p.size, p.rot, p.alpha);
  }
}

function drawTree(ctx, t) {
  ctx.clearRect(0, 0, treeCanvas.clientWidth, treeCanvas.clientHeight);

  const W = treeCanvas.clientWidth;
  const H = treeCanvas.clientHeight;

  const grow = clamp(t, 0, 1);

  TREE.baseX = W * 0.56;
  TREE.baseY = H - 86;

  const trunkH = H * 0.48;
  const trunkTopY = TREE.baseY - trunkH * grow;

  ctx.fillStyle = "rgba(0,0,0,0.06)";
  ctx.beginPath();
  ctx.ellipse(TREE.baseX, TREE.baseY + 8, W * 0.09, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const trunkW = W * 0.022;
  const tilt = W * 0.01;

  ctx.save();
  ctx.translate(TREE.baseX, 0);

  const x0 = 0;
  const y0 = TREE.baseY;
  const y1 = trunkTopY;

  ctx.fillStyle = "#9a5b2e";
  ctx.beginPath();
  ctx.moveTo(x0 - trunkW * 0.7, y0);
  ctx.lineTo(x0 - trunkW * 0.35, y1);
  ctx.lineTo(x0 + trunkW * 0.55 + tilt * 0.2, y1);
  ctx.lineTo(x0 + trunkW * 0.9, y0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.beginPath();
  ctx.moveTo(x0 - trunkW * 0.25, y0);
  ctx.lineTo(x0 - trunkW * 0.15, y1);
  ctx.lineTo(x0 + trunkW * 0.1, y1);
  ctx.lineTo(x0 + trunkW * 0.25, y0);
  ctx.closePath();
  ctx.fill();

  if (grow > 0.25) {
    const brT = clamp((grow - 0.25) / 0.75, 0, 1);

    ctx.strokeStyle = "#7f4a25";
    ctx.lineCap = "round";
    ctx.lineWidth = trunkW * 0.9;

    const midY = lerp(y0, y1, 0.55);
    const topY = lerp(y0, y1, 0.78);

    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(-W * 0.12 * brT, midY - H * 0.10 * brT);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(W * 0.12 * brT, midY - H * 0.10 * brT);
    ctx.stroke();

    ctx.lineWidth = trunkW * 0.65;

    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(-W * 0.08 * brT, topY - H * 0.07 * brT);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(W * 0.08 * brT, topY - H * 0.07 * brT);
    ctx.stroke();
  }

  ctx.restore();

  if (grow > 0.35 && !TREE.leafSpawned) {
    TREE.leafSpawned = true;
    spawnLeavesHeart(W, H);
  }

  if (TREE.leafSpawned) {
    updateLeaves();
    renderLeaves(ctx);
  }
}

const CONF = { parts: [], running: false };

function startHeartRain() {
  CONF.parts.length = 0;
  CONF.running = true;

  const W = confettiCanvas.clientWidth;
  const N = 120;
  for (let i = 0; i < N; i++) {
    CONF.parts.push({
      x: Math.random() * W,
      y: -Math.random() * 500,
      vy: 1.2 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.8,
      rot: (Math.random() - 0.5) * 1.2,
      vr: (Math.random() - 0.5) * 0.05,
      size: 6 + Math.random() * 10,
      alpha: 0.7 + Math.random() * 0.3
    });
  }
}

function drawConfetti() {
  if (!CONF.running) return;

  const ctx = confettiCtx;
  const W = confettiCanvas.clientWidth;
  const H = confettiCanvas.clientHeight;

  ctx.clearRect(0, 0, W, H);

  for (const p of CONF.parts) {
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;

    if (p.y > H + 50) {
      p.y = -50;
      p.x = Math.random() * W;
    }
    drawHeart(ctx, p.x, p.y, p.size, p.rot, p.alpha);
  }
}

function hideIntro() { heartBtn.classList.add("hidden"); }
function showCountdown() { bottomPanel.classList.add("show"); }
function setMessage(text) { messageEl.textContent = text; messageEl.classList.add("show"); }
function showQuestion() { questionEl.classList.add("show"); questionEl.style.display = ""; }
function hideQuestion() { questionEl.classList.remove("show"); questionEl.style.display = "none"; }
function resetMessageBox() { messageEl.classList.add("show"); }

function setQuestion(nodeId) {
  currentNodeId = nodeId;
  const node = FLOW[nodeId];
  if (!node) return;

  hintEl.textContent = "";

  if (node.endText) {
    state = "result";
    hideQuestion();
    messageEl.textContent = node.endText;
    resetMessageBox();
    if (nodeId.startsWith("end_yes")) {
      confettiCanvas.classList.add("show");
      startHeartRain();
    }
    return;
  }

  const h2 = questionEl.querySelector("h2");
  if (h2) h2.textContent = node.title;

  btnYes.textContent = node.a.label;
  btnNo.textContent = node.b.label;

  showQuestion();
}

function answerQuestion(which) {
  if (state !== "ask") return;
  const node = FLOW[currentNodeId];
  if (!node || node.endText) return;
  const nextId = which === "a" ? node.a.next : node.b.next;
  setQuestion(nextId);
}

function startCountdown() {
  if (COUNT.timer) clearInterval(COUNT.timer);

  const tick = () => {
    const now = new Date();
    const ms = COUNT.target - now;
    countdownEl.textContent = formatCountdown(ms);
    if (ms <= 0) countdownEl.textContent = formatCountdown(0);
  };

  tick();
  COUNT.timer = setInterval(tick, 250);
}

function loop(ts) {
  if (!treeCtx) treeCtx = fitCanvasToScreen(treeCanvas);
  if (!confettiCtx) confettiCtx = fitCanvasToScreen(confettiCanvas);

  if (state !== "intro") {
    let growT = 0;

    if (state === "grow" || state === "countdown" || state === "ask" || state === "result") {
      const elapsedGrow = (ts - growStartMs) / 1000;
      growT = clamp(elapsedGrow / 2.6, 0, 1);
    }

    drawTree(treeCtx, growT);

    if (state === "grow" && growT >= 1) {
      state = "countdown";
      showCountdown();
      startCountdown();

      setTimeout(() => setMessage(TEXT.preAsk), 700);
      setTimeout(() => {
        state = "ask";
        setQuestion(FLOW.start);
      }, 1700);
    }
  }

  if (CONF.running) drawConfetti();

  requestAnimationFrame(loop);
}

function startSequence(e) {
  if (state !== "intro") return;
  e.preventDefault();
  e.stopPropagation();

  state = "drop";

  const stage = document.querySelector(".stage");
  const baseline = document.querySelector(".baseline");

  const stageRect = stage.getBoundingClientRect();
  const baseRect = baseline.getBoundingClientRect();
  const heartRect = heartBtn.getBoundingClientRect();

  const startX = (heartRect.left + heartRect.width / 2) - stageRect.left;
  const startY = (heartRect.top + heartRect.height / 2) - stageRect.top;

  const endY = baseRect.top - stageRect.top;
  const dotSize = 18;

  hideIntro();

  dropDot.style.left = `${startX}px`;
  dropDot.style.top = `${startY}px`;
  dropDot.classList.remove("hidden");
  dropDot.classList.add("show");

  const anim = dropDot.animate(
    [{ top: `${startY}px` }, { top: `${endY - dotSize / 2}px` }],
    { duration: 1500, easing: "cubic-bezier(.2,.9,.2,1)", fill: "forwards" }
  );

  anim.onfinish = () => {
    dropDot.classList.add("hidden");
    dropDot.classList.remove("show");
    TREE.leafSpawned = false;
    growStartMs = performance.now();
    state = "grow";
  };
}

btnYes.addEventListener("click", () => { answerQuestion("a"); });
btnNo.addEventListener("click", () => { answerQuestion("b"); });

heartBtn.addEventListener("pointerdown", startSequence);
heartBtn.addEventListener("click", startSequence);

window.addEventListener("resize", () => {
  treeCtx = fitCanvasToScreen(treeCanvas);
  confettiCtx = fitCanvasToScreen(confettiCanvas);
});

treeCtx = fitCanvasToScreen(treeCanvas);
confettiCtx = fitCanvasToScreen(confettiCanvas);
requestAnimationFrame(loop);
