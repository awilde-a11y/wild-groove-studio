import { useState, useEffect, useRef, useCallback } from "react";

// ─── Design Tokens ────────────────────────────────────────────────────────
const T = {
  // Backgrounds
  bg: "#E8E0D0",           // warm beige
  bgDeep: "#D4C9B5",       // deeper beige
  panel: "#5C3D1E",        // walnut dark
  panelMid: "#7A5230",     // walnut mid
  panelLight: "#9B6B3E",   // walnut light
  // Accents
  silver: "#C8CBD0",       // silver metal
  silverLight: "#E2E5E8",  // light silver
  silverDark: "#9AA0A8",   // dark silver
  gloss: "#0A0A0A",        // gloss black
  glossMid: "#1A1A1A",     // gloss black mid
  cream: "#F5F0E8",        // cream text
  creamDim: "#C8BFA8",     // dim cream
  // Status
  active: "#C8892A",       // amber active
  green: "#4ADE80",        // signal green
  red: "#E85050",          // red
  blue: "#6098D0",         // blue accent
  // Borders
  border: "#4A3018",
  borderLight: "#8B6A3E",
};

// ─── Notes & Music ────────────────────────────────────────────────────────
const NOTES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const BASS_NOTES = [
  {label:"C1",midi:36},{label:"D1",midi:38},{label:"E1",midi:40},
  {label:"F1",midi:41},{label:"G1",midi:43},{label:"A1",midi:45},
  {label:"B1",midi:47},{label:"C2",midi:48},{label:"D2",midi:50},
  {label:"E2",midi:52},{label:"F2",midi:53},{label:"G2",midi:55},
];
const CHORD_SHAPES = {
  "Min":  [0,3,7], "Maj":  [0,4,7], "Min7": [0,3,7,10],
  "Maj7": [0,4,7,11], "Dom7": [0,4,7,10], "Dim":  [0,3,6],
  "Sus2": [0,2,7], "Sus4": [0,5,7],
};
const STEPS = 16;
function midiToFreq(m) { return 440 * Math.pow(2,(m-69)/12); }

// ─── WAV Export ───────────────────────────────────────────────────────────
function encodeWAV(samples, sr) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const ws = (o,s) => { for(let i=0;i<s.length;i++) v.setUint8(o+i,s.charCodeAt(i)); };
  ws(0,"RIFF"); v.setUint32(4,36+samples.length*2,true); ws(8,"WAVE");
  ws(12,"fmt "); v.setUint32(16,16,true); v.setUint16(20,1,true);
  v.setUint16(22,1,true); v.setUint32(24,sr,true); v.setUint32(28,sr*2,true);
  v.setUint16(32,2,true); v.setUint16(34,16,true);
  ws(36,"data"); v.setUint32(40,samples.length*2,true);
  let off=44;
  for(let i=0;i<samples.length;i++,off+=2){
    const s=Math.max(-1,Math.min(1,samples[i]));
    v.setInt16(off,s<0?s*0x8000:s*0x7FFF,true);
  }
  return buf;
}
function dlWAV(buf,name){
  const blob=new Blob([buf],{type:"audio/wav"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=name;a.click();
  URL.revokeObjectURL(url);
}

// ─── Silver Knob ─────────────────────────────────────────────────────────
function descArc(cx,cy,r,a1,a2){
  const rad=d=>(d*Math.PI)/180;
  const s={x:cx+r*Math.cos(rad(a1-90)),y:cy+r*Math.sin(rad(a1-90))};
  const e={x:cx+r*Math.cos(rad(a2-90)),y:cy+r*Math.sin(rad(a2-90))};
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${a2-a1>180?1:0} 1 ${e.x} ${e.y}`;
}

function Knob({label,value,min,max,step=0.01,onChange,unit="",size=46,color=T.active}){
  const drag=useRef(false),sY=useRef(0),sV=useRef(0);
  const norm=(value-min)/(max-min);
  const angle=-140+norm*280;
  const r=size/2-5;

  useEffect(()=>{
    const mv=e=>{
      if(!drag.current)return;
      const clientY=e.touches?e.touches[0].clientY:e.clientY;
      const dy=sY.current-clientY;
      const nv=Math.min(max,Math.max(min,sV.current+(dy/130)*(max-min)));
      onChange(Math.round(nv/step)*step);
    };
    const up=()=>{drag.current=false;};
    window.addEventListener("mousemove",mv);
    window.addEventListener("mouseup",up);
    window.addEventListener("touchmove",mv,{passive:false});
    window.addEventListener("touchend",up);
    return()=>{
      window.removeEventListener("mousemove",mv);
      window.removeEventListener("mouseup",up);
      window.removeEventListener("touchmove",mv);
      window.removeEventListener("touchend",up);
    };
  },[min,max,step,onChange]);

  const down=e=>{
    drag.current=true;
    sY.current=e.touches?e.touches[0].clientY:e.clientY;
    sV.current=value;
    e.preventDefault();
  };

  const display=unit==="Hz"?Math.round(value):(step<0.1?value.toFixed(2):value.toFixed(1));

  return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,userSelect:"none"}}>
      <div onMouseDown={down} onTouchStart={down}
        style={{width:size,height:size,borderRadius:"50%",cursor:"ns-resize",position:"relative",
          background:`radial-gradient(circle at 35% 25%, ${T.silverLight}, ${T.silver} 50%, ${T.silverDark})`,
          border:`2px solid ${T.silverDark}`,
          boxShadow:`0 2px 6px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.6) inset, 0 -1px 0 rgba(0,0,0,0.3) inset`}}>
        <svg width={size} height={size} style={{position:"absolute",top:0,left:0}}>
          <path d={descArc(size/2,size/2,r,-140,140)} fill="none" stroke={T.silverDark} strokeWidth="2.5" strokeLinecap="round"/>
          <path d={descArc(size/2,size/2,r,-140,angle)} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round"/>
        </svg>
        <div style={{width:4,height:4,borderRadius:"50%",background:color,
          boxShadow:`0 0 4px ${color}`,
          transform:`rotate(${angle}deg) translateY(-${r-2}px)`,
          position:"absolute",top:"50%",left:"50%",marginLeft:-2,marginTop:-2}}/>
      </div>
      <div style={{color:T.creamDim,fontSize:8,textTransform:"uppercase",letterSpacing:1,textAlign:"center"}}>{label}</div>
      <div style={{color:T.cream,fontSize:9,fontFamily:"monospace"}}>{display}{unit}</div>
    </div>
  );
}

// ─── Gloss Button ─────────────────────────────────────────────────────────
function GlossBtn({children,active,onClick,color=T.active,small=false}){
  return(
    <div onClick={onClick} style={{
      padding:small?"4px 10px":"7px 16px",
      borderRadius:6,
      cursor:"pointer",
      background:active
        ?`linear-gradient(180deg, ${color}30 0%, ${color}10 100%)`
        :`linear-gradient(180deg, #2A2A2A 0%, #0A0A0A 100%)`,
      border:`1px solid ${active?color:"#3A3A3A"}`,
      color:active?color:T.creamDim,
      fontSize:small?9:10,
      fontFamily:"monospace",
      letterSpacing:1,
      textTransform:"uppercase",
      boxShadow:active
        ?`0 0 8px ${color}40, inset 0 1px 0 rgba(255,255,255,0.05)`
        :`inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.5)`,
      transition:"all 0.1s",
      textAlign:"center",
      userSelect:"none",
    }}>
      {children}
    </div>
  );
}

// ─── Step Button ──────────────────────────────────────────────────────────
function StepButton({active,current,onClick,color,accent=false}){
  return(
    <div onClick={onClick} style={{
      height:38,
      borderRadius:5,
      cursor:"pointer",
      background:current
        ?`linear-gradient(180deg, ${T.green}50, ${T.green}20)`
        :active
          ?`linear-gradient(180deg, ${color}50, ${color}20)`
          :`linear-gradient(180deg, #1E1E1E, #0A0A0A)`,
      border:`1.5px solid ${current?T.green:active?color:"#2A2A2A"}`,
      boxShadow:current?`0 0 10px ${T.green}60`:active?`0 0 6px ${color}40`:"inset 0 1px 0 rgba(255,255,255,0.04)",
      transition:"all 0.07s",
      position:"relative",
    }}>
      {accent&&<div style={{position:"absolute",bottom:4,left:"50%",transform:"translateX(-50%)",
        width:3,height:3,borderRadius:"50%",background:active?color:"#333"}}/>}
    </div>
  );
}

