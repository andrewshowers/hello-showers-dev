// PROTOTYPE (redesign, /lab route). The 3D model of the rack: frame, units
// and their details, built from boxes. RackScene.tsx draws it as ASCII.

import * as THREE from 'three'
import { sections, type Section } from './sections'

export const U = 0.22 // height of one rack unit, in scene units
export const WIDTH = 2.4
export const DEPTH = 1.9

// Top to bottom: a blank, then each section, with blanks between.
function rackLayout(): (Section | { blank: number })[] {
  const layout: (Section | { blank: number })[] = [{ blank: 1 }]
  for (const section of sections) layout.push(section, { blank: 1 })
  return layout
}

export function buildRack() {
  const rack = new THREE.Group()
  const units = new Map<string, THREE.Group>()
  const leds: THREE.Mesh[] = []

  // Colours only matter as brightness here: brighter surfaces become denser
  // characters. The frame is dark so it frames the units instead of competing.
  const frame = new THREE.MeshLambertMaterial({ color: 0x3a3a3a })
  // Three shades give each unit its shape: bright front, mid-grey top, dark side.
  const lid = new THREE.MeshLambertMaterial({ color: 0x8a8a8a })
  const side = new THREE.MeshLambertMaterial({ color: 0x2a2a2a })
  const dark = new THREE.MeshLambertMaterial({ color: 0x2c2c2c })
  const ledMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const box = (w: number, h: number, d: number, material: THREE.Material | THREE.Material[]) =>
    new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)

  const layout = rackLayout()
  const totalU = layout.reduce((sum, item) => sum + ('blank' in item ? item.blank : item.height), 0)
  const rackHeight = totalU * U

  // The frame: four posts, a top and a bottom.
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const post = box(0.08, rackHeight + 0.2, 0.08, frame)
      post.position.set((x * (WIDTH + 0.1)) / 2, 0, (z * DEPTH) / 2)
      rack.add(post)
    }
  }
  // Top and bottom: open rectangles of thin rails, not solid plates, so the
  // frame reads as an outline and doesn't hide the units.
  for (const y of [-1, 1]) {
    const railY = (y * (rackHeight + 0.2)) / 2
    for (const z of [-1, 1]) {
      const rail = box(WIDTH + 0.18, 0.08, 0.08, frame) // left to right
      rail.position.set(0, railY, (z * DEPTH) / 2)
      rack.add(rail)
    }
    for (const x of [-1, 1]) {
      const rail = box(0.08, 0.08, DEPTH, frame) // front to back
      rail.position.set((x * (WIDTH + 0.1)) / 2, railY, 0)
      rack.add(rail)
    }
  }

  // The units, stacked from the top down.
  let top = rackHeight / 2
  for (const item of layout) {
    const height = 'blank' in item ? item.blank : item.height
    const h = height * U
    const y = top - h / 2
    top -= h
    if ('blank' in item) continue // empty slots stay empty: you see through the rack

    const group = new THREE.Group()
    group.position.y = y
    group.userData.section = item.id
    group.userData.height = h
    // Each unit gets its own faceplate material, so it can light up on its own.
    const face = new THREE.MeshLambertMaterial({ color: 0xc8c8c8 })
    group.userData.face = face
    // A box can take one material per side, in this order:
    // right, left, top, bottom, front, back.
    // The gap of 0.06 between units shows as a dark line between them.
    group.add(box(WIDTH - 0.04, h - 0.06, DEPTH - 0.1, [side, side, lid, side, face, side]))

    const front = DEPTH / 2 - 0.04
    const add = (mesh: THREE.Mesh, x: number, yy: number) => {
      mesh.position.set(x, yy, front)
      group.add(mesh)
    }
    // Rack "ears": the mounting tabs at each end of the faceplate.
    for (const x of [-1, 1]) add(box(0.08, h - 0.1, 0.05, side), (x * (WIDTH - 0.14)) / 2, 0)

    if (item.kind === 'patch' || item.kind === 'switch') {
      // A row of ports, plus blinking lights on the switch.
      for (let i = 0; i < 16; i++) {
        add(box(0.09, 0.08, 0.04, dark), -0.95 + i * 0.12, -0.01)
        if (item.kind === 'switch') {
          const led = box(0.03, 0.03, 0.04, ledMaterial)
          add(led, -0.95 + i * 0.12, 0.065)
          leds.push(led)
        }
      }
    } else if (item.kind === 'server') {
      // Drive bays: 2 rows of 6, and a status light.
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 6; col++) {
          add(box(0.28, 0.32, 0.06, dark), -0.85 + col * 0.34, 0.2 - row * 0.4)
        }
      }
      const led = box(0.05, 0.05, 0.06, ledMaterial)
      add(led, 1.0, 0.35)
      leds.push(led)
    } else if (item.kind === 'storage') {
      // Vents.
      for (let i = 0; i < 5; i++) add(box(1.6, 0.03, 0.04, dark), -0.2, 0.16 - i * 0.08)
      const led = box(0.05, 0.05, 0.06, ledMaterial)
      add(led, 0.95, 0)
      leds.push(led)
    }
    // 'blank' sections (the guestbook) are a plain cover plate for now.

    rack.add(group)
    units.set(item.id, group)
  }

  return { rack, units, leds, height: rackHeight }
}
