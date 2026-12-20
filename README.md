# Cuecut · Local 3D animation

Cuecut turns a dialogue script and optional voice clips into an animated vertical short. It draws stylized robots in WebGL, uses each recording to time the speaker’s mouth and captions, and exports a 1080 × 1920 MP4. Use it from the command line or through a local Model Context Protocol (MCP) server.

## Made with Cuecut

[![Watch the Square Tales Short on YouTube. Kevin sits behind a pile of Christmas presents.](https://i.ytimg.com/vi/qSy70DmDVis/hqdefault.jpg)](https://www.youtube.com/shorts/qSy70DmDVis)

**[Watch My AI Thinks I'm in Love With My Boss 💀🎁 on YouTube](https://www.youtube.com/shorts/qSy70DmDVis)** · Square Tales · 41 seconds

Watch the gifts land as Claude reads Kevin’s work emails. Square Tales used Cuecut to time the animation, camera cuts and captions to the dialogue and render the video locally. Higgsfield supplied the voices. The episode uses custom characters and a desk set. The included examples use Cuecut’s robot stage.

## Get started

**Try it without installing anything.** [Download the project ZIP](https://github.com/ico12319/cuecut/archive/refs/heads/main.zip), extract it, then open `Start3D.html` in a browser with WebGL 2. Press Play for the silent example. Open `Start.html` to edit the 2D storyboard and save a script. GitHub displays the source of HTML files, so open your local copy.

| Goal | Start here |
| --- | --- |
| Make a first movie with your own dialogue | [Step-by-step guide](docs/first-movie.md) |
| Use Codex, Claude Code or another MCP client | [Agent setup and prompts](docs/agents.md) |
| Work with JSON and command-line tools | [3D quick start](#make-a-3d-project) and [project format](#project-format) |
| Troubleshoot a render or protect recordings | [Troubleshooting](docs/first-movie.md#troubleshooting) |
| Extend the renderer | [Developer notes](#development) and [backlog](BACKLOG.md) |

The bundled stage handles one or two speakers. A new character model or location requires scene code. Speech drives mouth opening through audio energy. There is no phoneme recognition. Rendering runs locally. No paid service or coding agent is required. Optional ElevenLabs synthesis uses a separate account and may cost credits.

## Make a 3D project

Use Node.js 22 or later. If you already extracted the ZIP, start in that directory and skip the clone and cd commands. FFmpeg is needed for recordings. A full export uses Chrome or a Chromium executable selected via CHROME_PATH and FFmpeg with libx264. Local rendering requires working WebGL 2. A hardware GPU is recommended. Open a preview to see which graphics renderer your machine uses.

```sh
git clone https://github.com/ico12319/cuecut.git
cd cuecut
npm ci --ignore-scripts
mkdir -p out
node src/cli.js stage examples/night-shift.json out/train.cue.json
node src/stage/cli.js preview out/train.cue.json out/train.html
```

Open `out/train.html` locally. Replace the example with your own JSON to use dialogue. Every line may use a local recording or a cached voice take. Check the printed timeline for silent lines. The CLI will also export an intentionally silent animation.

```sh
node src/stage/cli.js export out/train.cue.json out/train.mp4
```

A snapshot freezes the camera settings, shader, animation curves, overlays and dialogue into a local file. It can contain private text and uncut scene information even after a trim. Previews embed that scene data and the edited audio. Share a finished MP4 when the source is private. Only use snapshots from a trusted source. They contain GLSL shader code.

The included stage uses ray-marched 3D characters with timed blinks, gestures, mouth motion, lighting and automatic camera cuts. The bundled template supports one or two robots. To design a different set, see `src/stage/duet.glsl` and `src/stage/duet.js`. The stage draws a 1080 × 1920 coordinate system. It samples 24 kHz mono audio and 30 fps video on one timeline. No external character models are included.

## Connect an agent

Use one dedicated local workspace for each server instance. For any client with stdio MCP support, configure an absolute Node executable, the absolute path to `src/mcp.js`, and the absolute workspace directory. Here is a sample configuration. Replace the three paths.

```json
{
  "mcpServers": {
    "cuecut": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/cuecut/src/mcp.js", "/absolute/path/to/cuecut/out"]
    }
  }
}
```

The Codex CLI equivalent on macOS or Linux, from the package root, is

```sh
codex mcp add cuecut -- "$(command -v node)" "$PWD/src/mcp.js" "$PWD/out"
```

The server uses standard input and output and needs no listening port. Put trusted snapshots named `id.cue.json` in the workspace. IDs contain letters, numbers, underscores and hyphens and begin with a letter or number. Choose a new ID for every edit. Restart the client if it loads tools at startup.

| Tool | Purpose |
| --- | --- |
| list_projects | List IDs available in the workspace |
| inspect_timeline | Read duration, frame count, camera cuts and audio presence |
| create_project | Make a silent 3D robot storyboard from typed dialogue and gestures |
| pace_project | Plan or save a new edit with fast, natural or slow delivery and line overrides |
| edit_timeline | Save a fresh ID from selected playback ranges in seconds, preserving their order |
| render_preview | Write an offline HTML preview to a unique file |
| render_video | Write an MP4 with sound to a unique file |

Try “Inspect train, keep seconds 0 to 4, save as train-clip and render a preview.” Each piece must span at least one frame, including any pieces split at previous edit points. The tool returns a local path. For large video jobs increase the client tool timeout or use the CLI directly. The server offers no credential, synthesis, channel or upload tools. Generate voice takes separately, then compile a new project for the workspace. The server requires some audio for MP4 and the CLI timeline identifies any silent lines. For privacy, keep private scenes in their own workspaces. Recutting preserves the source stage for future edits.

## Direct the pace

Ask your agent to “Make train brisk, keep line two natural and leave 320 ms before the last answer. Keep my voice unchanged.” The agent can pass this request to `pace_project` using the following arguments.

```json
{
  "id": "train",
  "newId": "train-brisk",
  "pacing": {
    "preset": "fast",
    "voice": "preserve",
    "lines": [
      {"line": 2, "preset": "natural"},
      {"line": 4, "pauseMs": 320},
      {"line": 5, "preset": "natural"}
    ]
  }
}
```

Omit `newId` for a plan without writing a file. The result gives line start times, body length in seconds, pauses in milliseconds, voice tempo targets, caption warnings and total duration. `create_project` also accepts the same optional `pacing` object for new silent drafts. `inspect_timeline` reports `canPace`. Use a full dialogue project with a single shot and caption group per line. Apply pacing **before** trimming. Recut and complex multi-shot imports may lack the line boundaries needed for automatic pacing.

- **fast** shortens ordinary gaps, accelerates gestures and brings camera moves to rest earlier. Questions have more space than ordinary replies. **slow** gives reactions and dense captions extra reading time. **natural** uses the authored timing. Silent drafts can also change the length of a line according to its text.
- **preserve** is the default. It leaves the entire recorded take untouched, including any silence inside the file. **adaptive** uses local FFmpeg to adjust selected voice clips while preserving pitch. It uses caption density to limit the change, with target tempo between 0.92 and 1.14. Short replies under one second, the closing line and card reveals keep their voice. The engine rebuilds speech motion from the adjusted recording and schedules the next shot using the actual sample count. Inspect by ear for time-stretch artifacts. For another adaptive pass, start from the original project.
- Line numbers start at **1**. Each override may choose a preset, an exact post-line `pauseMs` from 0 to 3000, or both. Mark a whole line `natural` for a protected delivery. Explicit story pauses and card holds stay intact unless you set an exact pause. In older single-line-per-shot projects, only trailing digital zeros can be removed and gaps over 200 ms are protected.
- The edit uses one 24 kHz clock for speech, captions, animation and cuts. Only the end is padded to the next whole 30 fps frame. No lines are dropped. Pacing is a creative direction, with no guaranteed duration.

For terminal use, pass a preset name or a JSON file containing just the pacing object. The first command only prints the plan.

```sh
node src/stage/cli.js pace out/train.cue.json fast
node src/stage/cli.js pace out/train.cue.json examples/pacing.json out/train-brisk.cue.json
node src/stage/cli.js preview out/train-brisk.cue.json out/train-brisk.html
```

## Edit the story

In Start.html, use the following controls.

1. Press **Play** to see a silent storyboard. Click the title, change the sky color, or rename an actor. Open **examples/solo.json** for a single presenter.
2. Select a timestamp to jump to a cue. Edit its dialogue, speaker, action or draft duration. A gesture starts at the beginning of a cue. Break the line at a key word to put the gesture there.
3. Choose **+ Voice** to attach your own recording. Use one mono WAV per line for consistent playback. The recording controls the duration. Speaking animation follows voice energy. It cannot infer individual mouth shapes for each sound.
4. **Save HTML** keeps the editable story and audio in one file. Anyone with that file can extract its recordings. **Save JSON** keeps the project and recording filenames only. For command-line work, put that JSON and the original recordings together. Use unique filenames. Reopening JSON in the browser requires reattaching recordings. The command-line preview can load them automatically.
5. The script editor uses a two-dimensional skyline with one or two stylized characters. For a different look, change the drawing code in `src/art.js` and build another preview. It receives a canvas, project and frame state. The browser player and MP4 renderer use the same drawing function.

## Optional 2D command line

Use Node.js 22 or later. Install the dependencies before using the CLI. For audio decoding and video export, put FFmpeg with libx264 on PATH. MP4 export also requires Chrome and the pinned Playwright package. Set CHROME_PATH for a nonstandard Chromium executable. From the package directory run the commands you need. Pick new output names each time.

```sh
node src/cli.js plan examples/night-shift.json
node src/cli.js preview examples/night-shift.json draft.html
npm ci --ignore-scripts
node src/cli.js export path/to/voiced-story.json finished.mp4
```

The exporter samples each of 30 frames per second at 1080 × 1920 and writes H.264 video with mono AAC. It requires a recording for every line. Use a writable local drive that supports hard links. Your browser preview uses the audio clock and can skip frames on a busy machine. No background queue, hosted service, automatic publishing or channel access is included.

## Project format

- **title** takes 1–50 characters. **background** and actor **color** use six-digit hex with a leading #.
- **cast** contains one or two actors with **name** up to 20 characters, **color**, **shape** (`round` or `square`) and optional **voiceId** for ElevenLabs.
- **lines** contains 1–80 entries in playback order. **actor** is the cast index starting at zero. **text** is one caption up to 100 characters. **seconds** is the silent draft duration from 0.3 to 20. **action** is one of `nod`, `shake`, `jump`, `surprise`, `still`. Optional **pause** adds 0–3 seconds after the recording or draft, default 0.12. The last pause holds the ending. Total duration is limited to 180 seconds.
- Optional **audio** is a filename next to the JSON. WAV, MP3, M4A, OGG and FLAC are accepted by the CLI with the corresponding FFmpeg decoders. Use clips up to 20 seconds. Browser decoding depends on the browser and takes the first channel. Prefer mono. Local recordings take precedence over synthesis. A line with no file or cached take is silent in preview.
- When editing JSON by hand, update the audio filename or remove it if the script changes. Never put API keys in projects. Review the project before opening or sharing it. Only use voices and recordings you have permission to use.

## Optional ElevenLabs

Add the authorized ElevenLabs voice ID to the relevant actor's `voiceId`. The ID identifies the voice. The API key belongs in ELEVENLABS_API_KEY or a macOS Keychain generic password named `elevenlabs-api-key`. A plan, preview or export never needs this key. The following command reports uncached requests and text characters offline.

```sh
node src/cli.js voices path/to/story.json
```

Only when ready to spend credits, supply a character limit. This example authorizes up to 300 uncached text characters in this invocation. Billing depends on the provider plan. The limit counts Unicode code points and does not guarantee a monetary ceiling.

```sh
node src/cli.js voices path/to/story.json --generate-up-to 300
```

Only this generation command sends dialogue and voice IDs to the [ElevenLabs speech API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert). It uses eleven_multilingual_v2 and saves MP3s under `.cuecut/` beside the JSON. An identical voice, text and model reuse the take within this folder. Keep the cache local. Sharing the JSON alone omits these recordings. The process stops on errors. If interrupted, check provider usage and confirm the worker is stopped before clearing a leftover `.cuecut/generating.lock`. A charged response lost before saving may cost credits again.

## Use with an agent

Point Codex or Claude at **skills/cuecut/SKILL.md** in this folder. For example, “Use the bundled Cuecut skill to create a two-character, 15-second comedy about a lost umbrella. Make an offline preview only.” For discovery, link the skill directory into your agent's own skills directory and keep the checkout available. No agent installation is required to use the editor.

## Development

Edit the sources and generate a fresh HTML file with the preview command. HTML files are snapshots. Run `npm run unit` for the isolated unit tests. The library uses ES modules. `src/engine.js` validates scripts and builds audio cues. `src/stage/duet.js` and `src/stage/duet.glsl` define the example stage. `src/stage/pacing.js` schedules speech and animation. `src/mcp.js` exposes the workspace tools. Keep personal recordings and renders under `out/`.

## License

Cuecut code and documentation are available under the [MIT License](LICENSE). The HTML demo embeds Inter, JetBrains Mono and Comic Neue with their SIL Open Font License notices. Dependencies and external services retain their own terms.
