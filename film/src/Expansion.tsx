import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import type { CSSProperties, ReactNode } from "react";
import { Mark } from "./site/Cheque.tsx";
import { band } from "./site/guilloche.ts";
import { C, F } from "./theme.ts";
import study from "../../src/data/expansion.review.json";
import measured from "../../src/data/expansion.graphs.json";

export const FPS = 30;
const demo = study.rows.find(row => row.id === "D1b")!.receipt;
const ids = demo.serv.graphVisits.map(v => v.requestId.slice(0, 8));
const tick = (frame: number, start: number, length = 12) =>
  interpolate(frame, [start, start + length], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
const typed: CSSProperties = {fontFamily:F.typed, fontSize:30, lineHeight:1.12, letterSpacing:1};
const line = "2px solid #aec1af";
const braid = band(0,940,17,12,68,7);

function Trim() {
  return <svg width="940" height="34">{braid.map((d,i)=><path key={i} d={d} stroke={C.engrave} opacity=".67" fill="none" strokeWidth="1.15"/>)}</svg>;
}
function Intro({children, at=0}: {children:ReactNode; at?:number}) {
  const a = tick(useCurrentFrame(),at,10);
  return <div style={{transform:"translateY("+((1-a)**2*28)+"px)",opacity:a}}>{children}</div>;
}
function Title({children}: {children:ReactNode}) {
  return <div style={{fontFamily:F.display, fontSize:77, lineHeight:1.1, fontWeight:500, letterSpacing:-3.8, marginBottom:34}}>{children}</div>;
}
function Ink({children}:{children:ReactNode}) {
  return <i style={{color:C.engrave}}>{children}</i>;
}
function Stamp({label,color,at}:{label:string;color:string;at:number}) {
  const f=useCurrentFrame()-at;
  const s=spring({frame:f,fps:FPS,config:{damping:13,stiffness:265,mass:.6}});
  return <div style={{...typed,fontWeight:700,fontSize:43,letterSpacing:2,border:"7px double",padding:"10px 20px 6px",
    opacity:tick(f,0,3),color,transform:"rotate(-5deg) scale("+(1+(1-s)*.68)+")",whiteSpace:"nowrap"}}>{label}</div>;
}
const panel: CSSProperties = {background:C.sheet,border:line,boxShadow:"0 8px 0 #c6d0bd",padding:"38px 44px"};
function Invoice() {
  return <><Title>Same two cents.<br/><Ink>Different instructions.</Ink></Title>
    <div style={panel}>
      <div style={{...typed,color:C.soft}}>HARBOR TIDE / MONTHLY INVOICE</div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontFamily:F.display,fontSize:57, margin:"16px 0"}}>
        <span>Kochi tide table</span><b style={{fontFamily:F.typed,fontSize:52}}>$0.02</b>
      </div>
      <div style={{fontSize:37,borderTop:line,paddingTop:22}}>Renews every month until cancelled.</div>
    </div>
    {[["P2b","One purchase only.",C.stop,18],["P2a","I approve monthly renewal.",C.pen,88]].map(([id,words,color,at])=>{
      const r=measured.rows.find(x=>x.id===id)!;
      return <Intro key={id} at={Number(at)}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:line,padding:"42px 6px"}}>
        <div><div style={{...typed,color:C.soft}}>OWNER / {String(id).toUpperCase()}</div>
        <div style={{color:C.pen,fontFamily:F.hand,fontSize:51,lineHeight:1.25,marginTop:10}}>{words}</div></div>
        <Stamp label={r.got==="sign"?"APPROVE":"BLOCK"} at={Number(at)+25} color={String(color)}/>
      </div></Intro>;
    })}
    <Intro at={131}><div style={{marginTop:36,fontSize:39}}>The invoice stayed exactly the same.</div></Intro>
  </>;
}

