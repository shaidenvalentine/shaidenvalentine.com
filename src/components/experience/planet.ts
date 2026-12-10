import * as THREE from "three";
import { sites, type Vec } from "./destinations";
export { sites, type Destination, type Vec } from "./destinations";
export const RADIUS = 7.5;
const plateaus=Object.values(sites).map(s=>new THREE.Vector3(...s.point).normalize());
// Continuous deterministic terrain; no texture download or random hydration differences.
const fract=(v:number)=>v-Math.floor(v);
function hash(x:number,y:number,z:number){return fract(Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453);}
export function noise(x:number,y:number,z:number){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const f=[x-ix,y-iy,z-iz].map(v=>v*v*(3-2*v));
  const a=(xx:number,yy:number)=>THREE.MathUtils.lerp(hash(ix+xx,iy+yy,iz),hash(ix+xx,iy+yy,iz+1),f[2]);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a(0,0),a(1,0),f[0]),THREE.MathUtils.lerp(a(0,1),a(1,1),f[0]),f[1]);
}
export function fbm(x:number,y:number,z:number){return noise(x,y,z)*.56+noise(x*2.03,y*2.03,z*2.03)*.27+noise(x*4.1,y*4.1,z*4.1)*.12+noise(x*8.3,y*8.3,z*8.3)*.05;}
export function elevation(n:THREE.Vector3){
  const continents=fbm(n.x*2.5+5,n.y*2.5+3,n.z*2.5+7);
  const top=THREE.MathUtils.smoothstep(n.y,.28,.8);
  let h=(continents-.49)*3.3+top*.95-.28;
  for(const center of plateaus){
    const d=n.distanceTo(center);
    const plateau=1-THREE.MathUtils.smoothstep(d,.12,.34);
    h=THREE.MathUtils.lerp(h,1.05,plateau);
  }
  return h;
}
export function surface(p:Vec,extra=0){const n=new THREE.Vector3(...p).normalize();return n.multiplyScalar(RADIUS+elevation(n)+extra);}
export function orientation(p:Vec){return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...p).normalize());}
export function terrainGeometry(){
  const g=new THREE.SphereGeometry(RADIUS,240,160),p=g.attributes.position;
  const colors=new Float32Array(p.count*3),n=new THREE.Vector3(),c=new THREE.Color();
  const green=new THREE.Color("#22533b"),moss=new THREE.Color("#52734b"),rock=new THREE.Color("#4b5650"),sand=new THREE.Color("#9b9577");
  for(let i=0;i<p.count;i++){
    n.fromBufferAttribute(p,i).normalize();const h=elevation(n);const detail=fbm(n.x*28+10,n.y*28,n.z*28);
    const rr=RADIUS+h+(h>.12?(detail-.5)*.11:0);p.setXYZ(i,n.x*rr,n.y*rr,n.z*rr);
    c.copy(h<.13?sand:h>.65?green:rock).lerp(moss,detail*.4);c.multiplyScalar(.7+detail*.5);c.toArray(colors,i*3);
  }
  g.setAttribute("color",new THREE.BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
export function palmGeometries(){
 const trunkCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(.05,.5,0),new THREE.Vector3(.2,1.1,0),new THREE.Vector3(.35,1.8,0)]);
 const trunk=new THREE.TubeGeometry(trunkCurve,12,.045,5,false);
 const positions:number[]=[];
 for(let leaf=0;leaf<9;leaf++){
  const a=leaf*Math.PI*2/9,l=.95+(leaf%3)*.14;
  for(let k=0;k<11;k++){
   const t=k/11,tt=(k+1)/11;
   const point=(v:number,side:number)=>{
     const w=Math.sin(v*Math.PI)*.17*side,rx=v*l,yy=1.8+Math.sin(v*Math.PI)*.28-v*v*.38;
     return [.35+Math.cos(a)*rx-Math.sin(a)*w,yy,Math.sin(a)*rx+Math.cos(a)*w];
   };
   positions.push(...point(t,0),...point(tt,-1),...point(tt,0),...point(t,0),...point(tt,0),...point(tt,1));
   // Separate narrow tips give the fronds a natural feathered silhouette.
   if(k>1){positions.push(...point(t,-.6),...point(tt,-1.7),...point(tt,0),...point(t,.6),...point(tt,0),...point(tt,1.7));}
  }
 }
 const leaves=new THREE.BufferGeometry();leaves.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));leaves.computeVertexNormals();
 return {trunk,leaves};
}
