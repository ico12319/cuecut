import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
function fonts() {
  return [["Inter", 800], ["JetBrains Mono", 400], ["Comic Neue", 700]].map(([family, weight]) => {
    const name = family.toLowerCase().replaceAll(" ", "-");
    const dir = "@fontsource/" + name + "/";
    const data = readFileSync(require.resolve(dir + "files/" + name + "-latin-" + weight + "-normal.woff2"));
    const license = readFileSync(require.resolve(dir + "LICENSE"), "utf8");
    return `/* ${license} */
    @font-face { font-family: "${family}"; font-weight: ${weight}; src: url(data:font/woff2;base64,${data.toString("base64")}) }`;
  }).join("\n");
}

export function resources() {
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL("viewer.js", import.meta.url))],
    bundle: true, write: false, platform: "browser"
  });
  return { js: bundle.outputFiles[0].text, css: fonts() };
}

export function preview({js, css}, scene, pieces, width, dialogue) {
  const data = JSON.stringify(scene).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; media-src data:">
<title>Cuecut • 3D review</title>
<style>
${css}
*{box-sizing:border-box}body{margin:0;background:#10131c;color:#f6f7fb;font:15px system-ui}
main{width:min(920px,94%);margin:5vh auto;display:grid;grid-template-columns:1fr 1fr;gap:6%;align-items:center}
canvas{display:block;width:100%;max-height:88vh;object-fit:contain;background:#080b13;border-radius:16px}
h1{font:800 30px Inter;margin:8px 0 25px}p{color:#b5bbcc;line-height:1.55}
strong{font:14px 'JetBrains Mono';color:#ffab82}button{background:#242936;color:#fafafa;border:1px solid #363d50;border-radius:8px;padding:10px 12px;cursor:pointer}
button:hover,button:focus-visible{color:#ffad82;border-color:currentColor}input{width:100%;accent-color:#ff9969;margin:20px 0}
#cuts{display:flex;flex-wrap:wrap;gap:6px;max-height:24vh;overflow:auto}#gpu,#result{font-size:13px;overflow-wrap:anywhere}
@media(max-width:650px){main{display:block;margin:12px auto}canvas{height:52vh}section{margin:18px}}
</style>
<main><canvas id="frame" width="${width}" height="${width * 16 / 9}"></canvas>
<section><strong>CUECUT / 3D</strong><h1>Shot review</h1>
${dialogue ? '<audio id="dialogue" preload="auto" src="data:audio/wav;base64,' + dialogue + '"></audio>' : ''}
<p id="position">Preparing graphics…</p>
<button id="back">← Previous</button> <button id="play">Play</button> <button id="next">Next →</button>
<input aria-label="Frame" id="seek" type="range" min="${pieces[0].first}" max="${pieces.at(-1).last-1}">
<p>Jump to a shot</p><div id="cuts"></div><p id="gpu"></p>
<button id="measure">Compare two draws</button><p id="result" role="status"></p></section></main>
<script type="application/json" id="model">${data}</script>
<script>${js}</script></html>`;
}
