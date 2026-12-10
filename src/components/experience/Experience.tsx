"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ventures } from "@content/ventures";
import { ethos } from "@content/personal";
import { SanctuarySound } from "./sound";
import { sites, type Destination } from "./destinations";
import "./experience.css";

const World = dynamic(() => import("./World"), { ssr: false, loading: () => <div className="world-loading"><span />Growing a little universe…</div> });
const destinations: {id:Destination;label:string;subtitle:string;icon:string}[] = [
  {id:"orbit",label:"Orbit",subtitle:"Deeper connection",icon:"◎"},
  {id:"elysium",label:"Elysium",subtitle:"A life by design",icon:"⌂"},
  {id:"mothership",label:"Mothership",subtitle:"Go your own way",icon:"◇"},
  {id:"philosophy",label:"The game of life",subtitle:"Choose your moves",icon:"✧"},
];
class WorldBoundary extends Component<{children:ReactNode;onFail:()=>void},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onFail();}
  render(){return this.state.failed?null:this.props.children;}
}

export default function Experience(){
  const [entered,setEntered]=useState(false);
  const [sound,setSound]=useState(false);
  const [volume,setVolume]=useState(.65);
  const [audioLoading,setAudioLoading]=useState(false);
  const [reduced,setReduced]=useState(false);
  const [paused,setPaused]=useState(false);
  const [hidden,setHidden]=useState(false);
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const [simple,setSimple]=useState(false);
  const [selected,setSelected]=useState<Destination|null>(null);
  const [reset,setReset]=useState(0);
  const [focus,setFocus]=useState<Exclude<Destination,"about">|null>(null);
  const [travelling,setTravelling]=useState(false);
  const [visited,setVisited]=useState<Destination[]>([]);
  const audio=useRef<SanctuarySound|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const lastTrigger=useRef<HTMLElement|null>(null);
  const lastMove=useRef(0);
  useEffect(()=>{
    audio.current=new SanctuarySound();
    const mq=window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion=()=>setReduced(mq.matches);motion();mq.addEventListener("change",motion);
    const visibility=()=>{setHidden(document.hidden);void audio.current?.visibility(document.hidden);};
    document.addEventListener("visibilitychange",visibility);
    const original=document.body.style.overflow;document.body.style.overflow="hidden";
    return ()=>{audio.current?.dispose();mq.removeEventListener("change",motion);document.removeEventListener("visibilitychange",visibility);document.body.style.overflow=original;};
  },[]);
  useEffect(()=>{if(selected)dialog.current?.showModal();else if(dialog.current?.open)dialog.current.close();},[selected]);
  const onReady=useCallback(()=>setReady(true),[]);
  const onFail=useCallback(()=>{setFailed(true);setSimple(true);},[]);
  const toggleSound=async()=>{
    const next=!sound;
    setAudioLoading(next);
    try{await audio.current?.setEnabled(next);setSound(next);if(next)audio.current?.play("open");}catch{setSound(false);}finally{setAudioLoading(false);}
  };
  const enter=async()=>{
    setEntered(true);
    setAudioLoading(true);
    try{await audio.current?.setEnabled(true);setSound(true);audio.current?.play("enter");}catch{setSound(false);}finally{setAudioLoading(false);}
  };
  const select=useCallback((id:Destination)=>{
    lastTrigger.current=document.activeElement as HTMLElement;
    setEntered(true);setVisited(v=>v.includes(id)?v:[...v,id]);audio.current?.discover(id);
    if(id==="about"||simple||focus===id){setSelected(id);return;}
    setTravelling(true);setFocus(id);
  },[simple,focus]);
  const arrive=useCallback(()=>setTravelling(false),[]);
  const overview=()=>{setFocus(null);setTravelling(false);setReset(r=>r+1);};
  const close=()=>{setSelected(null);audio.current?.play("close");requestAnimationFrame(()=>lastTrigger.current?.focus());};
  const move=useCallback(()=>{if(performance.now()-lastMove.current>1500){audio.current?.play("move");lastMove.current=performance.now();}},[]);
  const venture=ventures.find(v=>v.id===selected);
  return <main className={`sanctuary ${focus?"has-destination":""} ${entered?"has-entered":""} ${simple?"is-simple":""}`} data-lenis-prevent>
    <div className="cosmic-haze" aria-hidden="true"/>
    <header className="world-header">
      <button className="wordmark" onClick={()=>{setSelected(null);setEntered(false);overview();}} aria-label="Return to welcome">shaiden<span>valentine</span><i>✳</i></button>
      <div className="header-actions">
        <button className="plain-button about-link" onClick={()=>select("about")}>Meet Shaiden <span>↗</span></button>
        <button className="sound-button" onClick={toggleSound} disabled={audioLoading} aria-label={sound?"Mute sound":"Enable sound"} aria-pressed={sound}><span className={`sound-bars ${sound?"playing":""}`} aria-hidden="true"><i/><i/><i/><i/></span><span>{audioLoading?"Loading sound…":`Sound ${sound?"on":"off"}`}</span></button>
        {sound&&<label className="sound-volume">Volume<input aria-label="Sound volume" type="range" min="0" max="100" value={Math.round(volume*100)} onChange={e=>{const level=Number(e.target.value)/100;setVolume(level);audio.current?.setVolume(level);}}/></label>}
      </div>
    </header>
    {!simple&&<section className="world-canvas" aria-label="Interactive tropical planet. Drag to orbit, scroll or pinch to zoom. Choose a destination to travel there." tabIndex={0} onKeyDown={e=>{if(e.key==="Home"){overview();e.preventDefault();}}}>
      <WorldBoundary onFail={onFail}><World reduced={reduced} paused={paused||hidden||!!selected} reset={reset} focus={focus} onArrive={arrive} onSelect={select} onMove={move} onReady={onReady}/></WorldBoundary>
    </section>}
    <div className="world-intro">
      <p className="world-eyebrow"><span/> SHAIDEN’S WORLD · 01</p>
      <h1>{entered?<>A life without <em>limits.</em></>:<>A world of<br/><em>possibility.</em></>}</h1>
      <p className="world-description">Futurist. Builder. Curious human.<br/>Exploring what life could be.<br/>Then bringing it to life.</p>
      {!entered&&<button className="enter-button" onClick={enter}>Enter the world <span>↗</span><small>WITH SOUND</small></button>}
      {entered&&<button className="intro-about" onClick={()=>select("about")}>A little about me <span>↗</span></button>}
    </div>
    {!simple&&<div className="scene-caption"><span className="caption-line"/><span>YOUR NEXT CHAPTER IS OUT THERE</span><small>EXPLORE THE PLANET</small></div>}
    {simple&&<section className="simple-intro" aria-label="Simple view"><p>{failed?"The 3D world couldn’t open on this device. Everything is still here to explore.":"All the ideas. A quieter way to explore."}</p><button className="plain-button" onClick={()=>select("about")}>Meet Shaiden ↗</button></section>}
    {focus&&!simple&&<section className="arrival-card" aria-label={`${sites[focus].label} destination`} aria-live="polite">
      <div><p className="world-eyebrow">{travelling?"TRAVELLING TO":"YOU’VE ARRIVED"}</p><h2>{sites[focus].label}</h2><p>{sites[focus].caption}</p></div>
      <button className="arrival-discover" onClick={()=>{lastTrigger.current=document.activeElement as HTMLElement;setSelected(focus);audio.current?.discover(focus);}}>Discover {sites[focus].label} <span>↗</span></button>
      <button className="arrival-overview" onClick={overview} aria-label="Return to the whole planet">← Whole planet</button>
    </section>}
    <div className="world-bottom">
      <div className="exploration-tools">
        <p>{simple?"CHOOSE A PLACE TO BEGIN":ready?"DRAG TO ORBIT · CHOOSE A PLACE TO TRAVEL":"YOUR WORLD IS LOADING"}</p>
        <div>
          {!simple&&<><button onClick={()=>{overview();audio.current?.play("close");}} aria-label="Reset camera">↺ <span>Whole planet</span></button><button onClick={()=>setPaused(v=>!v)} aria-pressed={paused||reduced} disabled={reduced}>{paused||reduced?"▷":"Ⅱ"} <span>{paused||reduced?"Motion paused":"Pause motion"}</span></button></>}
          <button onClick={()=>setSimple(v=>!v)}>{simple?"◈ 3D view":"☷ Simple view"}</button>
        </div>
      </div>
      <nav className="destination-nav" aria-label="Explore this world">
        {destinations.map((d,i)=><button key={d.id} onClick={()=>select(d.id)} aria-current={focus===d.id?"location":undefined} className={`${visited.includes(d.id)?"visited":""} ${focus===d.id?"active":""}`}><span className="destination-icon">{d.icon}</span><span><small>0{i+1} {visited.includes(d.id)?"· EXPLORED":""}</small><strong>{d.label}</strong><em>{d.subtitle}</em></span><b>↗</b></button>)}
      </nav>
      <footer className="world-footer"><span>AN OPEN WORLD. AN OPEN MIND.</span><span>MADE OF CURIOSITY <i>✧</i> ROOTED IN BALI</span><button onClick={()=>select("about")}>About & connect ↗</button></footer>
    </div>
    <dialog ref={dialog} className="world-dialog" aria-label={selected==="about"?"About Shaiden":selected==="philosophy"?"The game of life":venture?.name||"Explore"} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
      <article className="discovery-panel" data-lenis-prevent>
        <button className="panel-close" onClick={close} aria-label="Close and return to the world">✕</button>
        {venture&&<>
          <div className={`panel-art art-${venture.id}`} aria-hidden="true"><div className="art-ring"/><div className="art-ring second"/><span>{venture.id==="orbit"?"◎":venture.id==="elysium"?"⌂":"◇"}</span></div>
          <p className="world-eyebrow">{venture.id==="orbit"?"01 / CONNECTION":venture.id==="elysium"?"02 / ENVIRONMENT":"03 / FREEDOM"}</p>
          <h2>{venture.name}</h2>
          <p className="panel-lede">{venture.id==="orbit"?"Better connections. A different kind of orbit.":venture.id==="elysium"?"What if your everyday life felt like somewhere you dreamed of escaping to?":"Your life doesn’t have to stay in one place."}</p>
          <p>{venture.blurb}</p>
          <a className="panel-cta" href={venture.href} target="_blank" rel="noopener noreferrer">Explore {venture.name} <span>↗</span></a>
          <p className="external-note">Opens {new URL(venture.href).hostname} in a new tab</p>
        </>}
        {selected==="philosophy"&&<>
          <div className="panel-art art-philosophy" aria-hidden="true"><div className="art-ring"/><span>✧</span></div>
          <p className="world-eyebrow">04 / THE INFINITE GAME</p><h2>Life is a game.<br/>Choose yours.</h2>
          <p className="panel-lede">Explore the map. Question the rules. Make moves that feel like you.</p>
          <p>I see life as an open world: a chance to discover who you are, choose your environment, and build things that make being alive better.</p>
          <div className="principles">{ethos.principles.map((p,i)=><section key={p.title}><small>0{i+1}</small><h3>{p.title}</h3><p>{p.body}</p></section>)}</div>
        </>}
        {selected==="about"&&<>
          <p className="world-eyebrow">THE HUMAN BEHIND THE WORLD</p><h2>Hey, I’m<br/>Shaiden.</h2><p className="panel-lede">Futurist, builder, and a curious player in the game of life.</p>
          <p>I’m drawn to what could exist: better ways to connect, more inspiring places to live, and more freedom to explore. Building is how I turn those possibilities into something real.</p>
          <p>After exploring 80 countries, I chose Bali as home. It’s where nature, community, and possibility come together—and where much of what I’m building begins.</p>
          <p>This little world brings those ideas together. Orbit is connection. Elysium is environment. Mothership is freedom. The thread is a life designed with intention.</p>
          <a className="panel-cta" href="https://findyourplace.app" target="_blank" rel="noopener noreferrer">Find your place in the world <span>↗</span></a>
          <div className="connect-links"><a href="https://instagram.com/shaiden" target="_blank" rel="noopener noreferrer">Instagram ↗</a><a href="/">Explore the full site ↗</a></div>
        </>}
        <button className="back-to-world" onClick={close}>← Back to the world</button>
      </article>
    </dialog>
  </main>;
}
