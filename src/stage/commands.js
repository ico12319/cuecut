import {z} from "zod";
import {editList,rate,spliceAudio} from "./cut.js";
import {supportsPacing} from "./pacing.js";
import {unpack} from "./project.js";

export const projectId=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/)
  .describe("Project ID in this workspace, without a file extension.");
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const storySchema=z.strictObject({
  title:z.string().min(1).max(50),background:color,
  cast:z.array(z.strictObject({name:z.string().min(1).max(20),shape:z.enum(["round","square"]),color})).min(1).max(2),
  lines:z.array(z.strictObject({actor:z.number().int().min(0).max(1),text:z.string().min(1).max(100),
    seconds:z.number().min(.3).max(20),pause:z.number().min(0).max(3).optional(),
    action:z.enum(["nod","jump","shake","surprise","still"])})).min(1).max(80)
});

export function summary(p) {
  return {title:p.title,seconds:p.seconds,frames:p.frames,fps:30,audio:p.mix.some(v=>v!==0),
    canPace:supportsPacing(p.scene,p.pacing),pacing:p.pacing,
    cuts:p.scene.cuts.map(({start,stop})=>({from:start/rate,to:stop/rate})),
    shots:p.scene.scenes.map(([start,end,kind,view])=>({start,end,kind,view}))};
}

// Split at prior edit boundaries to preserve the original shader and gesture clock.
export function recut(snapshot,ranges) {
  const p=unpack(snapshot);
  const selection=editList(ranges,p.seconds);
  const parts=[];
  for(const s of selection) {
    for(const c of p.scene.cuts) {
      const first=Math.max(s.source,c.start);
      const last=Math.min(s.source+s.stop-s.start,c.stop);
      if(last>first)parts.push([(c.source+first-c.start)/rate,(c.source+last-c.start)/rate]);
    }
  }
  const next={...snapshot,ranges:parts,pcm:Buffer.from(spliceAudio(p.mix,selection).buffer).toString("base64")};
  delete next.pacing;
  unpack(next);
  return next;
}
