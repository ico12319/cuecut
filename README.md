<p align="center">
  <img src="docs/assets/cuecut.gif" width="100%" alt="Cuecut — Your dialogue, animated in 3D. Two robots take turns speaking as a playhead moves across their audio waveforms.">
</p>

<p align="center">
  <strong>Make vertical 3D shorts locally.</strong><br>
  Add a script and voice clips. Cuecut times the gestures, cuts and captions.
</p>

<p align="center">
  <a href="https://github.com/ico12319/cuecut/archive/refs/heads/main.zip"><img src="docs/assets/download.svg" width="154" alt="Download Cuecut ZIP"></a>
  <a href="https://www.youtube.com/shorts/qSy70DmDVis"><img src="docs/assets/watch.svg" width="154" alt="Watch the 41-second Square Tales Short"></a>
</p>

<p align="center">
  <a href="docs/first-movie.md">First movie</a> ·
  <a href="docs/agents.md">Agents</a> ·
  <a href="docs/reference.md">Reference</a> ·
  <a href="LICENSE">MIT</a>
</p>

## Try the demo

[Download the ZIP](https://github.com/ico12319/cuecut/archive/refs/heads/main.zip), extract it and open **`Start3D.html`** in a WebGL 2 browser. Press **Play** to find out why a train stopped at Mika’s bed. No installation or sign-in required.

The demo is silent. Want to change the punchline? Open **`Start.html`**, the 2D script editor. Rewrite Pip’s last line and use **+ Voice** to attach your own recording. [Make your first voiced MP4 →](docs/first-movie.md)

## Made with Cuecut

<p align="center">
  <a href="https://www.youtube.com/shorts/qSy70DmDVis"><img src="https://i.ytimg.com/vi/qSy70DmDVis/hqdefault.jpg" width="360" alt="Kevin behind a pile of Christmas presents. Watch the Square Tales episode on YouTube."></a><br>
  <strong><a href="https://www.youtube.com/shorts/qSy70DmDVis">My AI Thinks I'm in Love With My Boss</a></strong><br>
  <sub>Square Tales · 41 seconds</sub>
</p>

Kevin asks his AI to buy gifts for everyone he loves. His boss gets 47 presents. Watch what lands on the desk each time Claude says “love.”

Square Tales used Cuecut to render the episode locally with a custom cast and set. Higgsfield supplied the voices. The starter project ships with the two robots above.

## Direct the timing

> Make the exchange faster. Keep the second line natural. Give the last joke a 320 ms pause before it lands. Keep the voices unchanged.

Try that prompt with [Codex, Claude Code or another MCP client](docs/agents.md), or use the same [pacing file](examples/pacing.json) from the terminal. Cuecut adjusts pauses, gestures and camera moves together. By default, the recordings stay untouched.

| You change | Cuecut adjusts |
| --- | --- |
| Replace one voice clip | The speaker’s mouth movement, caption length and start of the next shot |
| Give the punchline more room | The hold before the next line, without stretching the voice |
| Reorder scenes | Picture and sound together, with the original project kept intact |

## Render your first short

Use **Node.js 22+** and npm for the preview. For MP4 export, install **Chrome or Chromium** and **FFmpeg** with libx264 and AAC. A hardware GPU helps. Rendering works locally without an account or paid service.

```sh
git clone https://github.com/ico12319/cuecut.git
cd cuecut
npm ci --ignore-scripts
mkdir -p out
node src/cli.js stage examples/night-shift.json out/train.cue.json
node src/stage/cli.js preview out/train.cue.json out/train.html
```

Open `out/train.html` to see the original. Now make a second cut and compare the two.

```sh
node src/stage/cli.js pace out/train.cue.json examples/pacing.json out/train-fast.cue.json
node src/stage/cli.js preview out/train-fast.cue.json out/train-fast.html
node src/stage/cli.js export out/train-fast.cue.json out/train-fast.mp4
```

The example exports a **silent 1080 × 1920 MP4 at 30 fps**. For sound, [add a recording per line](docs/first-movie.md#add-dialogue) before building the stage. You can also use [optional ElevenLabs synthesis](docs/reference.md#optional-elevenlabs), which sends text to the provider and can cost credits.

## Build your own scene

The included WebGL stage supports one or two robots, up to 80 lines and three minutes. Mouth opening follows audio energy. New models and sets require scene code.

| I want to… | Start here |
| --- | --- |
| Animate a solo presenter or a conversation | [Solo script](examples/solo.json) · [Dialogue script](examples/night-shift.json) · [JSON format](docs/reference.md#project-format) |
| Direct a short using an agent | [Setup and prompts](docs/agents.md) · [Seven MCP tools](docs/reference.md#connect-an-agent) · [Agent skill](skills/cuecut/SKILL.md) |
| Change the look of the stage | [Robot shader](src/stage/duet.glsl) · [Camera and caption code](src/stage/duet.js) |
| Fix a render or contribute | [Troubleshooting](docs/first-movie.md#troubleshooting) · [Development](docs/reference.md#development) · [Backlog](BACKLOG.md) |

**Sharing a movie?** Send the finished MP4. HTML previews and project snapshots can contain original recordings and material you cut.

## License

Cuecut code and documentation are available under the [MIT License](LICENSE). The HTML demo embeds Inter, JetBrains Mono and Comic Neue with their SIL Open Font License notices. Dependencies and external services retain their own terms.