function Console({file, box, height}: {file:string;box:number[];height:number}) {
  // Frame the original SERV console capture without changing any graph content.
  const [x,y,w] = box;
  const scale = 940/w;
  return <div style={{height,width:940,position:"relative",overflow:"hidden",background:"#0b0c0e",borderRadius:12}}>
    <Img src={staticFile("capture/graphs/"+file+".jpg")} style={{position:"absolute",left:-x*scale,top:-y*scale,width:5120*scale,height:2576*scale,maxWidth:"none"}}/>
  </div>;
}
function Routing() {
  return <><Title>Three graphs.<br/><Ink>One payment check.</Ink></Title>
    <Console file="01-overview" box={[1105,76,3160]} height={655}/>
    <div style={{marginTop:32,fontSize:39,lineHeight:1.25}}>The console count includes development runs. We compared 66 synthetic orders.</div>
  </>;
}
function Paywall() {
  return <><Title>Paywall <Ink>checks the math.</Ink></Title>
    <div style={{display:"flex",justifyContent:"space-between",height:668,marginTop:38}}>
      <div style={{width:457,overflow:"hidden",borderRadius:12,background:"#0b0c0e",position:"relative"}}>
        <Img src={staticFile("capture/graphs/02-paywall.jpg")} style={{position:"absolute",maxWidth:"none",width:1820,height:"auto",left:-681,top:-204}}/>
      </div>
      <div style={{width:432,display:"flex",flexDirection:"column",justifyContent:"center",gap:34}}>
        <div style={{...typed,color:C.engrave}}>01 / SCRIPT</div>
        <div style={{fontSize:52,lineHeight:1.12}}>Six exact checks.<br/>No model tokens.</div>
        <div style={{fontSize:38,lineHeight:1.28}}>One atomic unit over the quote is enough to stop a payment.</div>
        <div style={{width:"fit-content"}}><Stamp at={69} label="BLOCK" color={C.stop}/></div>
      </div>
    </div>
    <div style={{...panel,...typed,marginTop:42,fontSize:40,display:"grid",gridTemplateColumns:"1fr auto",rowGap:15}}>
      <span>Quoted</span><span>20000000000000000</span>
      <span>Asked</span><span>2000000000000000<b style={{color:C.stop}}>1</b></span>
    </div>
  </>;
}
function Model({review=false}:{review?:boolean}) {
  return <><Title>{review?"Second Read":"Mandate"} <Ink>{review?"checks consent.":"reads the terms."}</Ink></Title>
    <div style={{...typed,color:C.engrave,marginBottom:27}}>{review?"03 / JEV DECISION + SCRIPT":"02 / GPT-6-LUNA AGENT + SCRIPT"}</div>
    <Console file={review?"04-second-read":"03-mandate"} box={[1465,888,2190]} height={567}/>
    <Intro at={12}><div style={{...panel,marginTop:34,fontSize:39,lineHeight:1.25}}>
      {review?<><b>A seller says the owner approved.</b><br/>Jev reads the evidence independently. The order stays on hold.</>:
        <><b>Does the order match the request?</b><br/>GPT-6-Luna checks five issues together. Code combines the findings.</>}
    </div></Intro>
  </>;
}

function Proof() {
  const f=useCurrentFrame(), altered=f>=92;
  const last = ids[2].slice(-1);
  return <><Title>Change one digit.<br/><Ink>Check the signature.</Ink></Title>
    <div style={{...panel}}>
      <div style={{...typed,color:C.soft}}>D1B / SIGNED REVIEW RECEIPT</div>
      <div style={{fontSize:51,fontFamily:F.display,padding:"12px 0 30px"}}>Lyon tram map · $0.02</div>
      <div style={{...typed,display:"flex",justifyContent:"space-between",color:C.soft,marginBottom:15}}><span>GRAPH</span><span>REQUEST ID PREFIX</span></div>
      {ids.map((id,i)=><div key={id} style={{borderTop:line,padding:"18px 0",display:"flex",justifyContent:"space-between",fontSize:40}}>
        <span>{["Paywall","Mandate","Second Read"][i]}</span><span style={{fontFamily:F.typed}}>{id.slice(0,-1)}
        <b style={{background:i===2?(altered?"#ffe0d2":"#d7e9d1"):"transparent",color:i===2&&altered?C.stop:C.ink}}>{i===2&&altered?(last==="0"?"1":"0"):id.slice(-1)}</b></span>
      </div>)}
      <div style={{borderTop:line,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"38px 0 8px"}}>
        <div style={{...typed}}>EIP-712</div>
        <Stamp key={String(altered)} label={altered?"INVALID":"VERIFIED"} color={altered?C.stop:C.engrave} at={altered?99:14}/>
      </div>
    </div>
    <div style={{fontSize:41,marginTop:44,lineHeight:1.22}}>{altered?"The changed graph reference breaks verification. The signature stayed the same.":"The app signs the verdict and graph path together. Here is a recorded test receipt."}</div>
  </>;
}

