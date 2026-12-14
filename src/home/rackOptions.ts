// The settings in the rack guide's "Experiment" panel. Kept out of
// RackScene.tsx so importing them doesn't pull in Three.js (phones load the
// index without it).
//
// Density: how many device pixels wide each character cell is. Smaller is
// finer (more characters).
export const densities = { Original: 5, Fine: 4, High: 3, Ultra: 2 }

export type RackOptions = {
  density: keyof typeof densities
  extended: boolean
  edges: 'Off' | 'Frame' | 'All'
  industrial: boolean
  shadows: boolean
  cables: boolean
}

export const originalRack: RackOptions = {
  density: 'Original', extended: false, edges: 'Off',
  industrial: false, shadows: false, cables: false,
}

export const defaultRack: RackOptions = {
  density: 'Fine', extended: true, edges: 'Frame',
  industrial: true, shadows: true, cables: false,
}
