# NOVARIS Video

NOVARIS Video is a browser-based video and 3D creation studio. It includes prompt/storyboard tools, offline Canvas + MediaRecorder motion rendering, a Three.js real-time 3D workspace, and an optional paired-computer Blender renderer.

## Current capabilities

- Main AI video studio with configured provider integrations.
- Offline Motion Studio with procedural motion graphics and WebM export.
- Three.js 3D scene builder at `/3d-studio`, with orbit controls, procedural geometry, animation modes and browser WebM recording.
- Optional Blender EEVEE Next MP4 rendering on a paired desktop computer.
- MCP endpoint at `/mcp` for studio status, storyboard planning and controlled local render jobs.
- Optional FFmpeg in the cloud Docker image.

## 3D rendering

Open `/3d-studio` to create and animate scenes in the browser. Browser preview and WebM export run on the user's device and do not require Blender.

For MP4 rendering, pair a desktop computer in MCP Hub, install Blender 4.x and FFmpeg, and run the local bridge. The bridge accepts only allowlisted render jobs; it does not expose arbitrary shell execution. Rendered files are saved to `Prompt2Video-Local-Renders/` on the paired computer.

The prompt-to-scene builder maps prompt cues to curated procedural geometry. It is not yet a general-purpose text-to-3D model generator. Rigged character authoring, advanced skeletal tools, physical simulation and production-grade AI scene generation are planned enhancements, not current capabilities.

## Deploy to Render

This repository now includes a Render Blueprint at `render.yaml`.

1. Push or merge this repository to GitHub.
2. In Render, choose **New → Blueprint** and connect `NOVARIS-AI/prompt2video`.
3. Select the repository's `render.yaml` and create the service.
4. Configure the required secrets and storage connections in the Render service environment.
5. Wait for the deploy and verify `/api/health` and `/3d-studio`.

The Blueprint creates a Docker-based web service named `novaris-video`, uses the included Dockerfile, and checks health at `/api/health`. The startup script adapts the legacy server to Render's runtime `PORT` and fixes the local bridge download path.

### Environment variables

Required for persistent projects and uploaded assets:

- `DATABASE_URL`: PostgreSQL connection string.
- `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`: S3-compatible object storage.

Optional provider and payment secrets:

- `OPENAI_API_KEY`
- `REPLICATE_API_TOKEN`
- `HF_TOKEN`
- `PAYSTACK_SECRET_KEY`

Add secrets in Render's dashboard; never commit credentials. The app's in-memory local pairing and render queue are not durable across restarts or multiple instances. Keep one web instance for local-bridge use until queue persistence is implemented. For durable multi-instance production, move jobs and pairing state into PostgreSQL/Redis and store outputs in S3-compatible storage.

## Pair a local Blender computer

1. Open MCP Hub in the deployed app and choose **Pair a computer**.
2. Download `local-bridge.js` from the app.
3. On the desktop computer, set `PROMPT2VIDEO_URL` to the Render service URL and run `node local-bridge.js`.
4. Enter the short-lived pairing code and keep the bridge running.

Example:

```bash
PROMPT2VIDEO_URL=https://YOUR-SERVICE.onrender.com node local-bridge.js
```

Pairing codes and bridge tokens are runtime credentials. Never commit them.

## Run locally

```bash
npm ci
npm start
```

Node.js 20+ is recommended. The server listens on `PORT` when provided, otherwise port 8080.

## Limitations and honest status

- Browser WebGL rendering depends on the user's device and browser capabilities.
- Browser recording exports WebM; MP4 encoding is handled by the paired Blender/FFmpeg computer.
- The cloud Docker image includes FFmpeg, but not Blender. Heavy 3D rendering should run on a paired desktop rather than a small web instance.
- Render's filesystem is ephemeral unless a paid persistent disk is attached. Use PostgreSQL and S3-compatible object storage for persistent project data and uploaded media.
- Full text-to-mesh generation, character rigging UI, advanced physics and AI-directed 3D scene construction require further implementation.
