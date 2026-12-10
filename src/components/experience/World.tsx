"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export type Destination = "orbit" | "elysium" | "mothership" | "philosophy" | "about";
type Props = { reduced: boolean; paused: boolean; reset: number; onSelect: (id: Destination) => void; onMove: () => void; onReady: () => void };
const gold = "#d8aa6a";
const cyan = "#76ffdb";
type Vec = [number, number, number];

// Merge the stationary architecture and planting into material batches. This keeps
// mobile draw calls low while retaining the individually authored scene details.
function StaticLandscape({children}:{children:ReactNode}) {
  const root=useRef<THREE.Group>(null);
  const [batches,setBatches]=useState<{geometry:THREE.BufferGeometry;material:THREE.Material}[]>([]);
  useLayoutEffect(()=>{
    const group=root.current!;group.updateWorldMatrix(true,true);
    const inverse=group.matrixWorld.clone().invert();
    const buckets=new Map<string,{material:THREE.Material;geometries:THREE.BufferGeometry[]}>();
    group.traverse(object=>{
      if(!(object instanceof THREE.Mesh)||Array.isArray(object.material))return;
      const material=object.material as THREE.MeshStandardMaterial;
      const key=[material.type,material.color?.getHex(),material.emissive?.getHex(),material.emissiveIntensity,material.roughness,material.metalness,material.side,material.transparent,material.opacity,material.toneMapped].join(":");
      if(!buckets.has(key))buckets.set(key,{material,geometries:[]});
      const geo=object.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,object.matrixWorld));
      // All authored primitives have position, normal, and UV attributes.
      buckets.get(key)!.geometries.push(geo);
    });
    const merged=[...buckets.values()].map(({material,geometries})=>{
      const geometry=mergeGeometries(geometries,false)!;
      geometries.forEach(g=>g.dispose());return {geometry,material};
    });
    setBatches(merged);
    return ()=>merged.forEach(b=>b.geometry.dispose());
  },[]);
  return <><group ref={root} visible={!batches.length}>{children}</group>{batches.map((b,i)=><mesh key={i} geometry={b.geometry} material={b.material} castShadow receiveShadow dispose={null}/>)}</>;
}
function Glow({position,size,color}:{position:Vec;size:number;color:string}) {
  const texture=useMemo(()=>{
    const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;
    const ctx=canvas.getContext("2d")!;
    const gradient=ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,"rgba(255,255,255,.5)");gradient.addColorStop(.15,"rgba(255,255,255,.18)");gradient.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);return new THREE.CanvasTexture(canvas);
  },[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <sprite position={position} scale={[size,size,1]}><spriteMaterial map={texture} color={color} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}/></sprite>;
}
function Fireflies({reduced}:{reduced:boolean}) {
  const ref=useRef<THREE.Points>(null);
  const positions=useMemo(()=>{const a=new Float32Array(150);for(let i=0;i<50;i++){a[i*3]=Math.sin(i*2.4)*(3+i%4);a[i*3+1]=.5+i%6*.45;a[i*3+2]=Math.cos(i*2.4)*(3+i%4);}return a;},[]);
  useFrame(s=>{if(!ref.current||reduced)return;ref.current.rotation.y=s.clock.elapsedTime*.025;const a=ref.current.geometry.attributes.position;for(let i=0;i<50;i++)a.setY(i,.5+i%6*.45+Math.sin(s.clock.elapsedTime*.5+i)*.15);a.needsUpdate=true;});
  return <points ref={ref}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color="#daffae" size={.04} transparent opacity={.75} depthWrite={false}/></points>;
}

