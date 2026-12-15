# NOVARIS Video

NOVARIS Video is a browser-based video and 3D creation studio. It includes a Gemini-powered AI Film Director, an invisible virtual-production planning layer, offline Canvas + MediaRecorder motion rendering, a Three.js real-time 3D workspace, and an optional paired-computer Blender renderer.

## Current capabilities

- Gemini AI Film Director: converts a creative brief into a structured 3–8 scene production plan with shot descriptions, action, camera direction, lighting, environments, characters, objects and audio direction.
- Gemini-powered 3D scene planner: converts a scene prompt into validated procedural scene instructions for the Three.js studio.
- The Director and scene planner use the Gemini key already configured in Render. Supported existing environment names are `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, and `GOOGLE_AI_API_KEY`; no OpenAI key is required for these workflows.

- Main AI video studio with configured provider integrations.
- Offline Motion Studio with procedural motion graphics and WebM export.
- Three.js 3D scene builder at `/3d-studio`, with orbit controls, procedural geometry, animation modes and browser WebM recording.
- Optional Blender EEVEE Next MP4 rendering on a paired desktop computer.
- MCP endpoint at `/mcp` for studio status, storyboard planning and controlled local render jobs.
- Optional FFmpeg in the cloud Docker image.

## Phase 2 — Core 3D production engine

- Reusable `production-engine.js` module with a procedural asset registry and deterministic scene-object creation.
- Expanded procedural assets: arches, staircases, trees, rocks, modular buildings and platforms, alongside the original primitives.
- Reusable material presets (metal, glass, matte and neon), environment light rigs (cinematic, studio, neon and soft), and camera framing presets (wide, close-up, low angle, top-down and orbit).
- Three.js studio integration with per-shot selection: each AI Director shot can be loaded independently, including its scene objects, material, lighting, animation and camera direction.
- Browser-side scene manifest support for inspecting generated asset identity and transforms.

This is a reusable procedural 3D engine foundation, not general-purpose text-to-mesh generation. Complex assets are assembled from geometry generated in the browser. Advanced character skinning, motion capture, physically accurate simulation, and automated multi-shot final rendering remain later phases.

## Phase 3 — Character rigging and animation

- Reusable bone-hierarchy character builder in `production-engine.js`, with pelvis, spine, chest, neck, head, upper arms, forearms, thighs and shins.
- Character body segments are attached to the rig hierarchy, so animation is driven by named bones rather than rotating one static model.
- Multiple characters can be placed in one scene and animated together.
- Selectable motion clips: idle, walk, run, wave, talking gestures and jump.
- Character appearance controls: cinematic, robot and explorer palettes, plus a custom primary color.
- AI scene plans that request a `character` now use the reusable rig builder in the studio.

Scope note: this phase provides a procedural, segmented bone-parented character rig. It is not yet a general-purpose skinned-mesh editor, motion-capture retargeter, facial animation suite or custom 3D character sculpting system.

## Phase 4 — AI scene construction and shot direction\n\n- New Gemini endpoint converts the Director storyboard into validated per-shot direction tracks.\n- Each shot receives a duration, camera framing/movement, environment preset, per-character motion and blocking, plus per-object movement cues.\n- The 3D studio can request directions for the complete storyboard, saves them locally, and applies them during deterministic playback as the user switches shots.\n- Direction data is structured and allowlisted; Gemini never supplies executable JavaScript.\n\nScope note: this phase directs the existing procedural assets and segmented rigs. It does not add text-to-mesh generation, facial animation, motion capture, or automated final-film MP4 assembly.\n\n## Phase 5 — Automated multi-shot rendering

- Adds a secure `/api/production/render` queue that accepts a bounded 1–8 shot Director storyboard and allowlisted scene geometry; it does not accept executable code.
- Adds a **Render complete film (MP4)** action in the 3D Studio. The studio submits all shots and polls the paired-computer queue.
- The paired local bridge renders each storyboard shot as a separate H.264 MP4 with Blender EEVEE Next, applies available AI camera and object-motion cues, then concatenates the clips with FFmpeg.
- The finished MP4 is uploaded over the authenticated bridge connection and can be previewed or downloaded from the studio.
- Rendering runs on the paired desktop, not the Render web service. The paired computer must have Blender and FFmpeg installed and the bridge process running.

Scope note: this phase renders existing procedural scene instructions into separate shot clips and assembles a silent MP4. It does not yet generate spoken dialogue, music, sound effects, arbitrary text-to-mesh assets, or advanced character performance. The completed video is held in the server's in-memory job store, so a Render restart clears it; durable cloud storage and long-term job recovery remain later work.

## 3D rendering

Open `/3d-studio` to create and animate scenes in the browser. Browser preview and WebM export run on the user's device and do not require Blender.

For MP4 rendering, pair a desktop computer in MCP Hub, install Blender 4.x and FFmpeg, and run the local bridge. The bridge accepts only allowlisted render jobs; it does not expose arbitrary shell execution. Rendered files are saved to `Prompt2Video-Local-Renders/` on the paired computer.

The AI Director creates production plans; the 3D scene planner creates validated scene instructions. The current geometry builder still uses curated procedural primitives rather than a general-purpose text-to-3D mesh model. The AI plans the work; actual full-film rendering, asset generation and timeline assembly are later production stages. Custom character sculpting, weighted skin deformation, motion-capture retargeting, facial animation, advanced physics and production-grade AI scene generation remain future enhancements.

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

Optional media and payment secrets:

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
