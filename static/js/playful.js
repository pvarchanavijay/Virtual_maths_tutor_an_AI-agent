(() => {
const style = document.createElement("style");
style.textContent = `
body { background:linear-gradient(135deg,#fff3c4,#ffd9ec 50%,#cdeeff) fixed; }
.teacher-stage { cursor:pointer; background:linear-gradient(160deg,#bde9ff,#e6d6ff 60%,#ffd6e8); }
.solve-button,.primary-button { background:#e8477f; font-size:12px; }
.quick-prompts button:nth-of-type(1) { background:#ffe08a; }
.quick-prompts button:nth-of-type(2) { background:#b9f0cf; }
.quick-prompts button:nth-of-type(3) { background:#c9dcff; }
button:not(:disabled):hover { transform:translateY(-2px) rotate(-1deg); }
.bubble { position:absolute; z-index:4; top:38px; right:10px; padding:8px 12px; border-radius:16px 16px 16px 3px; background:#fff; font-size:13px; font-weight:700; opacity:0; transform:scale(.6); transition:.25s; }
.bubble.show { opacity:1; transform:scale(1); }
.emma-image { transform-origin:50% 100%; }
.emma-image.wave { animation:sway 1.2s ease; }
.emma-image.think { animation:think 1.8s ease-in-out infinite; }
.emma-image.nod { animation:nod .9s ease; }
.emma-image.lean { animation:lean 1.6s ease; }
.emma-image.cheer { animation:jump .6s ease 3; }
@keyframes sway { 30% { transform:rotate(-4deg); } 70% { transform:rotate(3deg); } }
@keyframes think { 50% { transform:rotate(-4deg) translateX(-6px); } }
@keyframes nod { 30%,70% { transform:translateY(8px) scale(1.02,.98); } 50% { transform:none; } }
@keyframes lean { 30%,70% { transform:translateX(16px) rotate(4deg); } }
@keyframes jump { 40% { transform:translateY(-28px) scale(.98,1.03); } 75% { transform:scale(1.03,.96); } }
.confetti { position:fixed; top:-30px; z-index:30; font-size:20px; pointer-events:none; animation:fall 2.8s ease-in forwards; }
@keyframes fall { to { transform:translateY(105vh) rotate(540deg); } }
@media (prefers-reduced-motion:reduce) { .emma-image { animation:none!important; } }
`;
document.head.append(style);

// Emma's actions and classroom fun.
const stage = document.querySelector(".teacher-stage");
const bubble = document.createElement("div");
bubble.className = "bubble";
stage.append(bubble);

const actions = { wave: "👋 Hi there!", think: "🤔 Let me think…", nod: "👍 Watch this", lean: "👉 Look here", cheer: "🎉 We did it!" };
let bubbleTimer;
function act(name) {
  const canvas = document.getElementById("emmaCanvas");
  canvas.classList.remove(...Object.keys(actions));
  void canvas.offsetWidth; // restarts the animation
  canvas.classList.add(name);
  if ((name === "wave" || name === "cheer") && !Emma.talking) {
    Emma.writing = true; // raises her hand
    setTimeout(() => (Emma.writing = false), 1500);
  }
  bubble.textContent = actions[name];
  bubble.classList.add("show");
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove("show"), 2200);
}

function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 70; i++) {
    const bit = document.createElement("span");
    bit.className = "confetti";
    bit.textContent = ["★", "●", "▲", "π", "+", "÷"][i % 6];
    bit.style.left = `${Math.random() * 100}vw`;
    bit.style.color = `hsl(${Math.random() * 360} 80% 60%)`;
    bit.style.animationDelay = `${Math.random() * .8}s`;
    document.body.append(bit);
    setTimeout(() => bit.remove(), 3800);
  }
}

stage.addEventListener("click", () => act(["wave", "cheer", "nod", "lean"][Math.floor(Math.random() * 4)]));
setTimeout(() => act("wave"), 800);

// Follows the lesson by watching the page, so script.js needs no changes.
function watch(id, options, run) {
  new MutationObserver(run).observe(document.getElementById(id), options);
}
watch("solveButton", { attributes: true }, () => document.getElementById("solveButton").disabled && act("think"));
let turn = 0;
watch("teacherSpeech", { childList: true }, () => act(turn++ % 2 ? "lean" : "nod"));
watch("pauseLesson", { childList: true }, () => {
  const button = document.getElementById("pauseLesson"), next = document.getElementById("nextStep");
  if (button.textContent === "Play" && !button.disabled && next.disabled) { act("cheer"); confetti(); }
});
})();
