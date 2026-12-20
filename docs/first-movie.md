# Make a first movie

The example uses a robot who keeps losing their keys. First make the silent preview, then record three lines and export a voiced MP4. Everything stays on your computer.

## What to install

| Task | Requirements |
| --- | --- |
| Watch the included demo or use the 2D editor | A current browser. The 3D demo needs WebGL 2. |
| Compile scripts or run the MCP server | [Node.js](https://nodejs.org/) 22 or newer and npm. Node 24 is a good starting point. |
| Read voice files or adjust voice tempo | [FFmpeg](https://ffmpeg.org/download.html) on your PATH |
| Export MP4 | Google Chrome or Chromium with WebGL 2 and FFmpeg with libx264 and AAC encoding. A hardware GPU helps. |

On macOS, one way to install the tools is `brew install node ffmpeg` and `brew install --cask google-chrome` if you use Homebrew. On Windows or Linux, install the same tools using your platform packages or the linked installers. The commands below use a POSIX shell such as Bash or zsh. On Windows you can use Git Bash. For a nonstandard Chromium install set `CHROME_PATH` to the full executable path.

Check `node --version`, `npm --version` and `ffmpeg -version` in the same terminal. From the extracted or cloned repository run

```sh
npm ci --ignore-scripts
mkdir -p out/keys
cp examples/solo.json out/keys/story.json
node src/cli.js plan out/keys/story.json
node src/cli.js stage out/keys/story.json out/keys-draft.cue.json
node src/stage/cli.js preview out/keys-draft.cue.json out/keys-draft.html
```

Open `out/keys-draft.html` and press Play. The example uses draft durations. Check each gesture and caption. Use a fresh output name each time you change the cut.

## Add dialogue

Record the lines below as three short mono WAV files. Save them next to `out/keys/story.json`. Trim long silences at the ends. For this example replace the contents of that JSON file with

```json
{
  "title": "One tiny habit",
  "background": "#2d2040",
  "cast": [{"name": "Sol", "color": "#ffe283", "shape": "round"}],
  "lines": [
    {"actor": 0, "text": "I kept losing my keys.", "seconds": 1.6, "action": "shake", "audio": "01.wav"},
    {"actor": 0, "text": "So I put a bowl by the door.", "seconds": 2, "action": "nod", "audio": "02.wav"},
    {"actor": 0, "text": "Now I can’t find the bowl.", "seconds": 1.8, "action": "surprise", "pause": 0.4, "audio": "03.wav"}
  ]
}
```

You can use [optional synthesis](reference.md#optional-elevenlabs) instead. For that path remove the `audio` fields and supply a voice ID on the actor. A voice ID from a reseller may only work with that reseller.

```sh
node src/cli.js plan out/keys/story.json
node src/cli.js stage out/keys/story.json out/keys.cue.json
node src/stage/cli.js preview out/keys.cue.json out/keys.html
```

Check that all three rows say `recorded`. Each recording now determines the line length. Open the voiced HTML and review the performance. For a faster cut, compare the edited timing with the original before exporting.

```sh
node src/stage/cli.js pace out/keys.cue.json fast out/keys-fast.cue.json
node src/stage/cli.js preview out/keys-fast.cue.json out/keys-fast.html
node src/stage/cli.js export out/keys-fast.cue.json out/keys-fast.mp4
```

For the original timing, export `out/keys.cue.json` instead. To add a second speaker, start from [night-shift.json](../examples/night-shift.json). The first actor is 0 and the second is 1. The [pacing guide](reference.md#direct-the-pace) explains how to preserve a reaction while tightening the surrounding dialogue.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Blank 3D screen | Enable hardware acceleration, restart the browser and open the extracted demo locally. Check WebGL 2 support. |
| Chrome executable missing | Install Chrome or set `CHROME_PATH`. The package uses Playwright Core and does not download Chrome. |
| Missing FFmpeg or unknown encoder | Check `ffmpeg -encoders` for libx264 and AAC. Restart the terminal or MCP client after changing PATH. |
| No sound | Use Play to start browser audio. Check the plan for silent lines. Each audio file must be in the script directory and use a plain filename. Rebuild the snapshot after edits. |
| The voice says the previous line | Replace the recording or remove the old audio filename and regenerate the changed line. Updating caption text alone leaves recorded speech unchanged. |
| Playback stutters | Check the GPU label in the preview. Preview may skip frames. Export renders every frame. |
| Output exists or hard-link error | Use a fresh filename in a writable local folder on a filesystem that supports hard links. |
| Agent cannot find a snapshot | Check the workspace and the file suffix `.cue.json`. See [agent setup](agents.md). |

Keep your scripts and recordings together locally. A JSON script references separate files. A snapshot or HTML preview can contain recoverable recordings and cut material. Send the reviewed MP4 when sharing only the finished movie.
