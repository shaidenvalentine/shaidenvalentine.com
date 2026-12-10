export type Destination = "orbit" | "elysium" | "mothership" | "philosophy" | "about";
export type Vec = [number, number, number];
export const sites: Record<Exclude<Destination,"about">,{point:Vec;label:string;caption:string}> = {
  orbit:{point:[3.35,6.6,2.4],label:"Orbit",caption:"The observatory · connection"},
  elysium:{point:[-2.8,6.8,2],label:"Elysium",caption:"The sanctuary · environment"},
  mothership:{point:[3.6,5.5,-3.9],label:"Mothership",caption:"The outpost · freedom"},
  philosophy:{point:[-4.1,5.6,-3.4],label:"The game of life",caption:"The portal · possibility"},
};
