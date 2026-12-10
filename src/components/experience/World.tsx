"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { RADIUS, sites, surface, orientation, terrainGeometry, palmGeometries, elevation, noise, type Destination, type Vec } from "./planet";
export type { Destination } from "./planet";
type Place = Exclude<Destination,"about">;
type Props = { reduced:boolean;paused:boolean;reset:number;focus:Place|null;onSelect:(id:Destination)=>void;onMove:()=>void;onReady:()=>void;onArrive:()=>void };
const GOLD="#e6b978", IVORY="#c6c7b5", CHROME="#b8cbcb", MINT="#80d8ca";

function Solid({position=[0,0,0],scale=[1,1,1],color=IVORY,glow=false,rotation=[0,0,0]}:{position?:Vec;scale?:Vec;color?:string;glow?:boolean;rotation?:Vec}){
 return <mesh position={position} rotation={rotation} castShadow receiveShadow><boxGeometry args={scale}/><meshStandardMaterial color={color} roughness={.5} metalness={.15} emissive={glow?color:"#000000"} emissiveIntensity={glow?3:0}/></mesh>;
}
function Cylinder({position=[0,0,0],r=1,h=.1,color=IVORY,metal=0}:{position?:Vec;r?:number;h?:number;color?:string;metal?:number}){
 return <mesh position={position} castShadow receiveShadow><cylinderGeometry args={[r,r,h,80]}/><meshStandardMaterial color={color} metalness={metal} roughness={metal?.23:.6}/></mesh>;
}
function Ring({r=1,t=.018,color=GOLD,position=[0,0,0],rotation=[Math.PI/2,0,0],metal=false}:{r?:number;t?:number;color?:string;position?:Vec;rotation?:Vec;metal?:boolean}){
 return <mesh position={position} rotation={rotation} castShadow={metal}><torusGeometry args={[r,t,10,128]}/>{metal?<meshStandardMaterial color={color} metalness={1} roughness={.14}/>:<meshBasicMaterial color={color} toneMapped={false}/>}</mesh>;
}
function Tube({points,r=.025,color=GOLD,metal=false}:{points:Vec[];r?:number;color?:string;metal?:boolean}){
 const curve=useMemo(()=>new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),[points]);
 return <mesh castShadow><tubeGeometry args={[curve,28,r,7,false]}/><meshStandardMaterial color={color} metalness={metal?.95:.2} roughness={metal?.16:.65}/></mesh>;
}
// Static buildings are merged into material batches, preserving reflections and shadows.
function Static({children}:{children:ReactNode}){
 const root=useRef<THREE.Group>(null),[batches,setBatches]=useState<{geometry:THREE.BufferGeometry;material:THREE.Material}[]>([]);
 useLayoutEffect(()=>{
  const group=root.current!;group.updateWorldMatrix(true,true);const inverse=group.matrixWorld.clone().invert();
  const buckets=new Map<string,{material:THREE.Material;geometries:THREE.BufferGeometry[]}>();
  group.traverse(o=>{
   if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;
   const m=o.material as THREE.MeshStandardMaterial;
   const key=[m.type,m.color?.getHex(),m.emissive?.getHex(),m.emissiveIntensity,m.roughness,m.metalness,m.side,m.transparent,m.opacity,m.toneMapped].join(":");
   if(!buckets.has(key))buckets.set(key,{material:m,geometries:[]});
   let g=o.geometry.clone();g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
   if(g.index){const non=g.toNonIndexed();g.dispose();g=non;}
   for(const a of Object.keys(g.attributes))if(!["position","normal"].includes(a))g.deleteAttribute(a);
   buckets.get(key)!.geometries.push(g);
  });
  const merged=[...buckets.values()].map(({material,geometries})=>{const geometry=mergeGeometries(geometries,false)!;geometries.forEach(g=>g.dispose());return {geometry,material};});
  setBatches(merged);return()=>merged.forEach(b=>b.geometry.dispose());
 },[]);
 return <><group ref={root} visible={!batches.length}>{children}</group>{batches.map((b,i)=><mesh key={i} geometry={b.geometry} material={b.material} castShadow receiveShadow dispose={null}/>)}</>;
}
function Surface({point,children,offset=0}:{point:Vec;children:ReactNode;offset?:number}){
 const p=surface(point,offset),q=orientation(point);return <group position={p} quaternion={q}>{children}</group>;
}
function Halo({position,size=2,color=GOLD}:{position:Vec;size?:number;color?:string}){
 const map=useMemo(()=>{const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d")!,g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,"#ffffff88");g.addColorStop(.15,"#ffffff22");g.addColorStop(1,"#ffffff00");x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);},[]);
 useEffect(()=>()=>map.dispose(),[map]);return <sprite position={position} scale={[size,size,1]}><spriteMaterial map={map} color={color} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}/></sprite>;
}
function Elysium(){
 return <group rotation={[0,.25,0]}>
  {[0,1,2].map(level=><group key={level} position={[0,level*.78,0]}>
   <mesh position={[0,.06,0]} scale={[1.3,1,.85]} castShadow receiveShadow><cylinderGeometry args={[1.55,1.55,.14,80]}/><meshStandardMaterial color="#b4b1a0" metalness={.32} roughness={.32}/></mesh>
   <mesh position={[0,.13,0]} rotation={[Math.PI/2,0,0]} scale={[1.3,.85,1]}><torusGeometry args={[1.53,.014,6,100]}/><meshBasicMaterial color={GOLD} toneMapped={false}/></mesh>
   <mesh position={[0,.38,-.3]} rotation={[0,-.8,0]}><cylinderGeometry args={[1.2,1.2,.58,40,1,true,0,Math.PI*1.25]}/><meshStandardMaterial color="#827b65" side={THREE.DoubleSide} metalness={.15} roughness={.55}/></mesh>
   {Array.from({length:13},(_,i)=>{const a=i/12*Math.PI;return <Solid key={i} position={[Math.cos(a)*1.5,.4,Math.sin(a)*.95]} scale={[.028,.64,.028]} color="#8a8b7b"/>;})}
   <Solid position={[0,.72,0]} scale={[1.8,.025,.5]} color="#eac498" glow/>
   {[-.7,.7].map(x=><group key={x}><Solid position={[x,.25,-.2]} scale={[.62,.23,.5]} color="#dbcfb1"/><Solid position={[x,.42,-.45]} scale={[.62,.28,.1]} color="#bcb394"/></group>)}
   <Cylinder position={[0,.27,.25]} r={.3} h={.06} color="#72604e"/>
  </group>)}
  <mesh position={[0,2.4,-.12]} scale={[1.9,.13,1.3]} castShadow><sphereGeometry args={[1,64,20]}/><meshStandardMaterial color="#9caca0" metalness={.72} roughness={.23}/></mesh>
  <Ring r={1.15} t={.035} position={[0,2.47,-.12]} metal color={CHROME}/>
  <group position={[.1,-.15,1.5]}><Cylinder r={1.4} h={.16} color="#b5b3a5"/><mesh position={[0,.1,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[1.29,80]}/><meshPhysicalMaterial color="#2a7b80" metalness={.55} roughness={.09} clearcoat={1} emissive="#123334" emissiveIntensity={.5}/></mesh><Ring r={1.38} position={[0,.08,0]} t={.012}/></group>
  {Array.from({length:9},(_,i)=><Solid key={i} position={[-1.85,.04-i*.105,.25+i*.18]} scale={[.65,.12,.25]} color="#a6a393"/>)}
 </group>;
}
function Observatory({still}:{still:boolean}){
 const sculpture=useRef<THREE.Group>(null);
 useFrame((s)=>{if(sculpture.current&&!still)sculpture.current.rotation.y=s.clock.elapsedTime*.065;});
 return <>
  <Cylinder r={1.8} h={.22} color="#8f9e96" metal={.5}/><Cylinder position={[0,.15,0]} r={1.58} h={.1} color="#223e42" metal={.65}/>
  <Ring r={1.79} position={[0,.13,0]} t={.014}/><Ring r={1.6} position={[0,.21,0]} color={MINT} t={.009}/>
  <group position={[0,1.55,0]}><group ref={sculpture}>
   {[0,1,2].map(i=><group key={i} rotation={[.4+i*.95,i*.75,.25+i*.42]}><Ring r={1.15} t={.095} rotation={[0,0,0]} metal color={CHROME}/><Ring r={1.15} t={.013} rotation={[0,0,0]} color={GOLD}/></group>)}
   <mesh castShadow><sphereGeometry args={[.4,48,32]}/><meshStandardMaterial color="#ccdad8" metalness={1} roughness={.08}/></mesh>
  </group><Halo position={[0,0,0]} size={2.2} color={GOLD}/></group>
  {Array.from({length:18},(_,i)=>{const a=i/18*Math.PI*2;return <Solid key={i} position={[Math.cos(a)*1.7,.3,Math.sin(a)*1.7]} scale={[.025,.3,.025]} color={GOLD} glow/>;})}
  <pointLight position={[0,1,0]} intensity={10} color="#ffd5a1" distance={5}/>
 </>;
}
function Mothership(){
 return <group rotation={[0,-.4,0]}>
  <Cylinder r={1.8} h={.12} color="#536560"/><Ring r={1.75} t={.015} position={[0,.08,0]} color={MINT}/>
  <group position={[-.25,.25,0]} rotation={[0,.2,0]}>
   <mesh position={[0,.56,0]} scale={[.68,.64,1.25]} castShadow><boxGeometry args={[1.7,1.5,2]}/><meshStandardMaterial color="#c2c8bc" metalness={.45} roughness={.3}/></mesh>
   <Solid position={[0,1.1,0]} scale={[1.18,.12,2.45]} color="#bfc9be"/>
   <Solid position={[0,.7,1.26]} scale={[1.06,.5,.015]} color="#0b252e"/>
   <Solid position={[.59,.67,.55]} scale={[.02,.52,.73]} color="#1c4146"/>
   <Solid position={[.595,.64,-.6]} scale={[.025,.6,.75]} color="#d8af73" glow/>
   <Solid position={[.615,.62,-.6]} scale={[.025,.55,.035]} color="#434e48"/>
   <Solid position={[0,1.18,-.2]} scale={[1.05,.03,1.65]} color="#173b48"/>
   {Array.from({length:7},(_,i)=><Solid key={i} position={[0,1.2,-.92+i*.22]} scale={[1.04,.008,.015]} color="#587f8d"/>)}
   {[-.56,.56].flatMap(x=>[-.77,.77].map(z=><mesh key={`${x}-${z}`} position={[x,.13,z]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.25,.25,.19,20]}/><meshStandardMaterial color="#182126" roughness={.85}/></mesh>))}
   {[-.42,.42].map(x=><Solid key={x} position={[x,.4,1.27]} scale={[.2,.12,.03]} color="#ffdc9b" glow/>)}
   <Solid position={[1.05,1.05,-.3]} scale={[1.1,.04,1.8]} color="#b0a281"/>
   <Solid position={[1.53,.56,-1.1]} scale={[.025,1,.025]} color="#879a92"/>
   <Solid position={[1.53,.56,.45]} scale={[.025,1,.025]} color="#879a92"/>
  </group>
  {[-.5,.5].map(x=><Solid key={x} position={[x,.2,1.6]} scale={[.5,.3,.4]} color="#9a8b72"/>)}
  <Cylinder position={[0,.15,1.75]} r={.25} h={.15} color="#58534b"/>
 </group>;
}
function Portal(){
 return <>
  <Cylinder r={1.4} h={.15} color="#879485"/><Ring r={1.35} t={.012} position={[0,.1,0]}/>
  {[-.8,.8].map(x=><group key={x} position={[x,0,0]}>
   {[0,1,2,3,4,5].map(i=><Solid key={i} position={[0,.25+i*.32,0]} scale={[.65-i*.065,.29,.7-i*.06]} color={i%2?"#68766b":"#81907d"}/>)}
   <Solid position={[x<0?.29:-.29,1,.28]} scale={[.025,1.7,.025]} color={GOLD} glow/>
  </group>)}
  <Ring r={.78} t={.018} position={[0,1.05,0]} rotation={[0,0,0]} color={MINT}/>
  {Array.from({length:8},(_,i)=><Cylinder key={i} position={[0,-.07-i*.02,.5+i*.35]} r={.33} h={.08} color="#969f8b"/>)}
 </>;
}
function Terrain(){
 const geometry=useMemo(terrainGeometry,[]);useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={.92} metalness={.03}/></mesh>;
}
function Vegetation(){
 const trunks=useRef<THREE.InstancedMesh>(null),leaves=useRef<THREE.InstancedMesh>(null),rocks=useRef<THREE.InstancedMesh>(null);
 const geo=useMemo(palmGeometries,[]);
 const placements=useMemo(()=>{
  const trees:THREE.Matrix4[]=[],stones:THREE.Matrix4[]=[],dummy=new THREE.Object3D();
  for(let i=0;i<1600;i++){
   const y=1-(i+.5)/1600*2,a=i*2.39996323,r=Math.sqrt(1-y*y),n=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r),h=elevation(n);
   const near=Object.values(sites).some(s=>n.distanceTo(new THREE.Vector3(...s.point).normalize())<.24);
   if(h<.13||near)continue;
   dummy.position.copy(n).multiplyScalar(RADIUS+h-.04);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),n);dummy.rotateY(i*2.4);
   if(h>.35&&i%2===0){const s=.48+noise(i,3,7)*.55;dummy.scale.setScalar(s);dummy.updateMatrix();trees.push(dummy.matrix.clone());}
   else{dummy.scale.set(.13+(i%3)*.06,.16+(i%4)*.08,.16);dummy.updateMatrix();stones.push(dummy.matrix.clone());}
  }
  return {trees,stones};
 },[]);
 useLayoutEffect(()=>{
  placements.trees.forEach((m,i)=>{trunks.current!.setMatrixAt(i,m);leaves.current!.setMatrixAt(i,m);});placements.stones.forEach((m,i)=>rocks.current!.setMatrixAt(i,m));
  [trunks,leaves,rocks].forEach(r=>{r.current!.instanceMatrix.needsUpdate=true;r.current!.computeBoundingSphere();});
 },[placements]);
 useEffect(()=>()=>{geo.trunk.dispose();geo.leaves.dispose();},[geo]);
 return <>
  <instancedMesh ref={trunks} args={[geo.trunk,undefined,placements.trees.length]} castShadow><meshStandardMaterial color="#7c7860" roughness={.9}/></instancedMesh>
  <instancedMesh ref={leaves} args={[geo.leaves,undefined,placements.trees.length]} castShadow><meshStandardMaterial color="#2e6447" roughness={.58} side={THREE.DoubleSide}/></instancedMesh>
  <instancedMesh ref={rocks} args={[undefined,undefined,placements.stones.length]} castShadow receiveShadow><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#556456" roughness={.9}/></instancedMesh>
 </>;
}
const glslNoise=`float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return noise(p)*.55+noise(p*2.02)*.26+noise(p*4.05)*.13+noise(p*8.1)*.06;}`;
function Ocean({still}:{still:boolean}){
 const mat=useRef<THREE.MeshPhysicalMaterial>(null),shader=useRef<{uniforms:Record<string,{value:unknown}>}|null>(null);
 useFrame(s=>{if(shader.current&&!still)shader.current.uniforms.uTime.value=s.clock.elapsedTime;});
 return <mesh receiveShadow><sphereGeometry args={[RADIUS,160,100]}/><meshPhysicalMaterial ref={mat} color="#124853" metalness={.48} roughness={.23} clearcoat={1} clearcoatRoughness={.15} onBeforeCompile={s=>{
  s.uniforms.uTime={value:0};shader.current=s;
  s.vertexShader="varying vec3 vOceanPosition;\n"+s.vertexShader;
  s.vertexShader=s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvOceanPosition=position;");
  s.fragmentShader="uniform float uTime; varying vec3 vOceanPosition;\n"+glslNoise+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
    vec3 wave=vec3(sin(vOceanPosition.x*23.+uTime*.65+sin(vOceanPosition.z*12.)),cos(vOceanPosition.y*21.-uTime*.5),sin(vOceanPosition.z*25.+uTime*.4));
    normal=normalize(normal+wave*.045);`);
 } }/></mesh>;
}
function Waterfalls({still}:{still:boolean}){
 const mat=useRef<THREE.ShaderMaterial>(null);
 const uniforms=useMemo(()=>({time:{value:0}}),[]);
 useFrame(s=>{if(!still)uniforms.time.value=s.clock.elapsedTime;});
 return <>{[[0,6,4.7],[-4.5,5,3],[4.8,5.3,.2]].map((p,i)=><Surface key={i} point={p as Vec} offset={-.15}>
  <mesh position={[0,-.38,.2]}><planeGeometry args={[.55+i*.1,1.55,8,16]}/><shaderMaterial ref={mat} uniforms={uniforms} transparent side={THREE.DoubleSide} depthWrite={false} vertexShader={`varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.z+=pow(1.-uv.y,2.)*.32;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`} fragmentShader={`uniform float time;varying vec2 vUv;${glslNoise} void main(){float n=fbm(vec3(vUv.x*40.,vUv.y*7.+time*2.,1.));float edge=smoothstep(0.,.15,vUv.x)*(1.-smoothstep(.85,1.,vUv.x));float a=edge*(.2+n*.65);vec3 c=mix(vec3(.17,.5,.54),vec3(.7,.88,.86),n);gl_FragColor=vec4(c,a);}`}/></mesh>
  <Halo position={[0,-1.08,.45]} size={1} color="#9fdfd2"/>
 </Surface>)}</>;
}
function Atmosphere(){
 return <mesh scale={1.025}><sphereGeometry args={[RADIUS,80,48]}/><shaderMaterial transparent blending={THREE.AdditiveBlending} side={THREE.BackSide} depthWrite={false} vertexShader={`varying vec3 vN;varying vec3 vP;void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`} fragmentShader={`varying vec3 vN;varying vec3 vP;void main(){float rim=pow(1.-abs(dot(normalize(vN),normalize(-vP))),3.5);gl_FragColor=vec4(vec3(.13,.5,.62),rim*.45);}`}/></mesh>;
}
function Cosmos(){
 const stars=useMemo(()=>{
  const p=new Float32Array(3600*3),c=new Float32Array(3600*3),color=new THREE.Color();
  for(let i=0;i<3600;i++){const y=1-2*(i+.5)/3600,a=i*2.399963,r=Math.sqrt(1-y*y),d=80+noise(i,2,6)*70;p.set([Math.cos(a)*r*d,y*d,Math.sin(a)*r*d],i*3);color.set(i%7===0?"#edc28b":i%3===0?"#8babbf":"#d3d9d4").multiplyScalar(.45+noise(i,1,8)*1.1);color.toArray(c,i*3);}return{p,c};
 },[]);
 return <>
  <mesh><sphereGeometry args={[230,32,20]}/><shaderMaterial side={THREE.BackSide} depthWrite={false} vertexShader={`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`} fragmentShader={`varying vec3 vP;${glslNoise} void main(){vec3 p=normalize(vP);float band=exp(-pow((p.y-p.x*.5-.25)*3.3,2.));float n=fbm(p*7.+3.);float dust=fbm(p*23.+1.);vec3 c=vec3(.007,.013,.028);c+=vec3(.032,.054,.085)*band*n;c+=vec3(.07,.045,.025)*pow(n*band,2.)*dust;gl_FragColor=vec4(c,1.);}`}/></mesh>
  <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[stars.p,3]}/><bufferAttribute attach="attributes-color" args={[stars.c,3]}/></bufferGeometry><pointsMaterial vertexColors size={.065} sizeAttenuation transparent opacity={.85} depthWrite={false}/></points>
  <mesh position={[-29,19,-39]}><sphereGeometry args={[3,48,32]}/><meshStandardMaterial color="#6e8c99" roughness={1}/></mesh>
  <mesh position={[38,-8,-65]}><sphereGeometry args={[7,48,32]}/><meshStandardMaterial color="#35454e" roughness={1}/></mesh>
 </>;
}
function OrbitalTrail({still}:{still:boolean}){
 const light=useRef<THREE.Mesh>(null);
 useFrame(s=>{if(light.current&&!still){const a=s.clock.elapsedTime*.035;light.current.position.set(Math.cos(a)*11.8,Math.sin(a)*11.8,0);}});
 return <group rotation={[1.3,.3,.2]}><mesh><torusGeometry args={[11.8,.008,4,256]}/><meshBasicMaterial color="#ac9667" transparent opacity={.38}/></mesh><mesh ref={light} position={[11.8,0,0]}><sphereGeometry args={[.055,12,8]}/><meshBasicMaterial color="#ffdc9b" toneMapped={false}/></mesh></group>;
}
function Marker({id,onSelect,focus}:{id:Place;onSelect:Props["onSelect"];focus:Place|null}){
 const {camera}=useThree(),[visible,setVisible]=useState(true),last=useRef(0);
 const p=surface(sites[id].point,3.2),n=p.clone().normalize();
 useFrame(s=>{if(s.clock.elapsedTime-last.current<.15)return;last.current=s.clock.elapsedTime;const facing=camera.position.clone().sub(p).normalize().dot(n)>-.18;setVisible(facing&&(!focus||focus===id));});
 return <Html position={p} center zIndexRange={[8,0]} style={{display:visible?"block":"none"}}><button className={`world-hotspot marker-${id}`} onClick={()=>onSelect(id)} aria-label={`Travel to ${sites[id].label}`}><span>{Object.keys(sites).indexOf(id)+1}</span>{sites[id].label}<b>↗</b></button></Html>;
}
function Lighting(){
 const {gl,scene}=useThree();
 const shadowFrames=useRef(0);
 useFrame(()=>{if(++shadowFrames.current===4)gl.shadowMap.autoUpdate=false;});
 useEffect(()=>()=>{gl.shadowMap.autoUpdate=true;},[gl]);
 useEffect(()=>{
  const room=new RoomEnvironment();
  const generator=new THREE.PMREMGenerator(gl);const env=generator.fromScene(room,.05);const old=scene.environment;
  scene.environment=env.texture;scene.environmentIntensity=.65;
  return()=>{scene.environment=old;env.dispose();generator.dispose();room.dispose();};
 },[gl,scene]);
 return <>
  <ambientLight intensity={.18} color="#8ca9c4"/>
  <hemisphereLight args={["#9dbbc7","#14272a",.65]}/>
  <directionalLight position={[-12,14,9]} color="#ffce95" intensity={3.2} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={14} shadow-camera-bottom={-12} shadow-camera-near={.5} shadow-camera-far={60} shadow-bias={-.0002} shadow-normalBias={.035}/>
  <directionalLight position={[9,8,-12]} intensity={2.2} color="#72b7d4"/>
  <directionalLight position={[0,-10,5]} intensity={.3} color="#1f7e99"/>
  <Surface point={sites.elysium.point}><pointLight position={[0,1.2,1]} color="#ffba70" intensity={18} distance={5}/></Surface>
 </>;
}
function CameraRig({focus,reset,reduced,paused,onMove,onArrive}:Props){
 const controls=useRef<OrbitControlsImpl>(null),{camera,size,invalidate}=useThree();
 const flight=useRef<{from:THREE.Vector3;to:THREE.Vector3;fromTarget:THREE.Vector3;target:THREE.Vector3;elapsed:number}|null>(null);
 const arrived=useRef(onArrive);arrived.current=onArrive;
 useEffect(()=>{
  const mobile=size.width<700;
  let target=new THREE.Vector3(0,1,0),to=new THREE.Vector3(18,16,24).multiplyScalar(mobile?.86:1.04);
  if(focus){
   target=surface(sites[focus].point,1.2);const normal=new THREE.Vector3(...sites[focus].point).normalize();
   const tangent=new THREE.Vector3(.35,.15,1).projectOnPlane(normal).normalize();
   to=target.clone().addScaledVector(normal,mobile?6.2:4.7).addScaledVector(tangent,mobile?8.6:6.5);
  }
  if(camera instanceof THREE.PerspectiveCamera){camera.fov=mobile?43:40;camera.updateProjectionMatrix();}
  flight.current={from:camera.position.clone(),to,fromTarget:controls.current?.target.clone()||new THREE.Vector3(),target,elapsed:0};
  if(reduced){camera.position.copy(to);controls.current?.target.copy(target);controls.current?.update();flight.current=null;arrived.current();}
  invalidate();
 },[focus,reset,size.width,size.height,camera,reduced,invalidate]);
 useFrame((_,dt)=>{
  const f=flight.current,c=controls.current;if(!f||!c)return;
  f.elapsed+=Math.min(dt,.05);const t=Math.min(1,f.elapsed/2.1),e=t*t*(3-2*t);
  // Raise the middle of the journey clear of the globe; never fly through it.
  camera.position.lerpVectors(f.from,f.to,e);camera.position.y+=Math.sin(Math.PI*t)*3.5;
  c.target.lerpVectors(f.fromTarget,f.target,e);c.update();
  if(t===1){flight.current=null;arrived.current();}else invalidate();
 });
 return <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping={!reduced} dampingFactor={.065} minDistance={focus?6:23} maxDistance={focus?17:52} minPolarAngle={.08} maxPolarAngle={focus?Math.PI*.48:Math.PI*.88} rotateSpeed={.4} zoomSpeed={.6} autoRotate={!focus&&!reduced&&!paused&&!flight.current} autoRotateSpeed={.12} onStart={()=>{flight.current=null;arrived.current();onMove();}} touches={{ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}}/>;
}
function Finish(){
 const {gl,scene,camera,size,frameloop}=useThree();
 const elapsed=useRef(0);
 const pipeline=useMemo(()=>{
  const composer=new EffectComposer(gl);const render=new RenderPass(scene,camera);const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.3,.65,1.2);const output=new OutputPass();
  composer.addPass(render);composer.addPass(bloom);composer.addPass(output);return{composer,bloom,output,render};
 },[gl,scene,camera]);
 useEffect(()=>{pipeline.composer.setPixelRatio(Math.min(gl.getPixelRatio(),1.5));pipeline.composer.setSize(size.width,size.height);},[pipeline,size,gl]);
 useEffect(()=>()=>{pipeline.composer.dispose();pipeline.bloom.dispose();pipeline.output.dispose();},[pipeline]);
 useFrame((_,dt)=>{elapsed.current+=dt;if(frameloop!=="always"||elapsed.current>=1/40){pipeline.composer.render(elapsed.current);elapsed.current=0;}},1);return null;
}
function Ready({onReady}:{onReady:()=>void}){useEffect(onReady,[onReady]);return null;}
export default function World(props:Props){
 const still=props.reduced||props.paused;
 return <Canvas shadows dpr={[1,1.75]} camera={{position:[19,17,25],fov:40,near:.1,far:400}} gl={{antialias:true,alpha:false,powerPreference:"high-performance"}} frameloop={still?"demand":"always"} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.1;gl.shadowMap.type=THREE.PCFSoftShadowMap;}}>
  <color attach="background" args={["#030710"]}/>
  <Lighting/><Cosmos/><Terrain/><Ocean still={still}/><Atmosphere/><Vegetation/>
  <Static>
   <Surface point={sites.elysium.point}><Elysium/></Surface>
   <Surface point={sites.mothership.point}><Mothership/></Surface>
   <Surface point={sites.philosophy.point}><Portal/></Surface>
  </Static>
  <Surface point={sites.orbit.point}><Observatory still={still}/></Surface>
  <Waterfalls still={still}/><OrbitalTrail still={still}/>
  {(Object.keys(sites) as Place[]).map(id=><Marker key={id} id={id} onSelect={props.onSelect} focus={props.focus}/>)}
  <CameraRig {...props}/><Finish/><Ready onReady={props.onReady}/>
 </Canvas>;
}