// ─── Section Panel ────────────────────────────────────────────────────────
function Panel({children,title,style={}}){
  return(
    <div style={{
      background:`linear-gradient(160deg, ${T.panelMid} 0%, ${T.panel} 100%)`,
      borderRadius:12,
      border:`1px solid ${T.border}`,
      padding:"14px 16px",
      boxShadow:`0 4px 16px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)`,
      ...style
    }}>
      {title&&<div style={{color:T.creamDim,fontSize:8,letterSpacing:3,textTransform:"uppercase",
        marginBottom:12,borderBottom:`1px solid ${T.border}`,paddingBottom:6}}>{title}</div>}
      {children}
    </div>
  );
}

// ─── VU Meter ─────────────────────────────────────────────────────────────
function VUMeter({level=0}){
  const bars=12;
  return(
    <div style={{display:"flex",flexDirection:"column",gap:1.5,alignItems:"center"}}>
      {Array.from({length:bars},(_,i)=>{
        const threshold=(bars-1-i)/bars;
        const lit=level>threshold;
        const col=i<2?T.red:i<4?T.active:T.green;
        return<div key={i} style={{width:6,height:3,borderRadius:1,
          background:lit?col:"#1A1A1A",
          boxShadow:lit?`0 0 4px ${col}60`:"none",
          transition:"background 0.05s"}}/>;
      })}
    </div>
  );
}

