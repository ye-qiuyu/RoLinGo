# RoLinGo

Turn your photos into spoken English practice with five distinct characters. Recognize objects, compare ways to describe a scene, listen to examples, and record yourself speaking.

![RoLinGo](docs/assets/cover.png)

[Watch the demo](https://youtu.be/Xs2w5vt2z48)

## Features

- Photo-based word cards with Chinese translations and pronunciation.
- Five character styles, each offering three expressions from one LLM request.
- Role-specific speech playback, voice recording, and replay.
- Save, download, and share photo cards. Saved cards stay in the current browser; recordings are not retained after leaving the page.

## Requirements

- Node.js 20+ and npm.
- Python 3.10–3.12 for HEIC image conversion.
- An OpenAI-compatible API with image input, AWS Rekognition credentials, and Tencent Cloud TTS enabled for role-specific voices.

## Quick start

```bash
git clone https://github.com/ye-qiuyu/RoLinGo.git
cd RoLinGo
npm ci
npm --prefix server ci
python3 -m venv .venv
source .venv/bin/activate
pip install -r server/requirements.txt
cp .env.example .env.local
cp server/.env.example server/.env
```

Edit `server/.env` before starting:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` | LLM credentials, endpoint, and multimodal model. `OPENAI_VISION_MODEL` optionally overrides the model. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | Object recognition credentials and region. |
| `TENCENT_SECRET_ID`, `TENCENT_SECRET_KEY` | Tencent Cloud TTS credentials. |
| `PORT` | Backend port; defaults to `3000`. |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins; defaults to local Vite addresses. |

Keep service credentials in the backend environment only. The frontend's `.env.local` contains `VITE_API_BASE_URL`, which defaults to `http://localhost:3000`.

Start the backend in the activated Python environment:

```bash
cd server
npm start
```

In a second terminal, from the repository root:

```bash
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

## Usage

1. Tap **＋** to take or upload a photo.
2. Tap word cards for translations; double-tap to hear pronunciation. Switch characters to compare expressions.
3. Play a sentence, then hold **Try it!** to record and listen back.
4. Save a card locally, download it, or use your device's sharing menu.

## Development

React + TypeScript frontend; Express backend with AWS Rekognition, a combined image-and-language request, and Tencent Cloud TTS. The active LLM pipeline is `server/llmPipeline.js`, exposed through `/api/vision` in `server/index.js`.

```bash
npm run build
npm --prefix server test
```

For another host, set `VITE_API_BASE_URL` before building and add the frontend origin to backend `CORS_ORIGINS`. Configure backend secrets on the host. Microphone access requires HTTPS outside localhost.
