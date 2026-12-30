import base64, io, json, os, wave
from functools import lru_cache

from dotenv import load_dotenv
from flask import Flask, Response, jsonify, render_template, request
from google import genai

load_dotenv()
app = Flask(__name__)
API_KEY = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=API_KEY, http_options={"timeout": 60000}) if API_KEY else None
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
TTS_MODEL = os.getenv("GEMINI_TTS_MODEL", "gemini-3.8-flash-lite-tts")
VOICE = os.getenv("GEMINI_VOICE", "Sulafat")  # female voice

TEXT = {"type": "string"}
STEP = {"type": "object", "properties": {"label": TEXT, "equation": TEXT, "explanation": TEXT},
        "required": ["label", "equation", "explanation"]}
SCHEMA = {"type": "object",
          "properties": {"is_math": {"type": "boolean"}, "intro": TEXT,
                         "steps": {"type": "array", "items": STEP}},
          "required": ["is_math", "intro", "steps"]}

PROMPT = """You are Emma, a warm, patient maths teacher at a blackboard.
Teach the solution to the student's question in small, correct steps and check the arithmetic.
label: a short heading. equation: ONE short line of LaTeX without dollar signs
(split long working into several steps; use \\text{{}} for words).
explanation: 1-3 spoken sentences saying what you do and why, in plain words with no LaTeX or symbols.
The first step states what is given. The last step is the final answer, using \\boxed{{}}.
intro: one spoken sentence introducing the method.
If this is not a maths question or is unclear, set is_math to false, explain in intro, and leave steps empty.
Question: {question}"""


@app.route("/")
def home():
    return render_template("index.html")


def fail(error):
    print("Gemini error:", error)
    text = str(error)
    if "429" in text:
        msg, code = "Gemini's usage limit is reached. Wait a minute and try again.", 429
    elif any(k in text for k in ("401", "403", "API key")):
        msg, code = "Gemini rejected the API key. Check GEMINI_API_KEY in .env.", 401
    else:
        msg, code = "Gemini could not answer. Check the terminal for details.", 502
    return jsonify(error=msg), code


@app.post("/api/solve")
def solve():
    question = str((request.get_json(silent=True) or {}).get("question", "")).strip()
    if not question or len(question) > 1000:
        return jsonify(error="Type a maths question (under 1000 characters)."), 400
    if not client:
        return jsonify(error="GEMINI_API_KEY is missing from .env."), 500
    try:
        print("Asking Gemini...", flush=True)
        reply = client.interactions.create(
            model=MODEL, input=PROMPT.format(question=question),
            generation_config={"thinking_level": "minimal"},
            response_format={"type": "text", "mime_type": "application/json", "schema": SCHEMA})
        print("Gemini answered.", flush=True)
        return jsonify(json.loads(reply.output_text))
    except Exception as error:
        return fail(error)


@lru_cache(maxsize=64)
def synthesize(text):
    reply = client.interactions.create(
        model=TTS_MODEL, input=text, response_format={"type": "audio"},
        generation_config={"speech_config": [{"voice": VOICE}]})
    audio = base64.b64decode(reply.output_audio.data)
    if audio[:4] == b"RIFF":
        return audio
    buffer = io.BytesIO()  # raw 24 kHz PCM: add a WAV header
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(24000)
        out.writeframes(audio)
    return buffer.getvalue()


@app.post("/api/speak")
def speak():
    text = str((request.get_json(silent=True) or {}).get("text", "")).strip()[:1500]
    if not text or not client:
        return jsonify(error="Nothing to speak."), 400
    try:
        return Response(synthesize(text), mimetype="audio/wav")
    except Exception as error:
        return fail(error)


if __name__ == "__main__":
    app.run(debug=os.getenv("FLASK_DEBUG") == "1")