function Tube({ points, color = gold, radius = .045, glow = false }: { points: Vec[]; color?: string; radius?: number; glow?: boolean }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), [points]);
  return <mesh><tubeGeometry args={[curve, 20, radius, 6, false]} /><meshStandardMaterial color={color} emissive={glow ? color : "#000"} emissiveIntensity={glow ? 2 : 0} roughness={.75} /></mesh>;
}
function Box({ position, scale, color, glow = false, rotation = [0,0,0] }: { position: Vec; scale: Vec; color: string; glow?: boolean; rotation?: Vec }) {
  return <mesh position={position} rotation={rotation} castShadow receiveShadow><boxGeometry args={scale} /><meshStandardMaterial color={color} roughness={.7} emissive={glow ? color : "#000"} emissiveIntensity={glow ? 2 : 0} /></mesh>;
}
function Disc({ position, radius, height, color, vertices = 64 }: { position: Vec; radius: number; height: number; color: string; vertices?: number }) {
  return <mesh position={position} castShadow receiveShadow><cylinderGeometry args={[radius, radius, height, vertices]} /><meshStandardMaterial color={color} roughness={.85} /></mesh>;
}

function Leaf({ length = 2, width = .32, angle = 0 }: { length?: number; width?: number; angle?: number }) {
  const geo = useMemo(() => {
    const positions: number[] = [];
    for (let i=0;i<12;i++) {
      const a=i/12,b=(i+1)/12;
      const p=(t:number,s:number)=>[t*length, Math.sin(t*Math.PI)*.34-t*t*.7, s*Math.sin(t*Math.PI)*width];
      positions.push(...p(a,-1),...p(a,1),...p(b,1),...p(a,-1),...p(b,1),...p(b,-1));
    }
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return g;
  },[length,width]);
  useEffect(()=>()=>geo.dispose(),[geo]);
  return <group rotation={[0,angle,0]}><mesh geometry={geo} castShadow><meshStandardMaterial color="#277e64" side={THREE.DoubleSide} roughness={.6}/></mesh>
    <Tube points={[[0,0,0],[length*.4,.26,0],[length*.75,-.1,0],[length,-.7,0]]} radius={.018} color="#73a577"/>

  </group>;
}
function Palm({ position, height = 4, lean = .6, turn = 0 }: { position: Vec; height?: number; lean?: number; turn?: number }) {
  return <group position={position} rotation={[0,turn,0]}>
    <Tube points={[[0,0,0],[lean*.1,height*.35,0],[lean*.5,height*.75,0],[lean,height,0]]} radius={.11} color="#897254"/>
    {Array.from({length:12},(_,i)=><mesh key={i} position={[lean*(i/12)**2,height*i/12,0]} rotation={[0,0,-.15]}><torusGeometry args={[.115,.018,4,8]}/><meshStandardMaterial color="#aa9165"/></mesh>)}
    <group position={[lean,height,0]} rotation={[.1,0,.1]}>{Array.from({length:9},(_,i)=><Leaf key={i} length={1.6+(i%3)*.25} width={.3} angle={i*Math.PI*2/9}/>)}</group>
    {[0,1,2].map(i=><mesh key={i} position={[lean+Math.sin(i*2)*.13,height-.1,Math.cos(i*2)*.13]}><sphereGeometry args={[.14,8,6]}/><meshStandardMaterial color="#8d9b4c"/></mesh>)}
  </group>;
}
function Plant({ position, size=1, turn=0 }: {position:Vec;size?:number;turn?:number}) {
  return <group position={position} scale={size} rotation={[0,turn,0]}>{Array.from({length:5},(_,i)=><group key={i} rotation={[0,i*1.25,.8]}><Leaf length={.9} width={.25} angle={0}/></group>)}</group>;
}

