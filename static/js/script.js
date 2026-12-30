const $ = (id) => document.getElementById(id);
const board = $("boardContent"), chalk = $("chalkCursor"), surface = $("boardSurface");
let steps = [], intro = "", index = -1, run = 0, playing = false, muted = false;
let audioCtx, source, analyser, useBrowserVoice = true;
const audioCache = new Map();
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 4000);
}

async function post(url, body) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(url === "/api/solve" ? 90000 : 30000) })
    .catch((error) => {
      throw new Error(error.name === "TimeoutError" ? "Gemini took too long. Check the black window and your internet, then try again." : "Cannot reach the server. Is the black window still open?");
    });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Request failed.");
  return response;
}

function getAudio(text) {
  if (!audioCache.has(text)) {
    const job = post("/api/speak", { text }).then((r) => r.arrayBuffer()).then((b) => audioCtx.decodeAudioData(b));
    job.catch(() => audioCache.delete(text));
    audioCache.set(text, job);
  }
  return audioCache.get(text);
}

function stopSound() {
  if (source) { try { source.stop(); } catch {} source = null; }
  window.speechSynthesis?.cancel();
  Emma.talking = Emma.writing = false;
}

function femaleVoice() {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  return voices.find((v) => /female|zira|jenny|aria|samantha|heera|neerja|susan|hazel/i.test(v.name)) || voices[0];
}

// Prepares speech; resolves to a function that starts it and returns {seconds, finished}.
async function prepareSpeech(text) {
  const estimate = text.split(/\s+/).length / 2.4;
  if (muted) return () => ({ seconds: estimate, finished: wait(estimate * 1000) });
  if (!useBrowserVoice) {
    try {
      const buffer = await getAudio(text);
      return () => {
        source = audioCtx.createBufferSource();
        source.buffer = buffer;
        source.connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        Emma.level = () => {
          analyser.getByteTimeDomainData(samples);
          return Math.min(1, Math.sqrt(samples.reduce((s, v) => s + (v - 128) ** 2, 0) / samples.length) / 30);
        };
        const finished = new Promise((done) => (source.onended = done));
        source.start();
        return { seconds: buffer.duration, finished };
      };
    } catch (error) {
      useBrowserVoice = true;
      toast(`Using the browser's voice instead. ${error.message}`);
    }
  }
  return () => {
    if (!window.speechSynthesis) return { seconds: estimate, finished: wait(estimate * 1000) };
    const u = window.currentUtterance = new SpeechSynthesisUtterance(text);
    u.voice = femaleVoice() || null;
    u.pitch = 1.1; u.rate = .93;
    Emma.level = () => Math.abs(Math.sin(performance.now() / 85)) * .8;
    const finished = new Promise((done) => { u.onend = u.onerror = done; setTimeout(done, estimate * 1800 + 2000); });
    speechSynthesis.speak(u);
    return { seconds: estimate, finished };
  };
}

function addLine(className, text) {
  const p = document.createElement("p");
  p.className = `board-line ${className}`;
  p.textContent = text;
  board.append(p);
  return p;
}

async function makeStep(step, number) {
  const label = addLine("label-line", `${number + 1}. ${step.label}`);
  const math = addLine(number === steps.length - 1 ? "answer-line" : "math-line", "");
  const tex = step.equation.replace(/^\s*(\$+|\\\[|\\\()|(\$+|\\\]|\\\))\s*$/g, "");
    try {
    math.append(await MathJax.tex2chtmlPromise(tex, { display: false }));
    MathJax.startup.document.clear();
    MathJax.startup.document.updateDocument();
  } catch (error) {
    console.error("Equation error:", error);
    math.textContent = tex;
  }
  return [label, math];
}

// Reveals a line from left to right, with the chalk following the edge.
function write(line, ms, token) {
  const ink = document.createElement("span");
  ink.className = "ink";
  ink.append(...line.childNodes);
  line.append(ink);
  board.scrollTop = board.scrollHeight;
  chalk.style.display = "block";
  const start = performance.now();
  return new Promise((done) => {
    (function move(now) {
      const p = token === run ? Math.min(1, Math.max(0, now - start) / ms) : 1;
      ink.style.clipPath = `inset(-20% ${100 - p * 100}% -20% 0)`;
      const box = ink.getBoundingClientRect(), base = surface.getBoundingClientRect();
      chalk.style.left = `${box.left - base.left + box.width * p}px`;
      chalk.style.top = `${box.top - base.top + box.height * (.4 + Math.sin(now / 55) * .25)}px`;
      if (p < 1) requestAnimationFrame(move);
      else { chalk.style.display = "none"; done(); }
    })(start);
  });
}

