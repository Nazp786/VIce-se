# VOXERA Hackathon Setup Addendum

## Current implementation status

The existing React + Vite interface remains the frontend. Browser speech recognition and speech synthesis are used where supported. This update adds a separate Express translation API so provider credentials are not placed in frontend JavaScript.

Automatic sign-language recognition is not included. The visual communication screen currently provides camera preview and quick messages only.

## Environment setup

Copy `.env.example` to `.env` for local use. The containers start even when translation credentials are absent. In that case, the API returns `TRANSLATION_KEY_NOT_SET` / configuration guidance instead of crashing.

Set:
- `LIBRETRANSLATE_URL` to the base URL of a translation service you are authorized to use.
- `LIBRETRANSLATE_API_KEY` only if that service requires one.
- `VOXERA_PORT` and `VOXERA_API_PORT` if host ports need changing.

Never commit `.env`. Keep only placeholders in `.env.example`.

## Start with Docker Compose

```bash
docker compose up --build
```

Frontend: `http://localhost:3000`
Backend health: `http://localhost:3001/api/health`

The frontend on GitHub Pages is static hosting and cannot use a visitor's localhost backend. For live translation on the published website, deploy the backend to a public HTTPS host and configure the frontend's API base URL to that host. Keep translation-provider keys on the backend only.

## API endpoints

- `GET /api/health`
- `POST /api/translate` with JSON:
  `{ "text": "Hello", "source": "en-US", "target": "hi-IN" }`

The API calls the configured LibreTranslate-compatible `/translate` endpoint. When no translation host is configured, it reports a clear configuration message.

## Privacy and safety

Do not send sensitive personal information through public translation demo services. Obtain user consent before audio/video processing. Do not rely on this prototype for emergencies, medical decisions, legal matters, or other critical conversations.

## Hackathon demo note

Demonstrate voice input using a supported browser/device microphone. Browser speech recognition availability varies, so test the judging device in advance. Typed input is a fallback and does not replace the voice-first demo requirement.

This project does not claim automatic sign-language understanding or production readiness.