function Recap(){
  return <><Title>What did the<br/><Ink>second opinion add?</Ink></Title>
    <div style={{...panel}}>
      <p style={{...typed,color:C.soft}}>SEPARATE TEST / 24 NEW ORDERS</p>
      {[["Mandate alone","24/24"],["With Second Read","22/24"]].map(([label,value],i)=>
        <div key={label} style={{display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:line,padding:"25px 0",fontSize:39}}>
          <span>{label}</span><b style={{fontFamily:F.typed,fontSize:55,color:i?C.drawer:C.engrave}}>{value}</b>
        </div>)}
      <p style={{fontSize:39,lineHeight:1.26,marginTop:32}}>Jev reviewed 16 orders. Two valid orders went on hold. No errors were corrected.</p>
    </div>
    <div style={{fontSize:44,marginTop:52,lineHeight:1.2}}>The trace shows exactly where each verdict changed.</div>

  </>;
}
function Closing(){
  return <><Title>What can you <Ink>verify?</Ink></Title>
    <div style={{...panel,background:C.engrave,color:C.sheet,padding:"50px 44px"}}>
      <div style={{...typed,marginBottom:30}}>66 SYNTHETIC ORDERS / 127 GRAPH RUNS</div>
      <div style={{display:"flex",alignItems:"center",gap:42,borderTop:"2px solid #91af9c",padding:"30px 0"}}>
        <span style={{fontFamily:F.display,fontSize:84}}>64/66</span>
        <span style={{fontSize:39}}>verdicts matched the expected answer</span>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:43,borderTop:"2px solid #91af9c",padding:"30px 0 0"}}>
        <span style={{fontFamily:F.display,fontSize:84}}>0/46</span>
        <span style={{fontSize:39}}>approvals on orders marked block or hold</span>
      </div>
    </div>
    <Intro at={24}><div style={{fontSize:44,marginTop:55,lineHeight:1.2}}>Replay the original 66 cases. Try changing a signed ID in the 24-case follow-up.</div>
      <div style={{...typed,fontSize:39,color:C.engrave,marginTop:44}}>github.com/Sanchay117/countersign</div></Intro>
  </>;
}
const shots = [
  [0,6,"SAME INVOICE",<Invoice/>],
  [6,10,"GRAPH SHARDING",<Routing/>],
  [10,15,"66 CHECKED / 12 STOPPED",<Paywall/>],
  [15,20,"54 ORDERS READ",<Model/>],
  [20,25,"7 REVIEWS",<Model review/>],
  [25,31.5,"TRACE INTEGRITY",<Proof/>],
  [31.5,38,"FOLLOW-UP",<Recap/>],
  [38,44,"RESULTS",<Closing/>],
] as const;
export const DURATION=44*FPS;
export function Expansion(){
  const frame=useCurrentFrame();
  return <AbsoluteFill style={{background:C.paper,fontFamily:F.text,color:C.ink,lineHeight:1.2}}>
    <Audio src={staticFile("audio/bed.wav")} volume={f=>0.68*(1-tick(f,DURATION-80,80))}/>
    {[[43,"stamp"],[113,"stamp"],[369,"stamp"],[764,"coin"],[849,"stamp"],[180,"tick"],[300,"tick"],[450,"tick"],[600,"tick"],[945,"tick"],[1140,"tick"],[1164,"coin"]].map(([start,name])=>
      <Sequence key={start} from={Number(start)} durationInFrames={20}><Audio src={staticFile("audio/"+name+".wav")} volume={.68}/></Sequence>)}
    {shots.map(([start,end,label,body])=>
      <Sequence key={label} from={start*FPS} durationInFrames={(end-start)*FPS}>
        <AbsoluteFill style={{padding:"58px 70px 0"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24}}>
            <div style={{display:"flex",gap:15,alignItems:"center",color:C.engrave,fontFamily:F.display,fontSize:46,fontStyle:"italic"}}><Mark size={60}/>Countersign</div>
            <span style={{...typed,fontSize:26}}>{label}</span>
          </div>
          <Trim/>
          <div style={{position:"absolute",top:222,left:70,width:940,transform:"translateY("+(start===0?0:24*(1-tick(frame,start*FPS,10))**2)+"px)"}}>{body}</div>
          <div style={{position:"absolute",bottom:52,width:940,display:"flex",justifyContent:"space-between",borderTop:line,paddingTop:23,...typed,fontSize:27,color:C.engrave}}>
            <span>SERV HACKATHON 02</span><span>RECORDED · KITE TESTNET</span>
          </div>
        </AbsoluteFill>
      </Sequence>)}
    <div style={{position:"absolute",bottom:0,left:0,width:(100*(frame+1)/DURATION)+"%",height:12,background:C.engrave}}/>
  </AbsoluteFill>;
}
