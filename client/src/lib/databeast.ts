// The parts of the DataBeast drawing, shared by the games that use it
export type Part =
  | "battery"
  | "cab"
  | "cable"
  | "deck"
  | "door"
  | "headlight"
  | "ladder"
  | "moop"
  | "tire"
  | "water";

// what is out of place in the drawing; {} is a DataBeast that is ready
export interface BeastLook {
  cable?: boolean; // still plugged in
  door?: boolean; // open
  flat?: boolean; // soft rear tire
  ladderDown?: boolean;
  lightsOff?: boolean;
  moop?: boolean;
  night?: boolean;
  noSpare?: boolean; // only one winch battery
  noWater?: boolean;
}
