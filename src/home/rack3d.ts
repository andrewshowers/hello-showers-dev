// The 3D model of the rack: frame, units
// and their details, built from boxes. RackScene.tsx draws it as ASCII.

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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

// Batch repeated parts within each unit. Keep LEDs separate for blinking
// and keep units separate for picking and the selection mask.
function batchParts(group: THREE.Group) {
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const mesh of [...group.children]) {
    if (!(mesh instanceof THREE.Mesh && mesh.material instanceof THREE.MeshLambertMaterial)) continue
    mesh.updateMatrix()
    const geometries = parts.get(mesh.material) ?? []
    geometries.push(mesh.geometry.applyMatrix4(mesh.matrix))
    parts.set(mesh.material, geometries)
    group.remove(mesh)
  }
  for (const [material, geometries] of parts) {
    group.add(new THREE.Mesh(mergeGeometries(geometries), material))
    for (const geometry of geometries) geometry.dispose()
  }
}

// Static contact shading in surface coordinates. Front edges sit under the
// rails, and the rear of each lid is shaded by the unit above it.
function contactMap(lid: boolean) {
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1)
      const v = y / (size - 1)
      const sides = 1 - 0.72 * Math.exp(-Math.min(u, 1 - u) * 19)
      const shade = lid ? 0.28 + 0.72 * Math.exp(-v * 6) : 1 - 0.38 * Math.pow(v, 5)
      const offset = (y * size + x) * 4
      data.fill(Math.round(255 * sides * shade), offset, offset + 3)
      data[offset + 3] = 255
    }
  }
  const map = new THREE.DataTexture(data, size, size)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

