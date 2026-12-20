import {engine} from "./engine.js";
import {draw} from "./art.js";
import {editor} from "./editor.js";

export function page(p, clips) {
  const inputs = JSON.stringify([p,clips.map(x=>x?Buffer.from(x.buffer,x.byteOffset,x.byteLength).toString("base64"):null)]).replaceAll("<","\\u003c");
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'">
<title>Cuecut · Animation studio</title>
<style>
*{box-sizing:border-box}body{background:#12141b;color:#f8f6f1;margin:0;font:15px/1.45 system-ui,sans-serif}
header,main{max-width:1080px;margin:auto;padding:20px 4%}header,.strip,.actor,nav,.bar{display:flex;align-items:center;gap:8px}nav{flex-wrap:wrap;justify-content:flex-end}header{justify-content:space-between;border-bottom:1px solid #363b48}
strong{font-size:23px;letter-spacing:-1px}strong span{color:#83f4cf}main{display:grid;grid-template-columns:37% 1fr;gap:6%}
aside{position:sticky;top:15px;align-self:start}canvas{width:100%;max-height:70vh;display:block;object-fit:contain;background:#0b0c13;border-radius:20px}
button,input,select,label{border-radius:8px;background:#272b37;border:1px solid #404554;color:#f9f8ff;font:inherit;padding:8px;min-width:0}
button,label,select,input[type=color]{cursor:pointer}button:hover,label:hover,select:hover{border-color:#83f4cf}
input[type=text]{width:100%}input[type=range]{width:100%;accent-color:#83f4cf;margin:14px 0}
input[type=color]{height:38px;min-width:42px;padding:4px}input[type=number]{width:65px}input:disabled{opacity:.7}
.bar{justify-content:space-between}#clock,.strip button:first-child{font:13px monospace;color:#8ce5cf}#title{font-weight:bold;font-size:20px}
#save,#play{background:#83f4cf;color:#11211e;border:0;font-weight:650;padding:9px 16px}
h2{font-size:12px;letter-spacing:1.75px;text-transform:uppercase;color:#b1bbd1;margin:22px 0 9px}
section{padding:10px 12px;border:1px solid #363c49;background:#191d27;border-radius:12px;margin:9px 0}
section.active{border-color:#79d3b8}section>input{margin-top:8px}#cast{display:grid;gap:6px}
.strip{flex-wrap:wrap;font-size:13px}.strip select{max-width:130px;flex:1}.strip button:first-child{border:0;background:none}
p{color:#b4bbcb;font-size:13px}#message{color:#b9dacf}#add{width:100%}
@media(max-width:850px){main{grid-template-columns:1fr;gap:15px}aside{position:static}canvas{height:45vh}header,main{padding:12px}nav{font-size:13px}}
</style>
<header><strong><span>◩</span> Cuecut</strong><nav><label>Open JSON<input id="open" type="file" accept=".json" hidden></label><button id="save">Save JSON</button><button id="portable">Save HTML</button></nav></header>
<main><aside><canvas width="540" height="960" id="stage"></canvas>
<input id="seek" type="range" min="0" value="0" aria-label="Frame"><div class="bar"><button id="play">▶ Play</button><output id="clock"></output></div>
<p role="status" id="message"></p></aside>
<article><div class="bar"><input id="title" type="text" maxlength="50" aria-label="Story title"><input id="bg" type="color" aria-label="Sky color"></div>
<h2>Cast</h2><div id="cast"></div><h2>Dialogue &amp; gestures</h2>
<p>Select a timestamp to jump. Draft durations are in seconds. Editing a speaker or line detaches its recording.</p>
<div id="rows"></div><button id="add">＋ Add line</button>
<p>Local project · Save HTML embeds audio. Save JSON keeps filenames only. For MP4 export, place recordings next to the saved JSON and use the Cuecut CLI. Reloading discards unsaved edits.</p></article></main>
<script type="application/json" id="data">${inputs}</script><script>const [p,clips]=JSON.parse(document.getElementById("data").textContent);(${editor})(p,clips,(${engine})(),${draw});</script></html>`;
}
