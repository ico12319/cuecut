import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync,writeFileSync,rmSync,linkSync} from "node:fs";
import {dirname,join} from "node:path";

export async function exportMp4(html,timeline,file){
  const {chromium}=await import("playwright-core");
  const work=mkdtempSync(join(dirname(file),".cuecut-"));
  let browser, encoder;
  try{
    const audio=join(work,"track.pcm"), tmp=join(work,"video.mp4");
    writeFileSync(audio,timeline.mix);
    browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:"chrome"});
    const tab=await browser.newPage({offline:true});
    await tab.setContent(html);
    const gpu=await tab.evaluate(()=>window.ready);
    if(gpu)console.error("Renderer:",gpu);
    const args=["-v","error","-nostdin","-f","image2pipe","-framerate","30","-vcodec","mjpeg","-i","pipe:0",
      "-f","s16le","-ar","24000","-ac","1","-i",audio,"-c:v","libx264","-crf","17","-pix_fmt","yuv420p",
      "-c:a","aac","-b:a","96k","-movflags","+faststart",tmp];
    encoder=spawn("ffmpeg",args,{stdio:["pipe","ignore","inherit"]});
    let failure;
    const done=once(encoder,"close").catch(err=>{failure=err;return [-1];});
    encoder.stdin.on("error",err=>{failure=err;});
    for(let n=0;n<timeline.frames;n++){
      if(n%60===0)console.error("Frame",n,"of",timeline.frames);
      const data=await tab.evaluate(n=>window.cuecutFrame(n),n);
      if(failure)throw failure;
      await new Promise((ok,fail)=>encoder.stdin.write(Buffer.from(data,"base64"),err=>err?fail(err):ok()));
    }
    encoder.stdin.end();
    const [exit]=await done;
    if(failure||exit!==0)throw failure??Error("FFmpeg export failed.");
    linkSync(tmp,file);
  }finally{
    if(encoder && encoder.exitCode===null)encoder.kill();
    await browser?.close();
    rmSync(work,{recursive:true,force:true});
  }
}