function Pavilion() {
  const roof = useMemo(()=>{
    const p:number[]=[],indices:number[]=[];
    for(let j=0;j<=16;j++)for(let i=0;i<=64;i++) {
      const r=j/16,t=i/64*Math.PI*2;
      p.push(Math.cos(t)*r*3.35,4.1+1.6*(1-r)**1.8+Math.sin(t*2)*r*.12,Math.sin(t)*r*2.35);
    }
    for(let j=0;j<16;j++)for(let i=0;i<64;i++){const a=j*65+i;indices.push(a,a+1,a+65,a+1,a+66,a+65);}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();return g;
  },[]);
  useEffect(()=>()=>roof.dispose(),[roof]);
  return <group position={[0,0,-1.6]}>
    <group scale={[1,1,.75]}><Disc position={[0,.22,0]} radius={3.6} height={.3} color="#a29478"/><Disc position={[0,.41,0]} radius={3.3} height={.14} color="#c9b494"/></group>
    {Array.from({length:25},(_,i)=><Box key={i} position={[-3+i*.25,.49,0]} scale={[.012,.01,3.8-Math.abs(-3+i*.25)*.3]} color="#8e765d"/>)}
    <mesh geometry={roof} castShadow><meshStandardMaterial color="#264c46" side={THREE.DoubleSide} roughness={.8}/></mesh>
    {Array.from({length:40},(_,i)=>{const t=i/40*Math.PI*2;return <Tube key={i} points={[[0,5.72,0],[Math.cos(t)*1.1,4.85,Math.sin(t)*.77],[Math.cos(t)*2.3,4.25,Math.sin(t)*1.61],[Math.cos(t)*3.35,4.1+Math.sin(t*2)*.12,Math.sin(t)*2.35]]} color={i%5===0?"#c0aa71":"#64775a"} radius={i%5===0?.045:.025}/>;})}
    <mesh position={[0,4.09,0]} rotation={[Math.PI/2,0,0]} scale={[3.35,2.35,1]}><torusGeometry args={[1,.012,8,96]}/><meshBasicMaterial color="#ffcb83" toneMapped={false}/></mesh>
    {[-2.5,2.5].flatMap(x=>[-1.3,1.3].map(z=><group key={`${x}-${z}`}>
      <Tube points={[[x,.5,z],[x*.87,2,z*.9],[x*.7,3.5,z*.8],[x*.4,4.8,z*.5]]} radius={.085} color="#c4a878"/>
      <Tube points={[[x+.15,.5,z],[x*.95,2,z],[x*.85,3.4,z],[x,4.2,z]]} radius={.045} color="#c4a878"/>
    </group>))}
    <Box position={[0,1.05,-1.25]} scale={[3.6,.6,.7]} color="#747c61"/>
    <Box position={[0,1.4,-1.5]} scale={[3.65,.45,.2]} color="#d2c5a5"/>
    {[-1.3,-.45,.45,1.3].map(x=><Box key={x} position={[x,1.38,-1.1]} scale={[.75,.16,.6]} color="#d4c7a8"/>)}
    <Disc position={[0,.8,.25]} radius={.7} height={.13} color="#665f50"/>
    <Disc position={[0,.64,.25]} radius={.18} height={.3} color="#554f41"/>
    {[-1.3,1.3].map(x=><group key={x}><Box position={[x,.74,.5]} scale={[.7,.3,.85]} color="#ad936a"/><Box position={[x,.95,.5]} scale={[.72,.16,.88]} color="#d9ccac"/></group>)}
    <mesh position={[0,3.2,0]}><sphereGeometry args={[.32,16,12]}/><meshStandardMaterial color="#ffd5a1" emissive="#ffb964" emissiveIntensity={2}/></mesh>
    <Tube points={[[0,3.5,0],[0,5.6,0]]} radius={.015} color={gold}/>
    <pointLight position={[0,2.9,0]} color="#ffba79" intensity={28} distance={7} decay={2}/>
  </group>;
}
function Pool({ reduced }: {reduced:boolean}) {
  const rings=useRef<THREE.Group>(null);
  useFrame((state)=>{if(rings.current&&!reduced)rings.current.position.y=.38+Math.sin(state.clock.elapsedTime*.7)*.016;});
  return <group position={[.6,0,2.1]} rotation={[0,-.15,0]}>
    <Box position={[0,.2,0]} scale={[4.7,.5,2.5]} color="#677e78"/>
    <Box position={[0,.43,0]} scale={[4.38,.05,2.18]} color="#0c494f"/>
    <mesh position={[0,.47,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[4.36,2.16]}/><meshPhysicalMaterial color="#38c4bc" emissive="#148c87" emissiveIntensity={.5} metalness={.55} roughness={.2} transparent opacity={.8}/></mesh>
    <Box position={[0,.46,1.15]} scale={[4.7,.045,.045]} color={cyan} glow/>
    <Box position={[2.29,.46,0]} scale={[.045,.045,2.3]} color={cyan} glow/>
    <group ref={rings} position={[0,.38,0]}>{Array.from({length:8},(_,i)=><mesh key={i} position={[0,.1+i*.001,0]} rotation={[-Math.PI/2,0,0]} scale={[1.8,1,1]}><ringGeometry args={[.15+i*.13,.16+i*.13,48]}/><meshBasicMaterial color="#94ffe0" transparent opacity={.12} side={THREE.DoubleSide}/></mesh>)}</group>
    <Box position={[0,.07,1.28]} scale={[4.3,.55,.025]} color="#48c9b7"/>
  </group>;
}
function Orbital({ reduced }: {reduced:boolean}) {
  const orbit=useRef<THREE.Group>(null);
  useFrame((s)=>{if(orbit.current&&!reduced){orbit.current.rotation.y=s.clock.elapsedTime*.08;orbit.current.position.y=7+Math.sin(s.clock.elapsedTime*.45)*.13;}});
  return <group position={[0,7,-1.6]} ref={orbit}>
    <mesh><sphereGeometry args={[.38,32,24]}/><meshStandardMaterial color="#b4fff0" emissive="#7fffdd" emissiveIntensity={3} roughness={.1} metalness={.4}/></mesh>
    {[0,1,2].map(i=><group key={i} rotation={[.6+i*.7,.4+i*.5,i*.6]}><mesh><torusGeometry args={[.85+i*.35,.016,8,96]}/><meshBasicMaterial color={i===1?"#ffce94":cyan} toneMapped={false}/></mesh><mesh position={[.85+i*.35,0,0]}><sphereGeometry args={[.07,12,8]}/><meshBasicMaterial color="#fff5da"/></mesh></group>)}
  </group>;
}
function Gate() {
  return <group position={[-3.9,.15,1.65]} rotation={[0,.45,0]}>
    {[-.62,.62].map((x,i)=><group key={x}>
      <Box position={[x,.15,0]} scale={[.8,.3,.8]} color="#525d59"/>
      <Box position={[x,.5,0]} scale={[.6,.5,.65]} color="#6e7770"/>
      <Box position={[x,1.2,0]} scale={[.45,1,.5]} color="#788079"/>
      <Box position={[x,1.85,0]} scale={[.6,.25,.6]} color="#6e7770"/>
      <Box position={[x,2.15,0]} scale={[.4,.4,.45]} color="#8a8b77"/>
      <mesh position={[x,2.65,0]}><coneGeometry args={[.3,.65,4]}/><meshStandardMaterial color="#5f7768"/></mesh>
      <Box position={[x+(i===0?.22:-.22),1.2,.26]} scale={[.025,1.5,.025]} color="#91ffcf" glow/>
    </group>)}
    <mesh position={[0,1.2,0]}><planeGeometry args={[.78,1.9]}/><meshBasicMaterial color="#92ffe0" transparent opacity={.12} side={THREE.DoubleSide}/></mesh>
    <pointLight position={[0,1,.3]} intensity={3} color={cyan} distance={3}/>
  </group>;
}
function Van() {
  return <group position={[3.7,.65,.3]} rotation={[0,-.55,0]} scale={.65}>
    <Box position={[0,.65,0]} scale={[1.25,1.15,2.6]} color="#d6d8cc"/>
    <Box position={[0,1.28,.05]} scale={[1.2,.17,2.5]} color="#dce4da"/>
    <Box position={[0,.9,1.31]} scale={[1.1,.5,.03]} color="#153c41"/>
    <Box position={[.64,.85,.45]} scale={[.025,.55,.9]} color="#153c41"/>
    <Box position={[-.64,.85,.45]} scale={[.025,.55,.9]} color="#153c41"/>
    <Box position={[0,1.39,-.25]} scale={[1,.035,1.5]} color="#243d49"/>
    {[-.64,.64].flatMap(x=>[-.8,.8].map(z=><mesh key={`${x}-${z}`} position={[x,.15,z]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.27,.27,.15,16]}/><meshStandardMaterial color="#202927"/></mesh>))}
    {[-.45,.45].map(x=><Box key={x} position={[x,.55,1.33]} scale={[.22,.13,.025]} color="#ffefc3" glow/>)}
    <Box position={[0,.25,0]} scale={[1.3,.025,2.4]} color={cyan} glow/>
  </group>;
}
function Lantern({position}:{position:Vec}) {
  return <group position={position}><Box position={[0,.24,0]} scale={[.18,.4,.18]} color="#eac392" glow/><Box position={[0,.46,0]} scale={[.25,.04,.25]} color="#5e5c4d"/><Box position={[0,.03,0]} scale={[.25,.06,.25]} color="#5e5c4d"/>
    {[-.1,.1].flatMap(x=>[-.1,.1].map(z=><Box key={`${x}-${z}`} position={[x,.24,z]} scale={[.025,.4,.025]} color="#514d3c"/>))}</group>;
}
function Cosmos({reduced}:{reduced:boolean}) {
  const stars=useMemo(()=>{
    const data=new Float32Array(1200);for(let i=0;i<400;i++){const t=i*2.399963,r=24+(i%19)*1.5;data[i*3]=Math.cos(t)*r;data[i*3+1]=6+(i*17%43);data[i*3+2]=Math.sin(t)*r;}return data;
  },[]);
  const dust=useRef<THREE.Points>(null);
  useFrame((s)=>{if(dust.current&&!reduced)dust.current.rotation.y=s.clock.elapsedTime*.008;});
  return <points ref={dust}><bufferGeometry><bufferAttribute attach="attributes-position" args={[stars,3]}/></bufferGeometry><pointsMaterial color="#c7eee4" size={.065} transparent opacity={.8} sizeAttenuation/></points>;
}
function Hotspot({position,id,label,number,onSelect}:{position:Vec;id:Destination;label:string;number:string;onSelect:Props["onSelect"]}) {
  return <Html position={position} center zIndexRange={[10,0]}><button className="world-hotspot" onClick={()=>onSelect(id)} aria-label={`Explore ${label}`}><span>{number}</span>{label}<b>↗</b></button></Html>;
}
function CameraRig({reset,onMove,reduced,paused}:Pick<Props,"reset"|"onMove"|"reduced"|"paused">) {
  const controls=useRef<OrbitControlsImpl>(null);
  const {camera,size}=useThree();
  useEffect(()=>{
    const narrow=size.width<700;
    const short=size.height<400;
    camera.position.set(narrow?15.5:short?15.6:12,narrow?11.8:short?11.7:9,narrow?21.5:short?20.8:16);
    if(camera instanceof THREE.PerspectiveCamera){camera.fov=narrow?44:38;camera.updateProjectionMatrix();}
    controls.current?.target.set(0,2,0);controls.current?.update();
  },[reset,camera,size.width,size.height]);
  return <OrbitControls ref={controls} makeDefault target={[0,2,0]} enablePan={false} enableDamping={!reduced} dampingFactor={.07} minDistance={12} maxDistance={32} minPolarAngle={Math.PI*.2} maxPolarAngle={Math.PI*.47} rotateSpeed={.45} zoomSpeed={.6} autoRotate={!reduced&&!paused} autoRotateSpeed={.16} onStart={onMove} touches={{ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}}/>;
}
function Ready({onReady}:{onReady:()=>void}){useEffect(onReady,[onReady]);return null;}
export default function World(props:Props) {
  return <Canvas shadows dpr={[1,1.6]} camera={{position:[12,9,16],fov:38}} gl={{antialias:true,alpha:true,powerPreference:"high-performance"}} frameloop={props.paused||props.reduced?"demand":"always"} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.15;gl.shadowMap.type=THREE.PCFShadowMap;}}>
    <ambientLight intensity={.14} color="#8299bc"/>
    <hemisphereLight args={["#8da2bf","#0a1e1a",.45]}/>
    <directionalLight position={[4,12,6]} intensity={.8} color="#a4b9e5" castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={10} shadow-camera-bottom={-9} shadow-normalBias={.05}/>
    <directionalLight position={[-8,6,-6]} intensity={1.2} color="#55c9c4"/>
    <Cosmos reduced={props.reduced||props.paused}/>
    <group position={[0,-.1,0]}>
      <mesh position={[0,-1.05,0]} rotation={[0,.12,0]} receiveShadow castShadow><cylinderGeometry args={[6.3,4.7,1.9,12]}/><meshStandardMaterial color="#344a43" roughness={1}/></mesh>
      <mesh position={[0,-2.15,0]} rotation={[0,.12,Math.PI]}><coneGeometry args={[4.7,1.1,12]}/><meshStandardMaterial color="#273e3c" roughness={1}/></mesh>
      <Disc position={[0,-.06,0]} radius={6.25} height={.18} color="#516c53" vertices={64}/>
      <mesh position={[0,-.35,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[6.15,.018,6,96]}/><meshBasicMaterial color="#83e7c7"/></mesh>
      <StaticLandscape>
      <Pavilion/>

      <Gate/>
      <Van/>
      {Array.from({length:8},(_,i)=><mesh key={i} position={[-2+i*.45,.09,4.8-i*.25]} rotation={[0,i*.2,0]} receiveShadow><cylinderGeometry args={[.29,.32,.11,7]}/><meshStandardMaterial color="#b6b09b"/></mesh>)}
      {[[-4.5,0,-1.6],[-3.3,0,-3.6],[3.6,0,-3],[4.8,0,-.8],[-4.7,0,2.4]].map((p,i)=><Palm key={i} position={p as Vec} height={3.5+(i%3)*.6} turn={i*1.8} lean={.4+i*.1}/>)}
      {Array.from({length:26},(_,i)=>{const a=i*2.39996;const r=4.8+(i%3)*.35;return <Plant key={i} position={[Math.cos(a)*r,.02,Math.sin(a)*r]} size={.6+(i%4)*.16} turn={a}/>;})}
      {Array.from({length:14},(_,i)=>{const a=i*2.39996;const r=5.1+(i%2)*.45;return <mesh key={i} position={[Math.cos(a)*r,.14,Math.sin(a)*r]} scale={[.4+(i%3)*.12,.3,.4]} rotation={[i,.3,i*.4]} castShadow><dodecahedronGeometry args={[1,0]}/><meshStandardMaterial color={i%2?"#7a8c77":"#3a6554"}/></mesh>;})}
      {[[-2.2,.13,3.3],[2.9,.13,3.4],[-3.1,.13,-.1],[2.8,.55,-2.7],[-2.8,.55,-2.7],[.6,.1,4.7]].map((p,i)=><Lantern key={i} position={p as Vec}/>)}
      </StaticLandscape>
      <Pool reduced={props.reduced||props.paused}/>
      <pointLight position={[.5,1.3,2.4]} color="#56d9c6" intensity={9} distance={5}/>
      <pointLight position={[-3.9,1,1.9]} color="#a3e4c8" intensity={5} distance={4}/>
      <Orbital reduced={props.reduced||props.paused}/>
      <Glow position={[0,7,-1.6]} size={2.2} color="#73ffe1"/>
      <Glow position={[0,3.2,-1.6]} size={1.7} color="#ffc482"/>
      <Fireflies reduced={props.reduced||props.paused}/>
      <Hotspot position={[0,8.35,-1.6]} id="orbit" label="Orbit" number="01" onSelect={props.onSelect}/>
      <Hotspot position={[-1,3.0,-.4]} id="elysium" label="Elysium" number="02" onSelect={props.onSelect}/>
      <Hotspot position={[4.3,2.3,.8]} id="mothership" label="Mothership" number="03" onSelect={props.onSelect}/>
      <Hotspot position={[-4,3.4,2.1]} id="philosophy" label="The game of life" number="04" onSelect={props.onSelect}/>
    </group>
    <CameraRig {...props}/>
    <Ready onReady={props.onReady}/>
  </Canvas>;
}
