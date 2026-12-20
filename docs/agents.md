# Connect a coding agent

Cuecut runs as a local stdio process. Use a client that supports launching MCP servers on the computer with your files. The agent can inspect a timeline, direct pacing, cut a scene and render a preview. Its host needs access to Node, the checkout and your chosen workspace. A cloud-only client cannot launch a process on a powered-off laptop.

## Register the server

After [installing the project](first-movie.md), run these commands from the repository root to prepare a workspace with the bundled silent dialogue.

```sh
mkdir -p out
node src/cli.js stage examples/night-shift.json out/train.cue.json
```

Choose one registration method for each client.

**Codex CLI**

```sh
codex mcp add cuecut -- "$(command -v node)" "$PWD/src/mcp.js" "$PWD/out"
```

**Claude Code**

```sh
claude mcp add --transport stdio cuecut -- "$(command -v node)" "$PWD/src/mcp.js" "$PWD/out"
```

**Other stdio clients**

For clients with an `mcpServers` configuration, merge this entry with existing servers. Replace all three paths. Use `command -v node` and `pwd` to find them, or `where.exe node` and `Get-Location` in PowerShell. Use absolute paths and escape Windows backslashes in JSON.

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

Restart the client or start a new session. If the agent supports skills, point it to [the optional Cuecut skill](../skills/cuecut/SKILL.md). The skill describes the workflow. The server provides the tools.

## Prompts to try

> Use Cuecut to list the projects and inspect train. Tell me the camera cuts, duration and whether it has audio. Render an offline preview and give me its local path.

> Plan fast pacing for train. Keep line 2 natural and leave 320 ms after line 4. Show me the timing before saving. Keep every line and preserve the source.

> Save that pacing as train-fast. From train-fast, keep the first four seconds as train-clip. Render an HTML preview of train-clip.

Use [a recorded project](first-movie.md#add-dialogue) for MP4. A silent storyboard has no spoken performance. After preparing `out/keys.cue.json`, try

> Inspect keys, check that it has audio, then use render_video to export the full movie. Return the MP4 path. Keep everything local.

## Common workflows

- Start from scratch with `create_project` for a silent two-robot storyboard. To use recordings, build a stage with the CLI first. Automatic voice generation is outside the MCP server.
- Run `list_projects` and `inspect_timeline` before editing. Workspace IDs are basenames without `.cue.json`. Use 1–60 letters, digits, underscores or hyphens, beginning with a letter or digit.
- Use `pace_project` on an original snapshot with `canPace`. Omit `newId` for a plan. Pacing line numbers start at 1.
- Use `edit_timeline` with a fresh ID and ordered ranges in playback seconds. Example input is `{"id":"train","newId":"intro","keep":[{"from":0,"to":4}]}`.
- Review with `render_preview`, then use `render_video` for a voiced export. Check the workspace for completed files before retrying a long render if the client times out.

Only place trusted snapshots in a dedicated workspace. They can contain shader code, scripts and private recordings. The server runs locally, but the client may send tool results to its model provider. Remove the entry in the client or use `codex mcp remove cuecut` or `claude mcp remove cuecut` to disconnect.