function controls() {
  $("previousStep").disabled = index <= 0;
  $("nextStep").disabled = !steps.length || index >= steps.length - 1;
  $("pauseLesson").disabled = !steps.length;
  $("pauseLesson").textContent = playing ? "Pause" : "Play";
  const done = Math.max(0, index + 1);
  $("progressText").textContent = steps.length ? `Step ${done} of ${steps.length}` : "Waiting for a question";
  $("stepCounter").textContent = steps.length ? `STEP ${done} OF ${steps.length}` : "READY";
  $("progressBar").style.width = `${steps.length ? (done / steps.length) * 100 : 0}%`;
}

// Teaches from step `from` (-1 is the introduction) to the end.
async function teach(from) {
  stopSound();
  const token = ++run;
  playing = true;
  board.innerHTML = "";
  for (let i = 0; i < from; i++) await makeStep(steps[i], i);
  for (let i = from; i < steps.length; i++) {
    if (token !== run) return;
    index = i;
    controls();
    const text = i < 0 ? intro : steps[i].explanation;
    $("teacherSpeech").textContent = "Let me think…";
    $("typingIndicator").classList.add("show");
    const start = await prepareSpeech(text);
    if (token !== run) return;
    const lines = i < 0 ? [] : await makeStep(steps[i], i);
    if (token !== run) return;
    lines.forEach((l) => (l.style.visibility = "hidden"));
    $("teacherSpeech").textContent = text;
    $("typingIndicator").classList.remove("show");
    const speech = start();
    Emma.talking = true;
    if (steps[i + 1] && !muted && !useBrowserVoice) getAudio(steps[i + 1].explanation).catch(() => {});
    for (const line of lines) {
      if (token !== run) return;
      line.style.visibility = "";
      Emma.writing = true;
      await write(line, Math.min(3000, speech.seconds * 400), token);
    }
    if (token !== run) return;
    Emma.writing = false;
    await speech.finished;
    if (token !== run) return;
    Emma.talking = false;
    await wait(500);
  }
  if (token === run) { playing = false; controls(); }
}

function pause() {
  run++;
  playing = false;
  stopSound();
  chalk.style.display = "none";
  $("typingIndicator").classList.remove("show");
  controls();
}

async function ask(question) {
  // The audio engine must be started by a click or key press.
  if (!audioCtx) {
    audioCtx = new AudioContext();
    analyser = audioCtx.createAnalyser();
    analyser.connect(audioCtx.destination);
  }
  audioCtx.resume();
  pause();
  steps = []; index = -1;
  controls();
  const token = run;
  useBrowserVoice = false;
  board.innerHTML = '<p class="board-hint">Emma is working it out…</p>';
  $("solveButton").disabled = true;
  try {
    const lesson = await (await post("/api/solve", { question })).json();
    if (token !== run) return;
    if (!lesson.is_math || !lesson.steps.length) {
      board.innerHTML = "";
      addLine("math-line", lesson.intro);
      $("teacherSpeech").textContent = lesson.intro;
      return;
    }
    ({ steps, intro } = lesson);
    teach(-1);
  } catch (error) {
    board.innerHTML = "";
    addLine("math-line", error.message);
  } finally {
    $("solveButton").disabled = false;
  }
}

$("questionForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const question = $("questionInput").value.trim();
  if (question && !$("solveButton").disabled) ask(question);
});
document.querySelectorAll("[data-question]").forEach((b) => b.addEventListener("click", () => {
  if ($("solveButton").disabled) return;
  $("questionInput").value = b.dataset.question;
  ask(b.dataset.question);
}));
$("pauseLesson").addEventListener("click", () => (playing ? pause() : teach(index >= steps.length - 1 ? -1 : index)));
$("previousStep").addEventListener("click", () => teach(index - 1));
$("nextStep").addEventListener("click", () => teach(index + 1));
$("repeatSpeech").addEventListener("click", () => steps.length && teach(Math.max(0, index)));
$("clearBoard").addEventListener("click", () => {
  pause();
  steps = []; index = -1;
  controls();
  board.innerHTML = '<p class="board-hint">The board is clean. Ask your next question.</p>';
});
$("soundToggle").addEventListener("click", () => {
  muted = !muted;
  $("soundToggle").textContent = muted ? "🔇" : "🔊";
  if (playing) teach(index);
});
window.speechSynthesis?.getVoices();