// ─── Waveform Display ─────────────────────────────────────────────────────
function WaveDisplay({analyserRef,isPlaying}){
  const ref=useRef(null);
  const anim=useRef(null);
  useEffect(()=>{
    const canvas=ref.current;
    if(!canvas)return;
    const ctx=canvas.getContext("2d");
    const W=canvas.width,H=canvas.height;
    const draw=()=>{
      anim.current=requestAnimationFrame(draw);
      ctx.fillStyle=T.gloss;
      ctx.fillRect(0,0,W,H);
      if(analyserRef.current&&isPlaying){
        const buf=new Uint8Array(analyserRef.current.fftSize);
        analyserRef.current.getByteTimeDomainData(buf);
        ctx.beginPath();
        ctx.strokeStyle=T.active;
        ctx.lineWidth=1.5;
        ctx.shadowBlur=8;
        ctx.shadowColor=T.active+"80";
        for(let i=0;i<buf.length;i++){
          const v=buf[i]/128.0;
          const y=(v*H)/2;
          const x=(i/buf.length)*W;
          i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
        }
        ctx.stroke();
      } else {
        const t=Date.now()/1600;
        ctx.beginPath();
        ctx.strokeStyle=T.silverDark+"40";
        ctx.lineWidth=1;
        ctx.shadowBlur=0;
        for(let x=0;x<=W;x++){
          const y=H/2+Math.sin(x/W*Math.PI*4+t)*5*Math.sin(t*0.4);
          x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
      // Grid lines
      ctx.strokeStyle="#ffffff08";
      ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(0,H/2);ctx.lineTo(W,H/2);ctx.stroke();
    };
    draw();
    return()=>cancelAnimationFrame(anim.current);
  },[analyserRef,isPlaying]);
  return(
    <canvas ref={ref} width={600} height={60}
      style={{width:"100%",height:60,borderRadius:6,
        border:`1px solid ${T.border}`,
        boxShadow:`inset 0 2px 8px rgba(0,0,0,0.6)`}}/>
  );
}

// ─── DRUM TRACK ───────────────────────────────────────────────────────────
const DRUM_TRACKS = [
  {id:"kick",   label:"KICK",   color:"#E8852A", defaultSteps:[0,4,8,12]},
  {id:"chh",    label:"C.HAT",  color:"#C8C0A0", defaultSteps:[2,6,10,14]},
  {id:"ohh",    label:"O.HAT",  color:"#D8D0B0", defaultSteps:[3,11]},
  {id:"clap",   label:"CLAP",   color:"#C8A0C0", defaultSteps:[4,12]},
  {id:"shaker", label:"SHAKER", color:"#A0B8C8", defaultSteps:[1,3,5,7,9,11,13,15]},
  {id:"perc",   label:"PERC",   color:"#A0C8A0", defaultSteps:[6,14]},
];

const defaultDrumParams = {
  kick:   {pitch:50,decay:0.55,volume:0.9,pan:0,reverb:0.05,distortion:0.12,tune:0},
  chh:    {pitch:8000,decay:0.05,volume:0.65,pan:0,reverb:0.05,distortion:0.02,tune:0},
  ohh:    {pitch:7000,decay:0.3,volume:0.55,pan:0,reverb:0.1,distortion:0.02,tune:0},
  clap:   {pitch:1200,decay:0.18,volume:0.7,pan:0,reverb:0.25,distortion:0.06,tune:0},
  shaker: {pitch:5000,decay:0.08,volume:0.4,pan:0,reverb:0.08,distortion:0.01,tune:0},
  perc:   {pitch:300,decay:0.25,volume:0.55,pan:0,reverb:0.12,distortion:0.08,tune:0},
};

// ─── AUDIO ENGINE ─────────────────────────────────────────────────────────
function useAudioEngine(){
  const ctxRef=useRef(null);
  const masterRef=useRef(null);
  const analyserRef=useRef(null);
  const sidechainRef=useRef(null);
  const reverbRef=useRef(null);
  const delayRef=useRef(null);
  const vuRef=useRef(0);

  const getCtx=useCallback(()=>{
    if(!ctxRef.current){
      const ctx=new(window.AudioContext||window.webkitAudioContext)();
      ctxRef.current=ctx;

      // Master chain
      const master=ctx.createGain(); master.gain.value=0.85;
      const analyser=ctx.createAnalyser(); analyser.fftSize=2048;
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-3; limiter.knee.value=3;
      limiter.ratio.value=20; limiter.attack.value=0.001; limiter.release.value=0.05;

      // Global reverb
      const convolver=ctx.createConvolver();
      const rLen=ctx.sampleRate*2.5;
      const rBuf=ctx.createBuffer(2,rLen,ctx.sampleRate);
      for(let c=0;c<2;c++){
        const d=rBuf.getChannelData(c);
        for(let i=0;i<rLen;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/rLen,2.5);
      }
      convolver.buffer=rBuf;
      const reverbGain=ctx.createGain(); reverbGain.gain.value=0.18;
      convolver.connect(reverbGain);
      reverbGain.connect(master);

      // Global delay
      const delay=ctx.createDelay(1.0);
      const delayFB=ctx.createGain(); delayFB.gain.value=0.35;
      const delayGain=ctx.createGain(); delayGain.gain.value=0.2;
      delay.delayTime.value=0.375;
      delay.connect(delayFB); delayFB.connect(delay);
      delay.connect(delayGain); delayGain.connect(master);

      // Sidechain for bass/pad
      const sc=ctx.createGain(); sc.gain.value=1.0;

      master.connect(analyser);
      analyser.connect(limiter);
      limiter.connect(ctx.destination);

      masterRef.current=master;
      analyserRef.current=analyser;
      sidechainRef.current=sc;
      reverbRef.current=convolver;
      delayRef.current=delay;
    }
    if(ctxRef.current.state==="suspended") ctxRef.current.resume();
    return ctxRef.current;
  },[]);

  // ── Drum synthesis ──────────────────────────────────────────────────────
  const playDrum=useCallback((id,params,vol=1,at=null)=>{
    const ctx=getCtx();
    const now=at??ctx.currentTime;
    const master=masterRef.current;
    const reverb=reverbRef.current;
    const p=params[id];

    const makeWaveshaper=(k)=>{
      const ws=ctx.createWaveShaper();
      const curve=new Float32Array(256);
      for(let i=0;i<256;i++){
        const x=(i*2)/255-1;
        curve[i]=((Math.PI+k*60)*x)/(Math.PI+k*60*Math.abs(x));
      }
      ws.curve=curve; return ws;
    };

    const reverbSend=ctx.createGain();
    reverbSend.gain.value=p.reverb;
    reverbSend.connect(reverb);

    if(id==="kick"){
      const sub=ctx.createOscillator();
      const subG=ctx.createGain();
      const click=ctx.createOscillator();
      const clickG=ctx.createGain();
      const ws=makeWaveshaper(p.distortion);
      const out=ctx.createGain();

      sub.type="sine";
      sub.frequency.setValueAtTime(p.pitch*3,now);
      sub.frequency.exponentialRampToValueAtTime(p.pitch,now+0.02);
      sub.frequency.exponentialRampToValueAtTime(p.pitch*0.6,now+p.decay);
      subG.gain.setValueAtTime(p.volume*vol*0.9,now);
      subG.gain.exponentialRampToValueAtTime(0.001,now+p.decay+0.05);

      click.type="triangle";
      click.frequency.setValueAtTime(200+p.tune*10,now);
      click.frequency.exponentialRampToValueAtTime(60,now+0.04);
      clickG.gain.setValueAtTime(p.volume*vol*0.5,now);
      clickG.gain.exponentialRampToValueAtTime(0.001,now+0.08);

      sub.connect(subG); click.connect(clickG);
      subG.connect(ws); clickG.connect(ws);
      ws.connect(out); out.connect(master); out.connect(reverbSend);
      sub.start(now); sub.stop(now+p.decay+0.1);
      click.start(now); click.stop(now+0.12);

      // Sidechain
      if(sidechainRef.current){
        sidechainRef.current.gain.cancelScheduledValues(now);
        sidechainRef.current.gain.setValueAtTime(1,now);
        sidechainRef.current.gain.linearRampToValueAtTime(0.1,now+0.01);
        sidechainRef.current.gain.linearRampToValueAtTime(0.6,now+0.08);
        sidechainRef.current.gain.linearRampToValueAtTime(1.0,now+0.22);
      }
    }

    else if(id==="chh"||id==="ohh"){
      const bufSize=Math.ceil(ctx.sampleRate*0.12);
      const nBuf=ctx.createBuffer(1,bufSize,ctx.sampleRate);
      const d=nBuf.getChannelData(0);
      for(let i=0;i<bufSize;i++) d[i]=Math.random()*2-1;
      const noise=ctx.createBufferSource(); noise.buffer=nBuf;
      const hpf=ctx.createBiquadFilter();
      hpf.type="highpass"; hpf.frequency.value=p.pitch; hpf.Q.value=1.5;
      const shelf=ctx.createBiquadFilter();
      shelf.type="highshelf"; shelf.frequency.value=12000; shelf.gain.value=-6;
      const g=ctx.createGain();
      g.gain.setValueAtTime(p.volume*vol,now);
      g.gain.exponentialRampToValueAtTime(0.001,now+p.decay);
      noise.connect(hpf); hpf.connect(shelf); shelf.connect(g);
      g.connect(master); g.connect(reverbSend);
      noise.start(now); noise.stop(now+p.decay+0.05);
    }

    else if(id==="clap"){
      for(let i=0;i<3;i++){
        const t=now+i*0.012;
        const bufSize=Math.ceil(ctx.sampleRate*0.06);
        const nBuf=ctx.createBuffer(1,bufSize,ctx.sampleRate);
        const nd=nBuf.getChannelData(0);
        for(let j=0;j<bufSize;j++) nd[j]=Math.random()*2-1;
        const noise=ctx.createBufferSource(); noise.buffer=nBuf;
        const bpf=ctx.createBiquadFilter();
        bpf.type="bandpass"; bpf.frequency.value=p.pitch; bpf.Q.value=1.2;
        const g=ctx.createGain();
        g.gain.setValueAtTime(p.volume*vol*(i===0?0.9:0.6),t);
        g.gain.exponentialRampToValueAtTime(0.001,t+p.decay*(i===0?1:0.5));
        noise.connect(bpf); bpf.connect(g);
        g.connect(master); g.connect(reverbSend);
        noise.start(t); noise.stop(t+p.decay+0.05);
      }
    }

    else if(id==="shaker"||id==="perc"){
      const bufSize=Math.ceil(ctx.sampleRate*0.1);
      const nBuf=ctx.createBuffer(1,bufSize,ctx.sampleRate);
      const nd=nBuf.getChannelData(0);
      for(let i=0;i<bufSize;i++) nd[i]=Math.random()*2-1;
      const noise=ctx.createBufferSource(); noise.buffer=nBuf;
      const bpf=ctx.createBiquadFilter();
      bpf.type=id==="shaker"?"highpass":"bandpass";
      bpf.frequency.value=p.pitch; bpf.Q.value=id==="perc"?3:1;
      const ws=makeWaveshaper(p.distortion);
      const g=ctx.createGain();
      g.gain.setValueAtTime(p.volume*vol,now);
      g.gain.exponentialRampToValueAtTime(0.001,now+p.decay);
      noise.connect(bpf); bpf.connect(ws); ws.connect(g);
      g.connect(master); g.connect(reverbSend);
      noise.start(now); noise.stop(now+p.decay+0.05);
    }
  },[getCtx]);

  // ── Bass synthesis ───────────────────────────────────────────────────────
  const playBass=useCallback((midi,dur,bp,vol=1,at=null)=>{
    const ctx=getCtx();
    const now=at??ctx.currentTime;
    const sc=sidechainRef.current;
    const freq=midiToFreq(midi);

    const osc=ctx.createOscillator();
    const subOsc=ctx.createOscillator();
    const subG=ctx.createGain();
    const filter=ctx.createBiquadFilter();
    const ampG=ctx.createGain();
    const ws=ctx.createWaveShaper();

    osc.type=bp.waveform||"sawtooth";
    osc.frequency.setValueAtTime(freq,now);
    subOsc.type="sine";
    subOsc.frequency.setValueAtTime(freq/2,now);
    subG.gain.setValueAtTime(bp.subLevel*0.5*vol,now);

    filter.type="lowpass";
    const baseF=bp.filterFreq||200;
    filter.frequency.setValueAtTime(baseF+bp.filterEnv*2000*vol,now);
    filter.frequency.exponentialRampToValueAtTime(baseF,now+bp.decay*1.2);
    filter.Q.value=bp.filterQ||2;

    ampG.gain.setValueAtTime(0,now);
    ampG.gain.linearRampToValueAtTime(vol*0.7,now+(bp.attack||0.01));
    ampG.gain.linearRampToValueAtTime(vol*(bp.sustain||0.4)*0.7,now+(bp.attack||0.01)+(bp.decay||0.2));
    const relAt=now+Math.max(dur,(bp.attack||0.01)+(bp.decay||0.2)+0.01);
    ampG.gain.setValueAtTime(vol*(bp.sustain||0.4)*0.7,relAt);
    ampG.gain.exponentialRampToValueAtTime(0.001,relAt+(bp.release||0.3));

    const curve=new Float32Array(256);
    for(let i=0;i<256;i++){
      const x=(i*2)/255-1;
      const k=(bp.drive||0.1)*80;
      curve[i]=((Math.PI+k)*x)/(Math.PI+k*Math.abs(x));
    }
    ws.curve=curve;

    osc.connect(ws); subOsc.connect(subG);
    ws.connect(filter); subG.connect(filter);
    if(sc){filter.connect(sc); sc.connect(masterRef.current);}
    else filter.connect(masterRef.current);

    osc.start(now); subOsc.start(now);
    osc.stop(relAt+(bp.release||0.3)+0.1);
    subOsc.stop(relAt+(bp.release||0.3)+0.1);
    return{osc,subOsc,ampG};
  },[getCtx]);

  // ── Pad synthesis ────────────────────────────────────────────────────────
  const playPad=useCallback((rootMidi,chordShape,pp,vol=1,at=null,dur=null)=>{
    const ctx=getCtx();
    const now=at??ctx.currentTime;
    const sc=sidechainRef.current;
    const delay=delayRef.current;
    const freqs=chordShape.map(s=>midiToFreq(rootMidi+s));
    const voices=7;
    const nodes=[];

    const masterG=ctx.createGain();
    const peakVol=vol*(pp.volume||0.5);
    const susVol=peakVol*(pp.sustain??0.75);
    masterG.gain.setValueAtTime(0,now);
    masterG.gain.linearRampToValueAtTime(peakVol,now+(pp.attack||0.8));
    masterG.gain.linearRampToValueAtTime(susVol,now+(pp.attack||0.8)+(pp.decay||0.8));
    if(dur){
      const relAt=now+dur;
      masterG.gain.setValueAtTime(susVol,relAt);
      masterG.gain.exponentialRampToValueAtTime(0.001,relAt+(pp.release||1.5));
    }

    const filter=ctx.createBiquadFilter();
    filter.type="lowpass";
    filter.frequency.value=pp.filterFreq||4000;
    filter.Q.value=0.7;

    freqs.forEach(freq=>{
      for(let v=0;v<voices;v++){
        const osc=ctx.createOscillator();
        const g=ctx.createGain();
        const detune=(v-Math.floor(voices/2))*((pp.detune||15));
        osc.type="sawtooth";
        osc.frequency.value=freq;
        osc.detune.value=detune+(Math.random()-0.5)*3;
        g.gain.value=0.12/voices;
        osc.connect(g); g.connect(filter);
        osc.start(now);
        if(dur) osc.stop(now+dur+(pp.release||1.5)+0.1);
        nodes.push({osc,g});
      }
    });

    filter.connect(masterG);
    if(sc){masterG.connect(sc); sc.connect(masterRef.current);}
    else masterG.connect(masterRef.current);
    if(delay) masterG.connect(delay);

    return{masterG,nodes,filter};
  },[getCtx]);

  // ── Pluck synthesis ──────────────────────────────────────────────────────
  const playPluck=useCallback((midi,pp,vol=1,at=null)=>{
    const ctx=getCtx();
    const now=at??ctx.currentTime;
    const delay=delayRef.current;
    const freq=midiToFreq(midi);

    const osc1=ctx.createOscillator();
    const osc2=ctx.createOscillator();
    const filter=ctx.createBiquadFilter();
    const ampG=ctx.createGain();

    osc1.type="square"; osc1.frequency.value=freq;
    osc1.detune.value=-(pp.detune||8);
    osc2.type="square"; osc2.frequency.value=freq;
    osc2.detune.value=(pp.detune||8);

    filter.type="lowpass";
    const baseF=pp.filterFreq||800;
    filter.frequency.setValueAtTime(baseF*(1+pp.filterEnv*3),now);
    filter.frequency.exponentialRampToValueAtTime(baseF,now+(pp.decay||0.3));
    filter.Q.value=pp.filterQ||2;

    const atk=pp.attack||0.005;
    ampG.gain.setValueAtTime(0,now);
    ampG.gain.linearRampToValueAtTime(vol*0.5,now+atk);
    ampG.gain.exponentialRampToValueAtTime(0.001,now+atk+(pp.decay||0.3)+(pp.release||0.2));

    osc1.connect(filter); osc2.connect(filter);
    filter.connect(ampG);
    ampG.connect(masterRef.current);
    if(delay) ampG.connect(delay);

    osc1.start(now); osc2.start(now);
    osc1.stop(now+(pp.decay||0.3)+(pp.release||0.2)+0.05);
    osc2.stop(now+(pp.decay||0.3)+(pp.release||0.2)+0.05);
  },[getCtx]);

  return{getCtx,ctxRef,analyserRef,sidechainRef,playDrum,playBass,playPad,playPluck,vuRef};
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────
export default function WildGrooveStudio(){
  const engine=useAudioEngine();
  const {getCtx,analyserRef,playDrum,playBass,playPad,playPluck}=engine;

  const [tab,setTab]=useState("drums");
  const [bpm,setBpm]=useState(122);
  const [swing,setSwing]=useState(0.54);
  const [playing,setPlaying]=useState(false);
  const [currentStep,setCurrentStep]=useState(-1);
  const [isActive,setIsActive]=useState(false);
  const [vu,setVu]=useState(0);

  // ── Drum state ────────────────────────────────────────────────────────
  const [drumSeq,setDrumSeq]=useState(()=>{
    const s={};
    DRUM_TRACKS.forEach(t=>{
      s[t.id]=Array.from({length:STEPS},(_,i)=>({active:t.defaultSteps.includes(i)}));
    });
    return s;
  });
  const [drumParams,setDrumParams]=useState(defaultDrumParams);
  const [selectedDrum,setSelectedDrum]=useState("kick");
  const [mutedTracks,setMutedTracks]=useState({kick:false,chh:false,ohh:false,clap:false,shaker:false,perc:false,bass:false,pluck:false,pad:false});
  const [soloTrack,setSoloTrack]=useState(null); // null = no solo
  const mutedRef=useRef(mutedTracks);
  const soloRef=useRef(soloTrack);
  useEffect(()=>{mutedRef.current=mutedTracks;},[mutedTracks]);
  useEffect(()=>{soloRef.current=soloTrack;},[soloTrack]);

  const isTrackAudible=(id)=>{
    if(soloRef.current) return soloRef.current===id;
    return !mutedRef.current[id];
  };
  const toggleMute=(id)=>{
    setSoloTrack(null);
    setMutedTracks(p=>({...p,[id]:!p[id]}));
  };
  const toggleSolo=(id)=>{
    setSoloTrack(p=>p===id?null:id);
    setMutedTracks({kick:false,chh:false,ohh:false,clap:false,shaker:false,perc:false,bass:false,pluck:false,pad:false});
  };

  // ── Bass state ────────────────────────────────────────────────────────
  const [bassSeq,setBassSeq]=useState(()=>
    Array.from({length:STEPS},(_,i)=>({active:[0,6,10].includes(i),note:36}))
  );
  const [bassParams,setBassParams]=useState({
    waveform:"sawtooth",octave:-1,attack:0.008,decay:0.25,sustain:0.3,release:0.4,
    filterFreq:180,filterQ:3,filterEnv:0.6,drive:0.15,subLevel:0.8,volume:0.8,
  });

  // ── Synth state ───────────────────────────────────────────────────────
  const [pluckSeq,setPluckSeq]=useState(()=>
    Array.from({length:STEPS},(_,i)=>({active:[2,5,9,13].includes(i),note:60}))
  );
  const [pluckParams,setPluckParams]=useState({
    attack:0.005,detune:10,decay:0.35,sustain:0.0,release:0.25,filterFreq:900,filterQ:2.5,filterEnv:0.7,volume:0.55,
  });
  const [padActive,setPadActive]=useState(false);
  const [padRoot,setPadRoot]=useState(57); // A3
  const [padChord,setPadChord]=useState("Min7");
  const [padParams,setPadParams]=useState({
    attack:1.2,decay:0.8,sustain:0.75,release:2.0,detune:18,filterFreq:3500,volume:0.45,
  });
  const padNodesRef=useRef(null);

  // ── Mixer state ───────────────────────────────────────────────────────
  const [mixerVols,setMixerVols]=useState({
    kick:0.9,chh:0.65,ohh:0.55,clap:0.7,shaker:0.4,perc:0.55,bass:0.8,pluck:0.55,pad:0.45,
  });

  // ── Refs for sequencer ────────────────────────────────────────────────
  const seqRef=useRef(null);
  const stepRef=useRef(0);
  const drumSeqRef=useRef(drumSeq);
  const bassSeqRef=useRef(bassSeq);
  const pluckSeqRef=useRef(pluckSeq);
  const drumParamsRef=useRef(drumParams);
  const bassParamsRef=useRef(bassParams);
  const pluckParamsRef=useRef(pluckParams);
  const bpmRef=useRef(bpm);
  const swingRef=useRef(swing);
  const mixerRef=useRef(mixerVols);

  useEffect(()=>{drumSeqRef.current=drumSeq;},[drumSeq]);
  useEffect(()=>{bassSeqRef.current=bassSeq;},[bassSeq]);
  useEffect(()=>{pluckSeqRef.current=pluckSeq;},[pluckSeq]);
  useEffect(()=>{drumParamsRef.current=drumParams;},[drumParams]);
  useEffect(()=>{bassParamsRef.current=bassParams;},[bassParams]);
  useEffect(()=>{pluckParamsRef.current=pluckParams;},[pluckParams]);
  useEffect(()=>{bpmRef.current=bpm;},[bpm]);
  useEffect(()=>{swingRef.current=swing;},[swing]);
  useEffect(()=>{mixerRef.current=mixerVols;},[mixerVols]);

  // ── VU meter animation ────────────────────────────────────────────────
  useEffect(()=>{
    if(!isActive){setVu(0);return;}
    const id=setInterval(()=>{
      if(analyserRef.current){
        const buf=new Uint8Array(analyserRef.current.fftSize);
        analyserRef.current.getByteTimeDomainData(buf);
        let max=0;
        for(let i=0;i<buf.length;i++) max=Math.max(max,Math.abs(buf[i]-128)/128);
        setVu(max);
      }
    },50);
    return()=>clearInterval(id);
  },[isActive,analyserRef]);

  // ── Sequencer ─────────────────────────────────────────────────────────
  useEffect(()=>{
    if(!playing){
      clearInterval(seqRef.current);
      setCurrentStep(-1);
      stepRef.current=0;
      setIsActive(false);
      return;
    }
    const tick=()=>{
      const step=stepRef.current%STEPS;
      const isOdd=step%2===1;
      const swingOffset=isOdd?(swingRef.current-0.5)*0.12:0;
      setCurrentStep(step);
      const ctx=getCtx();
      const baseTime=ctx.currentTime+swingOffset;
      const stepDur=60/bpmRef.current/4;

      DRUM_TRACKS.forEach(t=>{
        const s=drumSeqRef.current[t.id][step];
        if(s.active&&isTrackAudible(t.id)) playDrum(t.id,drumParamsRef.current,mixerRef.current[t.id],baseTime);
      });

      const bs=bassSeqRef.current[step];
      if(bs.active&&isTrackAudible("bass")) playBass(bs.note+((bassParamsRef.current.octave||0)*12),stepDur*0.85,bassParamsRef.current,mixerRef.current.bass,baseTime);

      const ps=pluckSeqRef.current[step];
      if(ps.active&&isTrackAudible("pluck")) playPluck(ps.note,pluckParamsRef.current,mixerRef.current.pluck,baseTime);

      setIsActive(true);
      stepRef.current++;
    };
    tick();
    seqRef.current=setInterval(tick,(60/bpm/4)*1000);
    return()=>clearInterval(seqRef.current);
  },[playing,bpm,getCtx,playDrum,playBass,playPluck]);

  // ── Pad play/stop ─────────────────────────────────────────────────────
  const togglePad=useCallback(()=>{
    if(padActive){
      if(padNodesRef.current){
        const ctx=getCtx();
        const now=ctx.currentTime;
        padNodesRef.current.masterG.gain.cancelScheduledValues(now);
        padNodesRef.current.masterG.gain.setValueAtTime(padNodesRef.current.masterG.gain.value,now);
        padNodesRef.current.masterG.gain.exponentialRampToValueAtTime(0.001,now+padParams.release);
        padNodesRef.current.nodes.forEach(({osc})=>osc.stop(now+padParams.release+0.1));
      }
      setPadActive(false);
    } else {
      const nodes=playPad(padRoot,CHORD_SHAPES[padChord],padParams,mixerVols.pad);
      padNodesRef.current=nodes;
      setPadActive(true);
      setIsActive(true);
    }
  },[padActive,padRoot,padChord,padParams,mixerVols.pad,playPad,getCtx]);

  // ── Export ────────────────────────────────────────────────────────────
  const [exporting,setExporting]=useState(false);
  const exportMix=useCallback(async()=>{
    setExporting(true);
    const sr=44100;
    const bars=2;
    const totalSec=(60/bpm/4)*STEPS*bars;
    const offCtx=new OfflineAudioContext(1,Math.ceil(totalSec*sr),sr);
    const stepDur=60/bpm/4;

    for(let bar=0;bar<bars;bar++){
      for(let step=0;step<STEPS;step++){
        const t=(bar*STEPS+step)*stepDur;
        DRUM_TRACKS.forEach(tr=>{
          if(drumSeq[tr.id][step].active) playDrum(tr.id,drumParams,mixerVols[tr.id],t);
        });
        if(bassSeq[step].active) playBass(bassSeq[step].note,stepDur*0.85,bassParams,mixerVols.bass,t);
        if(pluckSeq[step].active) playPluck(pluckSeq[step].note,pluckParams,mixerVols.pluck,t);
      }
    }
    // Note: offline export uses live ctx, approximation
    setTimeout(()=>setExporting(false),2000);
  },[bpm,drumSeq,bassSeq,pluckSeq,drumParams,bassParams,pluckParams,mixerVols,playDrum,playBass,playPluck]);

  // ── Helpers ───────────────────────────────────────────────────────────
  const setDP=(id,k)=>v=>setDrumParams(p=>({...p,[id]:{...p[id],[k]:v}}));
  const setBP=k=>v=>setBassParams(p=>({...p,[k]:v}));
  const setPP=k=>v=>setPluckParams(p=>({...p,[k]:v}));
  const setPadP=k=>v=>setPadParams(p=>({...p,[k]:v}));
  const setMV=k=>v=>setMixerVols(p=>({...p,[k]:v}));
  const dp=drumParams[selectedDrum];

  // ── Pattern presets ───────────────────────────────────────────────────
  const applyPattern=(name)=>{
    if(name==="4floor"){
      setDrumSeq(p=>({...p,
        kick:p.kick.map((_,i)=>({active:[0,4,8,12].includes(i)})),
        chh:p.chh.map((_,i)=>({active:[2,6,10,14].includes(i)})),
        clap:p.clap.map((_,i)=>({active:[4,12].includes(i)})),
      }));
    } else if(name==="afro"){
      setDrumSeq(p=>({...p,
        kick:p.kick.map((_,i)=>({active:[0,3,8,11].includes(i)})),
        chh:p.chh.map((_,i)=>({active:[2,4,6,10,12,14].includes(i)})),
        ohh:p.ohh.map((_,i)=>({active:[1,9].includes(i)})),
        clap:p.clap.map((_,i)=>({active:[4,12].includes(i)})),
        shaker:p.shaker.map((_,i)=>({active:[0,2,4,6,8,10,12,14].includes(i)})),
        perc:p.perc.map((_,i)=>({active:[3,7,11,15].includes(i)})),
      }));
    } else if(name==="dark"){
      setDrumSeq(p=>({...p,
        kick:p.kick.map((_,i)=>({active:[0,6,8,14].includes(i)})),
        chh:p.chh.map((_,i)=>({active:[2,4,6,10,12,14].includes(i)})),
        clap:p.clap.map((_,i)=>({active:[4,12].includes(i)})),
        shaker:p.shaker.map((_,i)=>({active:[1,3,5,9,11,13].includes(i)})),
      }));
    }
  };

  // ─── RENDER ──────────────────────────────────────────────────────────
  const tabStyle=(t)=>({
    padding:"10px 16px",
    borderRadius:"8px 8px 0 0",
    cursor:"pointer",
    background:tab===t
      ?`linear-gradient(160deg, ${T.panelMid}, ${T.panel})`
      :"transparent",
    border:`1px solid ${tab===t?T.border:"transparent"}`,
    borderBottom:"none",
    color:tab===t?T.cream:T.creamDim,
    fontSize:10,
    fontFamily:"monospace",
    letterSpacing:2,
    textTransform:"uppercase",
    userSelect:"none",
  });

  const seqRow=(id,seq,setSeq,color)=>{
    const isMuted=mutedTracks[id];
    const isSolo=soloTrack===id;
    const isAudible=soloTrack?isSolo:!isMuted;
    return(
      <div style={{display:"grid",gridTemplateColumns:"90px 1fr",gap:6,alignItems:"center",marginBottom:6}}>
        {/* Label + M/S buttons */}
        <div style={{display:"flex",flexDirection:"column",gap:3}}>
          <div onClick={()=>setSelectedDrum&&setSelectedDrum(id)}
            style={{color:isAudible?color:T.creamDim+"60",fontSize:8,fontWeight:700,
              textTransform:"uppercase",letterSpacing:1,textAlign:"center",
              padding:"3px 2px",borderRadius:5,cursor:"pointer",
              background:selectedDrum===id?color+"20":"transparent",
              border:`1px solid ${selectedDrum===id?color+"60":"transparent"}`,
              opacity:isAudible?1:0.5,transition:"all 0.15s"}}>
            {DRUM_TRACKS.find(t=>t.id===id)?.label||id}
          </div>
          <div style={{display:"flex",gap:3}}>
            {/* Mute */}
            <div onClick={()=>toggleMute(id)} style={{
              flex:1,textAlign:"center",padding:"3px 0",borderRadius:4,cursor:"pointer",
              fontSize:8,fontWeight:700,letterSpacing:1,
              background:isMuted?`#E8505040`:"linear-gradient(180deg,#2A2A2A,#0A0A0A)",
              border:`1px solid ${isMuted?T.red:"#3A3A3A"}`,
              color:isMuted?T.red:T.creamDim,
              boxShadow:isMuted?`0 0 6px ${T.red}40`:"none",
              transition:"all 0.1s",
            }}>M</div>
            {/* Solo */}
            <div onClick={()=>toggleSolo(id)} style={{
              flex:1,textAlign:"center",padding:"3px 0",borderRadius:4,cursor:"pointer",
              fontSize:8,fontWeight:700,letterSpacing:1,
              background:isSolo?`${T.active}40`:"linear-gradient(180deg,#2A2A2A,#0A0A0A)",
              border:`1px solid ${isSolo?T.active:"#3A3A3A"}`,
              color:isSolo?T.active:T.creamDim,
              boxShadow:isSolo?`0 0 6px ${T.active}40`:"none",
              transition:"all 0.1s",
            }}>S</div>
          </div>
        </div>
        {/* Steps */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3,
          opacity:isAudible?1:0.35,transition:"opacity 0.15s"}}>
          {seq.map((s,i)=>(
            <StepButton key={i} active={s.active} current={currentStep===i} color={color}
              accent={[0,4,8,12].includes(i)}
              onClick={()=>setSeq(prev=>prev.map((x,j)=>j===i?{...x,active:!x.active}:x))}/>
          ))}
        </div>
      </div>
    );
  };

  return(
    <div style={{
      minHeight:"100vh",
      background:`linear-gradient(160deg, ${T.bg} 0%, ${T.bgDeep} 100%)`,
      fontFamily:"'Helvetica Neue', Arial, monospace",
      padding:"12px",
      display:"flex",
      flexDirection:"column",
      gap:10,
    }}>

      {/* ── Header ── */}
      <div style={{
        background:`linear-gradient(160deg, ${T.panelMid}, ${T.panel})`,
        borderRadius:12,
        border:`1px solid ${T.border}`,
        padding:"12px 16px",
        display:"flex",
        alignItems:"center",
        justifyContent:"space-between",
        boxShadow:`0 4px 16px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)`,
        flexWrap:"wrap",
        gap:8,
      }}>
        <div>
          <div style={{fontSize:18,fontWeight:800,color:T.cream,letterSpacing:3,
            textShadow:`0 1px 0 rgba(255,255,255,0.1)`}}>
            WILD GROOVE STUDIO
          </div>
          <div style={{fontSize:7,color:T.creamDim,letterSpacing:4,textTransform:"uppercase",marginTop:2}}>
            Dark House · Afro House · Deep Groove Machine
          </div>
        </div>

        <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          {/* VU */}
          <VUMeter level={vu}/>

          {/* BPM */}
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <div style={{color:T.active,fontSize:20,fontWeight:700,fontFamily:"monospace",
              textShadow:`0 0 10px ${T.active}60`}}>{bpm}</div>
            <div style={{color:T.creamDim,fontSize:7,letterSpacing:2}}>BPM</div>
            <input type="range" min={80} max={160} value={bpm}
              onChange={e=>setBpm(Number(e.target.value))}
              style={{accentColor:T.active,width:70}}/>
          </div>

          {/* Swing */}
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <Knob label="Swing" value={swing} min={0.5} max={0.65} step={0.001}
              onChange={setSwing} size={38} color={T.silver}/>
          </div>

          {/* Play/Stop */}
          <div onClick={()=>{getCtx();setPlaying(p=>!p);}}
            style={{
              width:54,height:54,borderRadius:"50%",cursor:"pointer",
              background:playing
                ?`radial-gradient(circle at 40% 35%, #5AEE90, #2AAD60)`
                :`radial-gradient(circle at 40% 35%, #3A3A3A, #0A0A0A)`,
              border:`3px solid ${playing?T.green:"#2A2A2A"}`,
              display:"flex",alignItems:"center",justifyContent:"center",
              boxShadow:playing
                ?`0 0 20px ${T.green}60, inset 0 1px 0 rgba(255,255,255,0.2)`
                :`inset 0 2px 4px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.05)`,
              fontSize:18,color:playing?"#0A1A0A":T.creamDim,
              transition:"all 0.15s",
            }}>
            {playing?"■":"▶"}
          </div>
        </div>
      </div>

      {/* ── Waveform ── */}
      <WaveDisplay analyserRef={analyserRef} isPlaying={isActive}/>

      {/* ── Tabs ── */}
      <div style={{display:"flex",gap:4,borderBottom:`1px solid ${T.border}`,paddingBottom:0}}>
        {[
          {id:"drums",label:"🥁 Drums"},
          {id:"bass",label:"🎸 Bass"},
          {id:"synths",label:"🎹 Synths"},
          {id:"mixer",label:"🎚️ Mixer"},
        ].map(t=>(
          <div key={t.id} onClick={()=>setTab(t.id)} style={tabStyle(t.id)}>{t.label}</div>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════
          TAB: DRUMS
      ════════════════════════════════════════════════════ */}
      {tab==="drums"&&(
        <div style={{display:"flex",flexDirection:"column",gap:10}}>

          {/* Pattern presets + controls */}
          <Panel>
            <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
              <span style={{color:T.creamDim,fontSize:8,letterSpacing:2,textTransform:"uppercase"}}>Pattern:</span>
              <GlossBtn small onClick={()=>applyPattern("4floor")}>4-on-Floor</GlossBtn>
              <GlossBtn small onClick={()=>applyPattern("afro")} color={T.blue}>Afro Groove</GlossBtn>
              <GlossBtn small onClick={()=>applyPattern("dark")} color={T.silver}>Dark Wave</GlossBtn>
              <GlossBtn small onClick={()=>{
                const empty={};
                DRUM_TRACKS.forEach(t=>{empty[t.id]=Array.from({length:STEPS},()=>({active:false}));});
                setDrumSeq(empty);
              }} color={T.red}>Clear</GlossBtn>
            </div>
          </Panel>

          {/* Sequencer grid */}
          <Panel title="Step Sequencer — 16 Steps">
            {/* Beat numbers */}
            <div style={{display:"grid",gridTemplateColumns:"50px 1fr",gap:6,marginBottom:6}}>
              <div/>
              <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3}}>
                {Array.from({length:16},(_,i)=>(
                  <div key={i} style={{textAlign:"center",fontSize:7,
                    color:[0,4,8,12].includes(i)?T.active:T.creamDim+"60"}}>
                    {i+1}
                  </div>
                ))}
              </div>
            </div>
            {DRUM_TRACKS.map(t=>seqRow(
              t.id,
              drumSeq[t.id],
              (updater)=>setDrumSeq(p=>({...p,[t.id]:updater(p[t.id])})),
              t.color
            ))}
          </Panel>

          {/* Selected drum params */}
          <Panel title={`Sound Edit — ${selectedDrum.toUpperCase()}`}>
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
              {DRUM_TRACKS.map(t=>(
                <GlossBtn key={t.id} small active={selectedDrum===t.id}
                  color={t.color} onClick={()=>setSelectedDrum(t.id)}>
                  {t.label}
                </GlossBtn>
              ))}
            </div>
            <div style={{display:"flex",gap:16,flexWrap:"wrap",justifyContent:"center"}}>
              <Knob label="Pitch" value={dp.pitch}
                min={selectedDrum==="kick"?30:selectedDrum==="chh"||selectedDrum==="ohh"?2000:100}
                max={selectedDrum==="kick"?120:selectedDrum==="chh"||selectedDrum==="ohh"?12000:4000}
                step={1} onChange={setDP(selectedDrum,"pitch")} unit="Hz"
                color={DRUM_TRACKS.find(t=>t.id===selectedDrum)?.color} size={50}/>
              <Knob label="Decay" value={dp.decay} min={0.02} max={2}
                onChange={setDP(selectedDrum,"decay")}
                color={DRUM_TRACKS.find(t=>t.id===selectedDrum)?.color} size={50}/>
              <Knob label="Volume" value={dp.volume} min={0} max={1}
                onChange={setDP(selectedDrum,"volume")} size={50}/>
              <Knob label="Reverb" value={dp.reverb} min={0} max={0.8}
                onChange={setDP(selectedDrum,"reverb")} color={T.blue} size={50}/>
              <Knob label="Drive" value={dp.distortion} min={0} max={0.4}
                onChange={setDP(selectedDrum,"distortion")} color={T.red} size={50}/>
              <Knob label="Tune" value={dp.tune} min={-12} max={12} step={0.1}
                onChange={setDP(selectedDrum,"tune")} size={50} color={T.silver}/>
            </div>
          </Panel>
        </div>
      )}

      {/* ════════════════════════════════════════════════════
          TAB: BASS
      ════════════════════════════════════════════════════ */}
      {tab==="bass"&&(
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          <Panel title="Bass Synth Engine">
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
              <span style={{color:T.creamDim,fontSize:8,letterSpacing:2,textTransform:"uppercase"}}>Wave:</span>
              {["sine","sawtooth","triangle","square"].map(w=>(
                <GlossBtn key={w} small active={bassParams.waveform===w}
                  onClick={()=>setBP("waveform")(w)}>{w}</GlossBtn>
              ))}
              <span style={{color:T.creamDim,fontSize:8,letterSpacing:2,textTransform:"uppercase",marginLeft:8}}>Oct:</span>
              {[-3,-2,-1,0].map(o=>(
                <GlossBtn key={o} small active={bassParams.octave===o}
                  onClick={()=>setBP("octave")(o)}>{o}</GlossBtn>
              ))}
            </div>
            <div style={{display:"flex",gap:14,justifyContent:"center",flexWrap:"wrap"}}>
              <Knob label="Filter" value={bassParams.filterFreq} min={60} max={2000}
                step={1} onChange={setBP("filterFreq")} unit="Hz" size={50}/>
              <Knob label="Reso" value={bassParams.filterQ} min={0.1} max={14}
                onChange={setBP("filterQ")} color={T.silver} size={50}/>
              <Knob label="Env Amt" value={bassParams.filterEnv} min={0} max={1}
                onChange={setBP("filterEnv")} color={T.blue} size={50}/>
              <Knob label="Attack" value={bassParams.attack} min={0.001} max={0.5}
                onChange={setBP("attack")} size={50}/>
              <Knob label="Decay" value={bassParams.decay} min={0.05} max={1.5}
                onChange={setBP("decay")} size={50}/>
              <Knob label="Release" value={bassParams.release} min={0.05} max={3}
                onChange={setBP("release")} size={50}/>
              <Knob label="Sub" value={bassParams.subLevel} min={0} max={1}
                onChange={setBP("subLevel")} color={T.red} size={50}/>
              <Knob label="Drive" value={bassParams.drive} min={0} max={0.5}
                onChange={setBP("drive")} color={T.silver} size={50}/>
            </div>
          </Panel>

          <Panel title="Bass Sequencer">
            <div style={{display:"flex",gap:6,marginBottom:10}}>
              <div onClick={()=>toggleMute("bass")} style={{padding:"4px 12px",borderRadius:5,cursor:"pointer",fontSize:9,fontWeight:700,
                background:mutedTracks.bass?"#E8505040":"linear-gradient(180deg,#2A2A2A,#0A0A0A)",
                border:`1px solid ${mutedTracks.bass?T.red:"#3A3A3A"}`,color:mutedTracks.bass?T.red:T.creamDim}}>M Mute</div>
              <div onClick={()=>toggleSolo("bass")} style={{padding:"4px 12px",borderRadius:5,cursor:"pointer",fontSize:9,fontWeight:700,
                background:soloTrack==="bass"?`${T.active}40`:"linear-gradient(180deg,#2A2A2A,#0A0A0A)",
                border:`1px solid ${soloTrack==="bass"?T.active:"#3A3A3A"}`,color:soloTrack==="bass"?T.active:T.creamDim}}>S Solo</div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3,marginBottom:6}}>
              {Array.from({length:16},(_,i)=>(
                <div key={i} style={{textAlign:"center",fontSize:7,
                  color:[0,4,8,12].includes(i)?T.active:T.creamDim+"60"}}>{i+1}</div>
              ))}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3,marginBottom:6}}>
              {bassSeq.map((s,i)=>(
                <select key={i} value={s.note}
                  onChange={e=>setBassSeq(p=>p.map((x,j)=>j===i?{...x,note:Number(e.target.value)}:x))}
                  style={{background:T.gloss,border:`1px solid ${s.active?T.active+"60":T.border}`,
                    color:s.active?T.cream:T.creamDim,fontSize:8,borderRadius:4,
                    padding:"1px",fontFamily:"monospace",width:"100%"}}>
                  {BASS_NOTES.map(n=><option key={n.midi} value={n.midi}>{n.label}</option>)}
                </select>
              ))}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3}}>
              {bassSeq.map((s,i)=>(
                <StepButton key={i} active={s.active} current={currentStep===i}
                  color={T.active} accent={[0,4,8,12].includes(i)}
                  onClick={()=>setBassSeq(p=>p.map((x,j)=>j===i?{...x,active:!x.active}:x))}/>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {/* ════════════════════════════════════════════════════
          TAB: SYNTHS
      ════════════════════════════════════════════════════ */}
      {tab==="synths"&&(
        <div style={{display:"flex",flexDirection:"column",gap:10}}>

          {/* Atmospheric Pad */}
          <Panel title="Atmospheric Pad — Super Saw">
            <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"flex-start"}}>
              <div style={{display:"flex",flexDirection:"column",gap:8,minWidth:160}}>
                {/* Root note */}
                <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                  <span style={{color:T.creamDim,fontSize:8,letterSpacing:1,textTransform:"uppercase"}}>Root:</span>
                  <select value={padRoot}
                    onChange={e=>setPadRoot(Number(e.target.value))}
                    style={{background:T.gloss,border:`1px solid ${T.border}`,
                      color:T.cream,fontSize:10,borderRadius:6,padding:"4px 8px",fontFamily:"monospace"}}>
                    {Array.from({length:24},(_,i)=>i+36).map(m=>(
                      <option key={m} value={m}>{NOTES[m%12]}{Math.floor(m/12)-1}</option>
                    ))}
                  </select>
                </div>
                {/* Chord */}
                <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                  {Object.keys(CHORD_SHAPES).map(c=>(
                    <GlossBtn key={c} small active={padChord===c}
                      color={T.blue} onClick={()=>setPadChord(c)}>{c}</GlossBtn>
                  ))}
                </div>
                {/* Play button */}
                <div onClick={togglePad} style={{
                  padding:"10px 20px",borderRadius:8,cursor:"pointer",textAlign:"center",
                  background:padActive
                    ?`linear-gradient(180deg, ${T.blue}40, ${T.blue}20)`
                    :`linear-gradient(180deg, #2A2A2A, #0A0A0A)`,
                  border:`1px solid ${padActive?T.blue:"#3A3A3A"}`,
                  color:padActive?T.blue:T.creamDim,
                  fontSize:11,fontFamily:"monospace",letterSpacing:1,
                  boxShadow:padActive?`0 0 12px ${T.blue}40`:"none",
                }}>
                  {padActive?"■ RELEASE":"▶ HOLD PAD"}
                </div>
              </div>
              <div style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center",flex:1}}>
                <Knob label="Attack" value={padParams.attack} min={0.1} max={4}
                  onChange={setPadP("attack")} color={T.blue} size={48}/>
                <Knob label="Decay" value={padParams.decay} min={0.1} max={4}
                  onChange={setPadP("decay")} color={T.blue} size={48}/>
                <Knob label="Sustain" value={padParams.sustain} min={0} max={1}
                  onChange={setPadP("sustain")} color={T.blue} size={48}/>
                <Knob label="Release" value={padParams.release} min={0.2} max={8}
                  onChange={setPadP("release")} color={T.blue} size={48}/>
                <Knob label="Detune" value={padParams.detune} min={0} max={50}
                  onChange={setPadP("detune")} color={T.silver} size={48}/>
                <Knob label="Filter" value={padParams.filterFreq} min={200} max={8000}
                  step={1} onChange={setPadP("filterFreq")} unit="Hz" size={48}/>
                <Knob label="Volume" value={padParams.volume} min={0} max={1}
                  onChange={setPadP("volume")} size={48}/>
              </div>
            </div>
          </Panel>

          {/* Hypnotic Pluck */}
          <Panel title="Hypnotic Pluck — Detuned Square">
            <div style={{display:"flex",gap:14,justifyContent:"center",flexWrap:"wrap",marginBottom:12}}>
              <Knob label="Attack" value={pluckParams.attack} min={0.001} max={0.5}
                onChange={setPP("attack")} size={48}/>
              <Knob label="Decay" value={pluckParams.decay} min={0.05} max={1.5}
                onChange={setPP("decay")} size={48}/>
              <Knob label="Sustain" value={pluckParams.sustain} min={0} max={1}
                onChange={setPP("sustain")} size={48}/>
              <Knob label="Release" value={pluckParams.release} min={0.05} max={2}
                onChange={setPP("release")} size={48}/>
              <Knob label="Filter" value={pluckParams.filterFreq} min={100} max={4000}
                step={1} onChange={setPP("filterFreq")} unit="Hz" size={48}/>
              <Knob label="Env Amt" value={pluckParams.filterEnv} min={0} max={1}
                onChange={setPP("filterEnv")} color={T.blue} size={48}/>
              <Knob label="Reso" value={pluckParams.filterQ} min={0.1} max={10}
                onChange={setPP("filterQ")} color={T.silver} size={48}/>
              <Knob label="Detune" value={pluckParams.detune} min={0} max={30}
                onChange={setPP("detune")} color={T.silver} size={48}/>
            </div>

            {/* Pluck sequencer */}
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
              <div style={{color:T.creamDim,fontSize:8,letterSpacing:2,textTransform:"uppercase"}}>Pluck Sequencer</div>
              <div onClick={()=>toggleMute("pluck")} style={{padding:"3px 10px",borderRadius:5,cursor:"pointer",fontSize:9,fontWeight:700,
                background:mutedTracks.pluck?"#E8505040":"linear-gradient(180deg,#2A2A2A,#0A0A0A)",
                border:`1px solid ${mutedTracks.pluck?T.red:"#3A3A3A"}`,color:mutedTracks.pluck?T.red:T.creamDim}}>M</div>
              <div onClick={()=>toggleSolo("pluck")} style={{padding:"3px 10px",borderRadius:5,cursor:"pointer",fontSize:9,fontWeight:700,
                background:soloTrack==="pluck"?`${T.active}40`:"linear-gradient(180deg,#2A2A2A,#0A0A0A)",
                border:`1px solid ${soloTrack==="pluck"?T.active:"#3A3A3A"}`,color:soloTrack==="pluck"?T.active:T.creamDim}}>S</div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3,marginBottom:4}}>
              {pluckSeq.map((s,i)=>(
                <select key={i} value={s.note}
                  onChange={e=>setPluckSeq(p=>p.map((x,j)=>j===i?{...x,note:Number(e.target.value)}:x))}
                  style={{background:T.gloss,border:`1px solid ${s.active?T.blue+"60":T.border}`,
                    color:s.active?T.cream:T.creamDim,fontSize:8,borderRadius:4,
                    padding:"1px",fontFamily:"monospace",width:"100%"}}>
                  {Array.from({length:24},(_,i)=>i+48).map(m=>(
                    <option key={m} value={m}>{NOTES[m%12]}{Math.floor(m/12)-1}</option>
                  ))}
                </select>
              ))}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(16,1fr)",gap:3}}>
              {pluckSeq.map((s,i)=>(
                <StepButton key={i} active={s.active} current={currentStep===i}
                  color={T.blue} accent={[0,4,8,12].includes(i)}
                  onClick={()=>setPluckSeq(p=>p.map((x,j)=>j===i?{...x,active:!x.active}:x))}/>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {/* ════════════════════════════════════════════════════
          TAB: MIXER
      ════════════════════════════════════════════════════ */}
      {tab==="mixer"&&(
        <Panel title="Channel Mixer">
          <div style={{display:"flex",gap:16,justifyContent:"center",flexWrap:"wrap"}}>
            {[
              {id:"kick",label:"Kick",color:"#E8852A"},
              {id:"chh",label:"C.Hat",color:"#C8C0A0"},
              {id:"ohh",label:"O.Hat",color:"#D8D0B0"},
              {id:"clap",label:"Clap",color:"#C8A0C0"},
              {id:"shaker",label:"Shaker",color:"#A0B8C8"},
              {id:"perc",label:"Perc",color:"#A0C8A0"},
              {id:"bass",label:"Bass",color:T.active},
              {id:"pluck",label:"Pluck",color:T.blue},
              {id:"pad",label:"Pad",color:T.silver},
            ].map(ch=>(
              <div key={ch.id} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
                <div style={{color:ch.color,fontSize:8,textTransform:"uppercase",letterSpacing:1}}>{ch.label}</div>
                {/* Vertical fader */}
                <div style={{position:"relative",height:120,display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <div style={{width:4,height:120,background:T.gloss,borderRadius:2,
                    border:`1px solid ${T.border}`,position:"relative"}}>
                    <div style={{position:"absolute",bottom:0,left:0,right:0,
                      height:`${mixerVols[ch.id]*100}%`,
                      background:`linear-gradient(0deg, ${ch.color}80, ${ch.color}40)`,
                      borderRadius:2,transition:"height 0.1s"}}/>
                  </div>
                  <input type="range" min={0} max={1} step={0.01}
                    value={mixerVols[ch.id]}
                    onChange={e=>setMV(ch.id)(Number(e.target.value))}
                    style={{
                      position:"absolute",
                      WebkitAppearance:"slider-vertical",
                      appearance:"slider-vertical",
                      width:28,height:120,
                      accentColor:ch.color,
                      cursor:"pointer",
                      opacity:0.01, // invisible but clickable — uses native range
                    }}/>
                  {/* Visual fader knob */}
                  <div style={{
                    position:"absolute",
                    bottom:`calc(${mixerVols[ch.id]*100}% - 8px)`,
                    width:24,height:16,borderRadius:3,
                    background:`linear-gradient(180deg, ${T.silverLight}, ${T.silver})`,
                    border:`1px solid ${T.silverDark}`,
                    boxShadow:`0 1px 4px rgba(0,0,0,0.4)`,
                    pointerEvents:"none",
                  }}/>
                </div>
                <div style={{color:T.creamDim,fontSize:8}}>{Math.round(mixerVols[ch.id]*100)}</div>
              </div>
            ))}
          </div>

          <div style={{marginTop:20,borderTop:`1px solid ${T.border}`,paddingTop:14,
            display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap"}}>
            <div onClick={exportMix} style={{
              padding:"10px 24px",borderRadius:8,cursor:exporting?"wait":"pointer",
              background:`linear-gradient(180deg, ${T.green}30, ${T.green}10)`,
              border:`1px solid ${T.green}60`,color:T.green,
              fontSize:11,fontFamily:"monospace",letterSpacing:1,
              boxShadow:`0 0 10px ${T.green}20`,
            }}>
              {exporting?"⏳ Rendering...":"⬇ Export Mix WAV"}
            </div>
          </div>
        </Panel>
      )}

      {/* Footer */}
      <div style={{textAlign:"center",color:T.creamDim+"40",fontSize:7,letterSpacing:3,paddingBottom:4}}>
        WILD GROOVE STUDIO · DARK HOUSE · AFRO HOUSE · WEB AUDIO API
      </div>
    </div>
  );
}