export function buildRack() {
  const rack = new THREE.Group()
  const original = new THREE.Group()
  const industrial = new THREE.Group()
  const cables = new THREE.Group()
  rack.add(original, industrial, cables)
  const faceMap = contactMap(false)
  const lidMap = contactMap(true)
  const face = new THREE.MeshLambertMaterial({ color: 0xadadad })
  const psu = new THREE.Group()
  const units = new Map<string, THREE.Group>()
  const cases: THREE.Mesh[] = []
  const leds: THREE.Mesh[] = []

  // Colours only matter as brightness here: brighter surfaces become denser
  // characters. The frame is dark so it frames the units instead of competing.
  const frame = new THREE.MeshLambertMaterial({ color: 0x3a3a3a })
  // Three shades give each unit its shape: bright front, mid-grey top, dark side.
  const lid = new THREE.MeshLambertMaterial({ color: 0x8a8a8a })
  const side = new THREE.MeshLambertMaterial({ color: 0x484848 })
  const dark = new THREE.MeshLambertMaterial({ color: 0x191919 })
  const trim = new THREE.MeshLambertMaterial({ color: 0x777777 })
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
      original.add(post)
    }
  }
  // Top and bottom: open rectangles of thin rails, not solid plates, so the
  // frame reads as an outline and doesn't hide the units.
  for (const y of [-1, 1]) {
    const railY = (y * (rackHeight + 0.2)) / 2
    for (const z of [-1, 1]) {
      const rail = box(WIDTH + 0.18, 0.08, 0.08, frame) // left to right
      rail.position.set(0, railY, (z * DEPTH) / 2)
      original.add(rail)
    }
    for (const x of [-1, 1]) {
      const rail = box(0.08, 0.08, DEPTH, frame) // front to back
      rail.position.set((x * (WIDTH + 0.1)) / 2, railY, 0)
      original.add(rail)
    }
  }


  // Front flanges wrap around the equipment. A dark inset behind each
  // square opening keeps the perforations legible even at shallow angles.
  const steel = new THREE.MeshLambertMaterial({ color: 0x929292 })
  const recess = new THREE.MeshLambertMaterial({ color: 0x101010 })
  const mount = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z)
    industrial.add(mesh)
  }
  const frontZ = DEPTH / 2 + 0.075
  const railY = rackHeight / 2 + 0.045
  for (const sign of [-1, 1]) {
    const x = sign * (WIDTH / 2 + 0.055)
    mount(box(0.135, rackHeight, 0.16, steel), x, 0, frontZ - 0.08)
    mount(box(0.042, rackHeight, 0.21, side), x + sign * 0.078, 0, frontZ - 0.105)
    mount(box(0.125, rackHeight, 0.13, frame), x, 0, -DEPTH / 2)
    for (let i = 0; i < totalU * 2; i++) {
      mount(box(0.059, 0.058, 0.008, recess), x, (i + 0.5) * U / 2 - rackHeight / 2, frontZ)
    }
    for (const z of [-DEPTH / 2, DEPTH / 2]) {
      mount(box(0.11, 0.09, 0.11, trim), x, -railY - 0.1, z)
      mount(box(0.22, 0.059, 0.21, side), x, -railY - 0.16, z)
      mount(box(WIDTH + 0.3, 0.15, 0.15, z > 0 ? trim : frame), 0, sign * railY, z)
    }
    mount(box(WIDTH + 0.3, 0.024, 0.024, steel), 0, sign * (railY + 0.046), frontZ)
    for (const end of [-1, 1]) {
      mount(box(0.14, 0.15, DEPTH - 0.15, side), x, end * railY, 0)
    }
  }

  // Tag just the structural parts before adding equipment. The monochrome
  // renderer reads brightness from red, leaving green and blue available
  // for a depth-tested frame mask without another render pass.
  const tagged = new Map<THREE.MeshLambertMaterial, THREE.MeshLambertMaterial>()
  for (const group of [original, industrial]) {
    for (const part of group.children) {
      if (!(part instanceof THREE.Mesh && part.material instanceof THREE.MeshLambertMaterial)) continue
      const source = part.material
      let material = tagged.get(source)
      if (!material) {
        material = source.clone()
        material.color.g = 0
        material.emissive.b = 1
        tagged.set(source, material)
      }
      part.material = material
    }
  }

  // Number the four patch banks with tiny seven-segment legends.
  const digits = ['bc', 'abged', 'abgcd', 'fgbc']
  const portX = (index: number) => -0.96 + index * 0.115 + Math.floor(index / 4) * 0.06
  let patchY: number | undefined
  let switchY: number | undefined
  let cursor: THREE.Mesh | undefined

  const details = new Map<string, THREE.Group[]>()
  const sockets: THREE.Group[] = []
  // The units, stacked from the top down.
  let top = rackHeight / 2
  for (const item of layout) {
    const height = 'blank' in item ? item.blank : item.height
    const h = height * U
    const y = top - h / 2
    top -= h
    if ('blank' in item) continue // empty slots stay empty: you see through the rack

    const group = new THREE.Group()
    // Keep preset-specific parts under their own frame for visibility.
    const classic = new THREE.Group()
    const modern = new THREE.Group()
    original.add(classic)
    industrial.add(modern)
    details.set(item.id, [classic, modern])
    const attach = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z)
      modern.add(mesh)
    }
    group.position.y = y
    group.userData.section = item.id
    group.userData.height = h
    // A box can take one material per side, in this order:
    // right, left, top, bottom, front, back.
    // The gap of 0.06 between units shows as a dark line between them.
    const body = box(WIDTH - 0.04, h - 0.06, DEPTH - 0.1, [side, side, lid, side, face, trim])
    body.userData.section = item.id
    cases.push(body)
    group.add(body)

    const front = DEPTH / 2 - 0.04
    const add = (mesh: THREE.Mesh, x: number, yy: number) => {
      mesh.position.set(x, yy, front)
      group.add(mesh)
    }
    // Rack "ears": the mounting tabs at each end of the faceplate.
    for (const sign of [-1, 1]) {
      const x = sign * (WIDTH - 0.14) / 2
      add(box(0.09, h - 0.08, 0.05, side), x, 0)
      const offset = h / 2 - 0.09
      for (const y of height === 1 ? [0] : [offset, -offset]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 8), lid)
        screw.rotation.x = Math.PI / 2
        add(screw, x, y)
      }
    }

    if (item.kind === 'patch' || item.kind === 'switch') {
      if (item.kind === 'patch') {
        sockets[0] = group
        patchY = y
        digits.forEach((segments, i) => {
          const x = portX(i * 4) - 0.085
          for (const segment of segments) {
            const horizontal = 'agd'.indexOf(segment)
            if (horizontal >= 0) {
              attach(box(0.04, 0.009, 0.01, recess), x, y + (1 - horizontal) * 0.038, front)
            } else {
              const dx = 'bc'.includes(segment) ? 0.017 : -0.017
              const dy = 'bf'.includes(segment) ? 0.019 : -0.019
              attach(box(0.009, 0.038, 0.01, recess), x + dx, y + dy, front)
            }
          }
        })
      } else {
        sockets[1] = group
        switchY = y
      }
      // A row of ports, plus blinking lights on the switch.
      for (let i = 0; i < 16; i++) {
        const x = portX(i)
        add(box(0.085, 0.095, 0.04, dark), x, -0.015)
        if (item.kind === 'switch') {
          const led = box(0.055, 0.04, 0.04, ledMaterial)
          add(led, x, 0.06)
          leds.push(led)
        }
      }
    } else if (item.kind === 'server') {
      // Drive bays: 2 rows of 6, and a status light.
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 6; col++) {
          const x = -0.85 + col * 0.34
          const y = 0.2 - row * 0.4
          add(box(0.28, 0.32, 0.06, dark), x, y)
          add(box(0.21, 0.06, 0.08, trim), x, y - 0.075)
          add(box(0.14, 0.032, 0.08, lid), x, y + 0.07)
        }
      }
      // A pair of folded pull handles, each on two standoffs.
      for (const x of [-1.06, 1.06]) {
        for (const offset of [-0.25, 0.25]) attach(box(0.065, 0.07, 0.15, side), x, y + offset, front + 0.05)
        attach(box(0.052, 0.55, 0.055, steel), x, y, front + 0.12)
      }
      const led = box(0.05, 0.05, 0.06, ledMaterial)
      add(led, 1.0, 0.35)
      leds.push(led)
    } else if (item.kind === 'storage') {
      // A small drive activity display alongside three vent banks.
      attach(box(0.32, 0.16, 0.036, recess), 0.71, y, front + 0.03)
      for (let i = 0; i < 5; i++) {
        attach(box(0.027, 0.045 + (i % 3) * 0.026, 0.05, steel), 0.61 + i * 0.05, y, front + 0.03)
      }
      for (let bank = 0; bank < 3; bank++) {
        for (let i = 0; i < 6; i++) {
          // Each frame needs its own geometry because batchParts bakes
          // world positions into the vertices before merging.
          for (const frame of [classic, modern]) {
            const compact = frame === modern
            if (compact && i === 5) continue
            const slot = box(0.055, 0.25, 0.04, dark)
            slot.rotation.z = -0.32
            slot.position.set(-0.96 + bank * (compact ? 0.5 : 0.6) + i * 0.09, y, front)
            frame.add(slot)
          }
        }
      }
      const led = box(0.05, 0.05, 0.06, ledMaterial)
      add(led, 0.95, 0)
      leds.push(led)
    } else {
      // A recessed console with a prompt for the guestbook.
      add(box(1.6, 0.24, 0.04, dark), -0.12, 0)
      for (const sign of [-1, 1]) {
        const stroke = box(0.12, 0.035, 0.06, face)
        stroke.rotation.z = sign * 0.55
        add(stroke, -0.74, -sign * 0.035)
      }
      cursor = box(0.12, 0.035, 0.06, face)
      cursor.position.set(-0.53, y - 0.065, front)
      // Keep the cursor separate from the static geometry for blinking.
      const cursorGroup = new THREE.Group()
      cursorGroup.add(cursor)
      industrial.add(cursorGroup)
      details.get(item.id)!.push(cursorGroup)
      add(box(0.13, 0.13, 0.04, dark), 0.88, 0)
    }

    // Keep the rear equipment on the drawer so it travels on the same rails.
    const rear = -DEPTH / 2 + 0.04
    const back = (mesh: THREE.Mesh, x: number, dy: number, lift = 0) => {
      mesh.position.set(x, dy, rear - lift)
      group.add(mesh)
    }
    const vent = (x: number, count: number, length: number) => {
      for (let i = 0; i < count; i++) {
        back(box(0.043, length, 0.035, recess), x + i * 0.081, 0)
      }
    }
    const socket = (x: number, dy: number) => {
      back(box(0.29, 0.23, 0.052, frame), x, dy)
      back(box(0.19, 0.13, 0.03, recess), x, dy, 0.03)
      for (const dx of [-0.052, 0, 0.052]) {
        back(box(0.018, 0.048, 0.025, steel), x + dx, dy + (dx ? -0.015 : 0.02), 0.05)
      }
    }
    if (item.kind === 'server') {
      // Two exhaust fans, grille bars and redundant power supplies.
      for (const center of [-0.24, 0.5]) {
        back(box(0.69, 0.70, 0.045, side), center, 0)
        for (const [radius, lift, material] of [[0.32, 0.03, recess], [0.084, 0.055, steel]] as const) {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.03, 24), material)
          disc.rotation.x = Math.PI / 2
          back(disc, center, 0, lift)
        }
        for (let i = -3; i <= 3; i++) {
          const width = 2 * Math.sqrt(0.32 ** 2 - (i * 0.082) ** 2)
          back(box(width, 0.022, 0.02, trim), center, i * 0.082, 0.048)
        }
      }
      back(box(0.47, 0.34, 0.035, lid), -0.88, 0.19)
      socket(-0.92, 0.19)
      back(box(0.05, 0.05, 0.03, dark), -0.71, 0.19, 0.024)

      // The lower supply slides independently, along the server's local Z axis.
      // Its origin is the centre of the face, so the hit area travels with it.
      const bay = new THREE.Group()
      bay.position.set(-0.88, -0.19, rear)
      group.add(bay)
      bay.add(psu)
      const part = (mesh: THREE.Mesh, x: number, dy: number, z: number) => {
        mesh.position.set(x, dy, z)
        psu.add(mesh)
      }
      part(box(0.46, 0.33, 0.82, side), 0, 0, 0.41)
      part(box(0.47, 0.34, 0.035, steel), 0, 0, 0)
      part(box(0.25, 0.21, 0.05, recess), -0.06, 0, -0.025)
      for (const dx of [-0.055, 0, 0.055]) {
        part(box(0.022, 0.062, 0.025, face), dx - 0.06, dx ? -0.02 : 0.03, -0.05)
      }
      // Folded pull handle, latch light and ventilation slots.
      for (const sign of [-1, 1]) part(box(0.04, 0.04, 0.12, face), -0.19, sign * 0.12, -0.07)
      part(box(0.04, 0.28, 0.04, face), -0.19, 0, -0.13)
      part(box(0.085, 0.065, 0.05, ledMaterial), 0.15, 0.075, -0.03)
      for (let i = 0; i < 5; i++) part(box(0.36, 0.025, 0.04, dark), 0, 0.165, 0.1 + i * 0.09)
      batchParts(psu)
      vent(0.94, 3, 0.62)
    } else if (height === 1) {
      vent(-1.07, 9, 0.105)
      vent(0.43, 9, 0.105)
      for (let i = 0; i < 4; i++) {
        const x = -0.27 + i * 0.18
        back(box(0.13, 0.092, 0.04, dark), x, 0)
        const light = box(0.04, 0.035, 0.02, ledMaterial)
        back(light, x + 0.04, 0.042, 0.02)
        leds.push(light)
      }
    } else if (item.kind === 'storage') {
      for (const sign of [-1, 1]) socket(sign * 0.95, 0)
      vent(-0.68, 18, 0.25)
    } else {
      // A serial plate with a striped barcode and two mounting screws.
      back(box(1.36, 0.28, 0.045, lid), 0, 0)
      for (const sign of [-1, 1]) back(box(0.06, 0.06, 0.03, dark), sign * 0.59, 0, 0.025)
      let x = -0.49
      for (const width of [1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 1, 2]) {
        back(box(width * 0.026, 0.17, 0.022, recess), x, 0, 0.027)
        x += width * 0.026 + 0.031
      }
      vent(-1.07, 4, 0.21)
      vent(0.83, 4, 0.21)
    }

    // Runners and a row of cooling slots are visible in profile.
    for (const sign of [-1, 1]) {
      const x = sign * (WIDTH / 2 - 0.019)
      const rail = box(0.017, 0.04, 1.58, trim)
      rail.position.set(x, -h / 2 + 0.076, 0)
      group.add(rail)
      if (height > 1) {
        for (let slot = 0; slot < 7; slot++) {
          const slit = box(0.018, h * 0.37, 0.045, recess)
          slit.position.set(x, 0.04, -0.72 + slot * 0.094)
          group.add(slit)
        }
      }
    }

    batchParts(classic)
    batchParts(modern)
    batchParts(group)
    rack.add(group)
    units.set(item.id, group)
  }

  batchParts(original)
  batchParts(industrial)

  const flex: (() => void)[] = []
  // The cable runs stay off the clickable unit layer.
  if (patchY !== undefined && switchY !== undefined) {
    // The rear looms are part of the industrial frame. The guide can
    // independently show or hide the two patch leads on the front.
    for (const [a, b, rear] of [
      [portX(1), portX(4), false], [portX(10), portX(14), false],
      [-0.27, 0.09, true], [0.27, -0.09, true],
    ] as const) {
      const parent = rear ? industrial : cables
      const sign = rear ? -1 : 1
      const from = patchY - (rear ? 0 : 0.015)
      const to = switchY - (rear ? 0 : 0.015)
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(a, from, sign * 0.91),
        new THREE.Vector3(a, from, sign * 1.09),
        new THREE.Vector3(a + (rear ? a : 0.05), from - 0.25, sign * 1.24),
        new THREE.Vector3((a + b) / 2, to - (rear ? 0.19 : 0.075), sign * 1.21),
        new THREE.Vector3(b, to - 0.05, sign * 1.1),
        new THREE.Vector3(b, to, sign * 0.91),
      ])
      for (const [x, y] of [[a, from], [b, to]]) {
        const plug = box(0.078, 0.07, 0.11, trim)
        plug.position.set(x, y, sign * 0.97)
        parent.add(plug)
        const socket = sockets[y === from ? 0 : 1]
        flex.push(() => { plug.position.z = sign * 0.97 + socket.position.z })
      }
      // Bend the cable between the moving sockets, keeping each plug straight.
      const tube = new THREE.TubeGeometry(path, 32, 0.027, 8)
      const vertices = tube.attributes.position
      const rest = vertices.clone()
      flex.push(() => {
        for (let i = 0; i < vertices.count; i++) {
          const t = THREE.MathUtils.smoothstep(tube.attributes.uv.getX(i), 0, 1)
          const offset = THREE.MathUtils.lerp(sockets[0].position.z, sockets[1].position.z, t)
          vertices.setZ(i, rest.getZ(i) + offset)
        }
        vertices.needsUpdate = true
        tube.computeVertexNormals()
        tube.computeBoundingSphere()
      })
      parent.add(new THREE.Mesh(tube, steel))
    }
  }
  const shadows = (on: boolean) => {
    for (const [material, map] of [[face, faceMap], [lid, lidMap]] as const) {
      if (on === !!material.map) continue
      material.map = on ? map : null
      material.needsUpdate = true
    }
  }
  const disposeMaps = () => {
    faceMap.dispose()
    lidMap.dispose()
  }
  const syncParts = () => {
    for (const [id, parts] of details) {
      for (const part of parts) part.position.z = units.get(id)!.position.z
    }
    for (const bend of flex) bend()
  }
  return { rack, psu, units, cases, syncParts, leds, height: rackHeight, original, industrial, cables, cursor, shadows, disposeMaps }
}
