import { t } from "./studio-locale.js";
// Editor presentation only. Blood supplies bounds, flags, values and hit testing.
const shapes = {
  40:"M1 3h5l2 2h7v9H1Z",41:"M8 1l7 4v7l-7 4-7-4V5ZM1 5l7 4 7-4M8 9v7",
  42:"M8 1L2 9h3l-4 4h14l-4-4h3ZM8 13v3",43:"M2 15V7a6 6 0 0 1 12 0v8h-3V7a3 3 0 0 0-6 0v8Z",
  44:"M1 8a7 7 0 1 0 14 0a7 7 0 1 0-14 0M1 8q7 5 14 0M8 1q-6 7 0 14",
  45:"M2 4a6 3 0 1 0 12 0a6 3 0 1 0-12 0v8a6 3 0 0 0 12 0V4"
};
const icons = new Map(Object.entries(shapes).map(([id,path])=>[+id,new Path2D(path)]));
const palette = ["#e2a03f","#4bc48a","#55645e","#e8645a","#dfd9c5"];
const axes = ["#ff7585","#63d9a8","#78adff","#b5a3f6"];
export function drawPanels(ctx,cmds,m,labels,message,pointer) {
  const box=(x,y,w,h,color,r=0)=>{
    ctx.fillStyle=color;
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  };
  const text=(s,x,y,color="#ced2dc",font="13px system-ui",width=1200)=>{
    ctx.fillStyle=color;ctx.font=font;ctx.fillText(s,x,y,width);
  };
  const mono="12px monospace", dim="#989faf", accent="#ff7885";
  ctx.textBaseline="middle";
  const {vpX:X,vpY:Y,vpW:W,vpH:H}=m;
  box(X+15,Y+14,138,26,"#14171ece",5);
  text(t("3D   /   Perspective","3D   /   Perspektywa"),X+26,Y+27,"#eef1f7","600 12px system-ui");
  text(t("Orbit  ·  drag       Zoom  ·  wheel","Obrót  ·  przeciągnij       Zoom  ·  kółko"),X+18,Y+H-18,"#c1c6d3","12px system-ui",W-32);
  let cursor="default";
  for(const {op,x,y,w,h,val,auxA:a,auxB:b} of cmds){
    const mid=y+h/2;
    const over=pointer && pointer.x>=x && pointer.x<x+w && pointer.y>=y && pointer.y<y+h;
    if(op===1) box(x,y,w,h,"#1b1d23");
    if(op===8 && !b){
      text(labels[a],x+8,mid,"#e8ebf3","600 13px system-ui");
      box(x-6,y+h+3,w+12,1,"#30333c");
      if(a===14) text(String(m.nodeCount),x+w-30,mid,dim,mono);
      if(a===15) text("#"+m.selectedId,x+w-40,mid,dim,mono);
      if(a===16){
        text("●",x+8,y+40,"#60d7ad");
        text(message,x+28,y+40,"#b9becb",mono,1210);
        text("M3D1   /   "+m.meshTris+" tris",1050,mid,dim,mono);
      }
    }
    if(op===12){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();}
    if(op===13) ctx.restore();
    if(op===16){
      box(x,y,w,h,over?"#fa6979":"#101115");
      if(over) cursor=w>h?"row-resize":"col-resize";
    }
    if(op===18){
      if(b&1 || b&8) box(x,y,w,h,b&1?"#53303e":"#2b2e37",4);
      if(b&1) box(x,y+3,3,h-6,accent,2);
      if(b&2) text(b&4?"⌄":"›",x+5,mid-2,dim);
      const left=x+val+18;
      ctx.save();ctx.translate(left,mid-8);ctx.strokeStyle=b&1?accent:a===42?axes[1]:"#a1b5db";
      ctx.lineWidth=1.35;ctx.stroke(icons.get(a) || icons.get(41));ctx.restore();
      text(labels[a] || "Node",left+24,mid,b&1?"#fff":"#c7cbd6");
      if(over) cursor="pointer";
    }
    if(op===20){
      const offset=Math.min(78,w*.44);
      text(labels[a],x,mid,axes[a-20],"600 12px system-ui");
      box(x+offset,y,w-offset,h,b&3?"#393c49":"#111319",4);
      text(val.toFixed(2),x+offset+10,mid,"#f0f2f7",mono);
      text("↔",x+w-20,mid,dim);
      if(over) cursor="ew-resize";
    }
    if(op===17){
      box(x,y+1,18,18,val?accent:"#383b46",4);
      if(val) text("✓",x+3,mid,"#191b20","bold 14px system-ui");
      text(labels[a],x+28,mid);
      if(over) cursor="pointer";
    }
    if(op===19 || (op===2 && a>=30)){
      box(x,y,w,h,over?"#343843":"#111319",3);
      box(x+8,mid-6,12,12,palette[a-30],3);
      text(labels[a],x+28,mid,"#e0e3eb",mono,w-49);
      if(op===19) text(b&1?"⌃":"⌄",x+w-19,mid-2,dim);
      if(over) cursor="pointer";
    }
  }
  ctx.canvas.style.cursor=cursor;
}
