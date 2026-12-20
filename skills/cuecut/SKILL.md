---
name: cuecut
description: Create or revise a local 3D animated dialogue or single-speaker explainer in Cuecut, prepare an offline HTML preview, plan ElevenLabs requests, or export a local vertical MP4. Use for Cuecut projects and requests for local cartoon shorts with timed speech and captions.
---

# Cuecut

Default to the 3D renderer. Start.html is a 2D script editor. Start3D.html is a 3D example. Keep the creator's supplied stage when one exists.

If Cuecut MCP is available, use list_projects and inspect_timeline before changing a project. Use edit_timeline with a new ID and ordered keep ranges in current playback seconds. Use render_preview for a review file, then render_video for requested MP4 delivery. A new create_project call makes a silent robot storyboard only. It cannot infer a private set. For new voice or bespoke stage work use the creator's local adapter or CLI, then select the resulting snapshot by ID.

## Pace direction

Translate pacing requests into `pacing` on create_project or use pace_project on an existing ID with canPace. Apply before edit_timeline. Use one-based line numbers. Example arguments for pace_project are `{"id":"train","newId":"train-brisk","pacing":{"preset":"fast","lines":[{"line":2,"preset":"natural"},{"line":4,"pauseMs":320}]}}`. Omit newId to plan. For CLI use `node src/stage/cli.js pace INPUT.cue.json fast NEW.cue.json` or replace fast with a pacing JSON file.

Choose fast for short exchanges, slow for a reflective delivery, natural for the source rhythm. Protect setup holds, key reveals and punchlines with natural line overrides. Default to unchanged recordings. When the creator wants the speech itself adjusted, set voice to adaptive. Check the report for crowded captions and the achieved duration. Always start from the untrimmed source for a new adaptive pass. Preserve the script unless the creator wants a rewrite.

## Local workflow

Find the Cuecut package root containing `src/cli.js` and `examples/`. In the bundled layout it is two directories above this skill. For a separately installed copy, use the creator's Cuecut checkout. Read its README for the project schema and commands. If no checkout is available, draft a portable JSON project using the format below and explain what remains.

```json
{
  "title":"The extra chair",
  "background":"#183248",
  "cast":[{"name":"Sky","shape":"round","color":"#85ebce"}],
  "lines":[{"actor":0,"text":"I live alone. Who keeps pulling out that chair?","seconds":2.8,"action":"surprise"}]
}
```

- Copy the closest example to a new project directory. Keep the creator's characters, scripts, recordings and keys separate from the starter kit. Use a single original premise, show the problem immediately and end on a consequence. Match the user's requested length.
- Use one or two actors. Index them from zero. Give each line a clear gesture from `nod`, `jump`, `shake`, `surprise` or `still`. Use `pause` in seconds for a deliberate reaction. Keep each caption under 101 characters. If a gesture needs to land on a specific word, start a new line on it.
- Run `node src/cli.js plan PROJECT.json` then `node src/cli.js stage PROJECT.json NEW.cue.json` and `node src/stage/cli.js preview NEW.cue.json NEW.html`. Identify silent drafts. When there is audio, the recording sets the duration and the active speaker owns the mouth movement. Use one mono recording beside the JSON per turn via `audio`. Replace or detach the old recording when changing a line.
- For optional ElevenLabs generation use the creator's authorized voice IDs. Run `node src/cli.js voices PROJECT.json` first. It only counts uncached requests. Only use `--generate-up-to N` with approved generation and a matching character budget. Keep secrets in the environment or Keychain. Stop on provider failure and check usage before retrying.
- For requested exports, ensure every line has a recording. Run `node src/stage/cli.js export NEW.cue.json NEW.mp4`. Report the actual output paths and any unverified playback. HTML previews include voice data. Keep publishing and distribution separate from rendering.
