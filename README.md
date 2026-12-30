
# MathMate
Emma, an animated maths tutor: type a question and she solves it on the blackboard, step by step, with a female voice.

## Run (Windows)
1. Put `GEMINI_API_KEY=your_key` in `.env`.
2. Double-click `run.bat` (or: `pip install -r requirements.txt`, then `python app.py`).
3. Open http://127.0.0.1:5000 in Chrome or Edge.

## Files
- `app.py`: Gemini solution (`/api/solve`) and voice (`/api/speak`)
- `static/js/script.js`: lesson playback and chalk writing
- `static/js/avatar.js`: Emma's movement, blinking and lip movement

Optional `.env` settings: `GEMINI_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_VOICE`.
If Gemini's voice is unavailable, the browser's voice is used.
# virtual-maths-tutor-an-agent
Virtual maths tutor — an agent project

