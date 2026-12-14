// PROTOTYPE (redesign, /lab route). A 3D server rack drawn as ASCII art by
// our own shader on the GPU.
//
// Why a shader: the simple way (three's AsciiEffect) only knows brightness,
// so a slanted edge comes out as a jagged staircase of characters. This
// version also finds the *edges* in the picture and draws them with
// characters that point the right way: | - / \  That keeps the rack clean
// while it turns in real perspective.
//
// Every frame that something changed, it runs three passes:
// 1. Draw the 3D scene into an off-screen picture (a "render target").
// 2. "Cell pass": one shader run per character cell. It looks at every pixel
//    in its cell and works out the average brightness, and whether the cell
//    sits on an edge and which way that edge runs. The answers go into a tiny
//    picture with one pixel per cell.
// 3. "Display pass": for each pixel on screen, find its cell, read the answer
//    and copy the matching character out of a strip of pre-drawn characters
//    (the "glyph atlas").
//
// Everything is measured in real device pixels, not CSS pixels. On a screen
// at 125% or 150% a CSS pixel isn't a whole number of device pixels, and
// characters copied onto half pixels come out soft.

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import * as THREE from 'three'
import { buildRack, DEPTH, WIDTH } from './rack3d'
import { sections } from './sections'

const CELL_W = 6 // one character cell, in CSS pixels (rounded to device pixels)
const CELL_H = 12 // twice as tall as wide, like a monospace character
const RAMP = ' .:-+*#%@' // characters from dark to bright
const EDGES = '|\\-/' // edge characters, in the order the cell pass numbers them
const EDGE_THRESHOLD = 0.4 // how sharp a change in brightness counts as an edge
const EDGE_VOTES = 0.2 // share of a cell's pixels that must agree on an edge
const FILL = 0.66 // how much of the panel's height the rack takes up
// Resting angle, and how far the mouse may turn it. The edge characters look
// best between front-on and a three-quarter view, so the range stays there.
const BASE_YAW = -0.3 // turned a little to show the right side
const YAW_RANGE = 0.25 // mouse left/right: from about -0.55 to -0.05
const BASE_PITCH = 0.14 // looking down a little, to show the tops
const PITCH_RANGE = 0.1
const FRAME_MS = 1000 / 60
const INK = new THREE.Color(0xe9e9e6)
const PAPER = new THREE.Color(0x0e0e0d)

type Props = {
  base: string // the page's path, e.g. /lab: section links go under it
  activeId?: string
  reducedMotion: boolean
}

export function RackScene({ base, activeId, reducedMotion }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const labelRefs = useRef(new Map<string, HTMLAnchorElement>())
  const focusRef = useRef<HTMLDivElement>(null)
  // Which section the mouse (or keyboard focus) is on. A ref, not state:
  // the animation loop reads it every frame and React needn't re-render.
  const hoveredRef = useRef<string | null>(null)
  const activeRef = useRef(activeId)
  useEffect(() => {
    activeRef.current = activeId
  }, [activeId])
  // Bumped when the GPU drops our drawing context (see below): changing it
  // re-runs the effect, which builds everything again from scratch.
  const [generation, setGeneration] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // --- The 3D scene ---------------------------------------------------------
    const scene = new THREE.Scene()
    scene.add(new THREE.AmbientLight(0xffffff, 0.22))
    const key = new THREE.DirectionalLight(0xffffff, 4.5)
    key.position.set(-1.5, 3, 8)
    scene.add(key)
    // A light that follows the mouse, so the shading shifts as you move.
    const torch = new THREE.PointLight(0xffffff, 2.5, 12)
    torch.position.set(0, 0, 4)
    scene.add(torch)

    const { rack, units, leds, height: rackHeight } = buildRack()
    rack.rotation.set(BASE_PITCH, BASE_YAW, 0)
    scene.add(rack)

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
    // Far enough back that the rack fills FILL of the height.
    const distance = rackHeight / 2 / (Math.tan(THREE.MathUtils.degToRad(14)) * FILL)
    camera.position.set(0.45, 0, distance)
    camera.lookAt(0.45, 0, 0)

    // --- Renderer -------------------------------------------------------------
    const renderer = new THREE.WebGLRenderer()
    renderer.domElement.className = 'absolute top-0 left-0'
    renderer.domElement.setAttribute('aria-hidden', 'true')
    container.prepend(renderer.domElement)

    // If the GPU resets (a laptop waking from sleep, a driver update), the
    // browser takes the drawing context away and the canvas goes blank.
    // preventDefault() asks for it back; when it returns, rebuild everything.
    const onContextLost = (event: Event) => event.preventDefault()
    const onContextRestored = () => setGeneration((g) => g + 1)
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored)

    // --- Render targets -------------------------------------------------------
    // Pass 1 draws the scene into this.
    const sceneTarget = new THREE.WebGLRenderTarget(1, 1)
    // For the outline: the highlighted unit alone, in plain white on black.
    // Its edges are the unit's outline. ("Mask" = a picture marking an area.)
    const maskTarget = new THREE.WebGLRenderTarget(1, 1)
    const maskMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const MASK_LAYER = 1 // three.js "layers" let a camera see only some objects
    // Pass 2 writes one pixel per cell. There are two, used in turn ("ping-
    // pong"): each frame reads last frame's answers from one and writes new
    // ones into the other. That's how a cell remembers what it showed.
    const cellOptions = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }
    let cellsRead = new THREE.WebGLRenderTarget(1, 1, cellOptions)
    let cellsWrite = new THREE.WebGLRenderTarget(1, 1, cellOptions)

    // A full-screen rectangle, to run a shader over every pixel of a target.
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const fullScreen = (material: THREE.ShaderMaterial) => {
      const quadScene = new THREE.Scene()
      quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material))
      return quadScene
    }
    const vertexShader = /* glsl */ `
      void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
    `

    // --- Pass 2: the cell pass ------------------------------------------------
    const cellMaterial = new THREE.ShaderMaterial({
      // The cell size in device pixels. GLSL loops need fixed bounds, so these
      // are baked in as "defines" and the shader is rebuilt if they change.
      defines: { CELL_PX_W: 6, CELL_PX_H: 12 },
      uniforms: {
        tScene: { value: sceneTarget.texture },
        tPrevious: { value: cellsRead.texture },
        tMask: { value: maskTarget.texture },
        useMask: { value: 0 },
        sceneSize: { value: new THREE.Vector2() },
        edgeThreshold: { value: EDGE_THRESHOLD },
        minVotes: { value: 0 },
        brightnessStep: { value: 1 / (RAMP.length - 1) },
      },
      vertexShader,
      fragmentShader: /* glsl */ `
        uniform sampler2D tScene;
        uniform sampler2D tPrevious;
        uniform sampler2D tMask;
        uniform float useMask;
        uniform vec2 sceneSize;
        uniform float edgeThreshold;
        uniform float minVotes;
        uniform float brightnessStep;
        const float PI = 3.14159265;

        // Brightness of one pixel of the scene, 0 to 1. The pow() turns the
        // render target's "linear" light values into what the eye sees.
        float lum(vec2 px) {
          vec3 c = texture2D(tScene, (px + 0.5) / sceneSize).rgb;
          return pow(dot(c, vec3(0.299, 0.587, 0.114)), 1.0 / 2.2);
        }

        float maskAt(vec2 px) {
          return texture2D(tMask, (px + 0.5) / sceneSize).r;
        }

        // Rounds the direction of a change to one of four edge directions:
        // 0 = |, 1 = \\, 2 = -, 3 = /  (the edge runs at right angles to it).
        float edgeBin(float gx, float gy) {
          float a = atan(gy, gx);
          if (a < 0.0) a += PI;
          return mod(floor(a / (PI / 4.0) + 0.5), 4.0);
        }

        void main() {
          // This target is one pixel per cell, so the pixel position IS the cell.
          vec2 cell = floor(gl_FragCoord.xy);
          vec2 origin = cell * vec2(CELL_PX_W, CELL_PX_H);
          float sum = 0.0;
          vec4 votes = vec4(0.0); // one count per edge direction: | \\ - /
          vec4 maskVotes = vec4(0.0); // the same, for the outline

          for (int y = 0; y < CELL_PX_H; y++) {
            for (int x = 0; x < CELL_PX_W; x++) {
              vec2 p = origin + vec2(float(x), float(y));
              sum += lum(p);

              // Sobel filter: compare the pixels left vs right (gx) and
              // above vs below (gy) to find how fast brightness changes, and
              // in which direction.
              float tl = lum(p + vec2(-1.0, 1.0)), t = lum(p + vec2(0.0, 1.0)), tr = lum(p + vec2(1.0, 1.0));
              float ml = lum(p + vec2(-1.0, 0.0)), mr = lum(p + vec2(1.0, 0.0));
              float bl = lum(p + vec2(-1.0, -1.0)), b = lum(p + vec2(0.0, -1.0)), br = lum(p + vec2(1.0, -1.0));
              float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
              float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);

              if (length(vec2(gx, gy)) > edgeThreshold) {
                float bin = edgeBin(gx, gy);
                votes += vec4(bin == 0.0, bin == 1.0, bin == 2.0, bin == 3.0);
              }

              // The same Sobel filter on the mask finds the unit's outline.
              if (useMask > 0.5) {
                float mtl = maskAt(p + vec2(-1.0, 1.0)), mt = maskAt(p + vec2(0.0, 1.0)), mtr = maskAt(p + vec2(1.0, 1.0));
                float mml = maskAt(p + vec2(-1.0, 0.0)), mmr = maskAt(p + vec2(1.0, 0.0));
                float mbl = maskAt(p + vec2(-1.0, -1.0)), mb = maskAt(p + vec2(0.0, -1.0)), mbr = maskAt(p + vec2(1.0, -1.0));
                float mgx = (mtr + 2.0 * mmr + mbr) - (mtl + 2.0 * mml + mbl);
                float mgy = (mtl + 2.0 * mt + mtr) - (mbl + 2.0 * mb + mbr);
                if (length(vec2(mgx, mgy)) > 0.5) {
                  float bin = edgeBin(mgx, mgy);
                  maskVotes += vec4(bin == 0.0, bin == 1.0, bin == 2.0, bin == 3.0);
                }
              }
            }
          }
          float brightness = sum / float(CELL_PX_W * CELL_PX_H);

          // What this cell showed last frame.
          vec4 previous = texture2D(tPrevious, (cell + 0.5) / vec2(textureSize(tPrevious, 0)));
          float prevBrightness = previous.r;
          float prevEdge = floor(previous.g * 4.0 + 0.5);

          // Hysteresis: only change when the evidence is clearly different, so
          // cells near a tipping point don't flicker between two characters.
          // Brightness: keep the old value unless it moved most of a step.
          if (abs(brightness - prevBrightness) < brightnessStep * 0.6) {
            brightness = prevBrightness;
          }
          // Edges: a new edge needs a full vote; an edge already showing stays
          // while it keeps at least half of that.
          float best = max(max(votes.x, votes.y), max(votes.z, votes.w));
          float edge = 0.0; // 0 = no edge, 1-4 = | \\ - /
          if (best >= minVotes) {
            edge = best == votes.x ? 1.0 : best == votes.y ? 2.0 : best == votes.z ? 3.0 : 4.0;
          }
          if (prevEdge > 0.0 && edge != prevEdge) {
            float stillThere = votes[int(prevEdge) - 1];
            if (stillThere >= minVotes * 0.5) edge = prevEdge;
          }

          // Cells on the outline always show its edge, at full strength.
          float outline = 0.0;
          float bestMask = max(max(maskVotes.x, maskVotes.y), max(maskVotes.z, maskVotes.w));
          if (bestMask >= minVotes * 0.5) {
            outline = 1.0;
            edge = bestMask == maskVotes.x ? 1.0 : bestMask == maskVotes.y ? 2.0 : bestMask == maskVotes.z ? 3.0 : 4.0;
          }

          gl_FragColor = vec4(brightness, edge / 4.0, outline, 1.0);
        }
      `,
    })

    // --- Pass 3: the display pass ---------------------------------------------
    const displayMaterial = new THREE.ShaderMaterial({
      defines: { CELL_PX_W: 6, CELL_PX_H: 12, EDGE_STRENGTH: '0.72' },
      uniforms: {
        tCells: { value: cellsWrite.texture },
        cellCount: { value: new THREE.Vector2() },
        tGlyphs: { value: null },
        glyphCount: { value: RAMP.length + EDGES.length },
        rampCount: { value: RAMP.length },
        ink: { value: INK },
        paper: { value: PAPER },
      },
      vertexShader,
      fragmentShader: /* glsl */ `
        uniform sampler2D tCells;
        uniform vec2 cellCount;
        uniform sampler2D tGlyphs;
        uniform float glyphCount;
        uniform float rampCount;
        uniform vec3 ink;
        uniform vec3 paper;

        void main() {
          vec2 size = vec2(CELL_PX_W, CELL_PX_H);
          vec2 cell = floor(gl_FragCoord.xy / size);
          // Which device pixel inside the cell this is. Cells are whole
          // pixels, so this lands exactly on one pixel of the glyph.
          vec2 inCell = (floor(mod(gl_FragCoord.xy, size)) + 0.5) / size;

          vec4 data = texture2D(tCells, (cell + 0.5) / cellCount);
          float edge = floor(data.g * 4.0 + 0.5);
          // Edge characters sit after the brightness ramp in the atlas.
          float index = edge > 0.0
            ? rampCount - 1.0 + edge
            : floor(data.r * (rampCount - 1.0) + 0.5);

          float shape = texture2D(tGlyphs, vec2((index + inCell.x) / glyphCount, inCell.y)).a;
          // Characters in dark areas are drawn dimmer too, so shadows recede
          // and the bright faces and the edge lines stand out.
          // Regular edges are drawn a little softer than full ink, so an
          // outline (the only thing at full strength) stands out on its own,
          // without the rest of the rack having to change.
          float strength = edge > 0.0 ? EDGE_STRENGTH : 0.3 + 0.7 * data.r;
          if (data.b > 0.5) strength = 1.0;
          gl_FragColor = vec4(mix(paper, ink * strength, shape), 1.0);
        }
      `,
    })

    const cellScene = fullScreen(cellMaterial)
    const displayScene = fullScreen(displayMaterial)

    // --- Sizing ---------------------------------------------------------------
    // All in device pixels. The scene is drawn a little larger than the
    // panel, rounded up to whole cells; the extra falls off the top edge.
    let ratio = 0 // device pixels per CSS pixel; 0 = not set up yet
    let cellW = CELL_W
    let cellH = CELL_H
    let fullW = 1 // scene picture size, in device pixels
    let fullH = 1
    let glyphs: THREE.Texture | null = null
    let needsDraw = true

    // The rack is drawn in the same font as the page around it.
    const fontFamily = getComputedStyle(container).fontFamily
    const buildGlyphs = () => {
      glyphs?.dispose()
      glyphs = makeGlyphAtlas(RAMP + EDGES, cellW, cellH, fontFamily)
      displayMaterial.uniforms.tGlyphs.value = glyphs
      needsDraw = true
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = container
      if (w === 0 || h === 0) return // hidden (on phones): nothing to size

      // Browser zoom and moving to another screen change the pixel ratio.
      // When it changes, rebuild what depends on it: the cell size in device
      // pixels (whole pixels only), the shaders' loops and the glyphs.
      if (window.devicePixelRatio !== ratio) {
        ratio = window.devicePixelRatio
        cellW = Math.max(1, Math.round(CELL_W * ratio))
        cellH = Math.max(2, Math.round(CELL_H * ratio))
        for (const material of [cellMaterial, displayMaterial]) {
          material.defines = { ...material.defines, CELL_PX_W: cellW, CELL_PX_H: cellH }
          material.needsUpdate = true // recompile with the new numbers
        }
        cellMaterial.uniforms.minVotes.value = cellW * cellH * EDGE_VOTES
        renderer.setPixelRatio(ratio)
        buildGlyphs()
      }

      renderer.setSize(w, h)
      const cols = Math.ceil(renderer.domElement.width / cellW)
      const rows = Math.ceil(renderer.domElement.height / cellH)
      fullW = cols * cellW
      fullH = rows * cellH
      sceneTarget.setSize(fullW, fullH)
      maskTarget.setSize(fullW, fullH)
      cellsRead.setSize(cols, rows)
      cellsWrite.setSize(cols, rows)
      cellMaterial.uniforms.sceneSize.value.set(fullW, fullH)
      displayMaterial.uniforms.cellCount.value.set(cols, rows)
      camera.aspect = fullW / fullH
      camera.updateProjectionMatrix()
      needsDraw = true
    }
    resize()
    // Resize on the next frame, not inside the observer's callback: changing
    // sizes inside it can trigger a "ResizeObserver loop" warning.
    const sizes = new ResizeObserver(() => requestAnimationFrame(resize))
    sizes.observe(container)
    // A pixel-ratio change without a size change (dragging the window to
    // another screen) doesn't trigger the ResizeObserver, so listen for it too.
    let ratioQuery = window.matchMedia(`(resolution: ${ratio}dppx)`)
    const onRatioChange = () => {
      resize()
      ratioQuery.removeEventListener('change', onRatioChange)
      ratioQuery = window.matchMedia(`(resolution: ${ratio}dppx)`)
      ratioQuery.addEventListener('change', onRatioChange)
    }
    ratioQuery.addEventListener('change', onRatioChange)

    // A web font may still be downloading, and a canvas doesn't wait for it:
    // the first atlas may use a fallback font. Ask the browser to load ours,
    // then draw the atlas again.
    let disposed = false
    document.fonts.load(`12px ${fontFamily}`, RAMP + EDGES).then(() => {
      if (!disposed) buildGlyphs()
    })

    // Only draw while the rack is on screen.
    let onScreen = true
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      needsDraw = true
    })
    visibility.observe(container)

    // --- Mouse ----------------------------------------------------------------
    const pointer = new THREE.Vector2(0, 0) // -1 to 1 across the panel
    const pickPoint = new THREE.Vector2() // the same point, in the scene's terms
    const raycaster = new THREE.Raycaster()
    const unitGroups = [...units.values()]

    const pick = (): string | null => {
      raycaster.setFromCamera(pickPoint, camera)
      const hit = raycaster.intersectObjects(unitGroups, true)[0]
      let obj: THREE.Object3D | null = hit?.object ?? null
      while (obj && !obj.userData.section) obj = obj.parent
      return obj?.userData.section ?? null
    }
    const onMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      pointer.set((x / rect.width) * 2 - 1, -((y / rect.height) * 2 - 1))
      // The scene picture is taller than the panel (extra at the top), so
      // measure from the bottom edge, in device pixels.
      pickPoint.set(((x * ratio) / fullW) * 2 - 1, (((rect.height - y) * ratio) / fullH) * 2 - 1)
      if ((event.target as Element).closest('.rack-label')) return
      hoveredRef.current = pick()
      container.style.cursor = hoveredRef.current ? 'pointer' : 'default'
    }
    const onLeave = () => {
      pointer.set(0, 0)
      hoveredRef.current = null
    }
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest('.rack-label')) return // the link handles it
      const id = pick()
      if (id) navigate(`${base}/${id}`)
    }
    container.addEventListener('pointermove', onMove)
    container.addEventListener('pointerleave', onLeave)
    container.addEventListener('click', onClick)

    // --- Animation loop -------------------------------------------------------
    // The loop runs every frame but only draws when something changed: the
    // rack still turning, a status light blinking, hover, or a resize. A
    // still rack costs next to nothing.
    let last = 0
    let raf = 0
    let lastLit = ''
    const corner = new THREE.Vector3()

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (!onScreen || container.clientWidth === 0 || !glyphs) return
      if (now - last < FRAME_MS) return

      // Outline the hovered and the open unit: put their meshes on the mask
      // layer, so the mask picture shows just them.
      const lit = `${hoveredRef.current}|${activeRef.current}`
      if (lit !== lastLit) {
        lastLit = lit
        needsDraw = true
        let anyOutlined = false
        for (const [id, group] of units) {
          const on = id === hoveredRef.current || id === activeRef.current
          group.traverse((obj) => {
            if (on) obj.layers.enable(MASK_LAYER)
            else obj.layers.disable(MASK_LAYER)
          })
          if (on) anyOutlined = true
        }
        cellMaterial.uniforms.useMask.value = anyOutlined ? 1 : 0
      }

      if (!reducedMotion) {
        // Ease toward the mouse instead of snapping to it.
        const yaw = BASE_YAW + pointer.x * YAW_RANGE
        const pitch = BASE_PITCH - pointer.y * PITCH_RANGE
        const dYaw = yaw - rack.rotation.y
        const dPitch = pitch - rack.rotation.x
        if (Math.abs(dYaw) > 0.0005 || Math.abs(dPitch) > 0.0005) {
          rack.rotation.y += dYaw * 0.08
          rack.rotation.x += dPitch * 0.08
          torch.position.set(pointer.x * 4, pointer.y * 3, 4)
          needsDraw = true
        }
        // Blink the status lights, each at its own pace.
        leds.forEach((led, i) => {
          const visible = Math.sin(now / (180 + i * 37) + i) > -0.3
          if (led.visible !== visible) {
            led.visible = visible
            needsDraw = true
          }
        })
      }

      if (!needsDraw) return
      last = now
      needsDraw = false

      renderer.setRenderTarget(sceneTarget)
      renderer.render(scene, camera)
      if (cellMaterial.uniforms.useMask.value) {
        // Draw only the mask layer, everything in plain white.
        camera.layers.set(MASK_LAYER)
        scene.overrideMaterial = maskMaterial
        renderer.setRenderTarget(maskTarget)
        renderer.render(scene, camera)
        scene.overrideMaterial = null
        camera.layers.set(0)
      }
      // Swap the two cell targets: last frame's answers become "previous".
      ;[cellsRead, cellsWrite] = [cellsWrite, cellsRead]
      cellMaterial.uniforms.tPrevious.value = cellsRead.texture
      displayMaterial.uniforms.tCells.value = cellsWrite.texture
      renderer.setRenderTarget(cellsWrite)
      renderer.render(cellScene, quadCamera)
      renderer.setRenderTarget(null)
      renderer.render(displayScene, quadCamera)

      // Where a point on the rack lands on the panel, in CSS pixels. Points
      // are measured in the (taller) scene picture, then moved up by the part
      // cut off the top.
      const cutTop = fullH - renderer.domElement.height
      const toScreen = (group: THREE.Object3D, x: number, y: number, z: number) => {
        corner.set(x, y, z)
        group.localToWorld(corner).project(camera)
        return {
          x: ((corner.x * 0.5 + 0.5) * fullW) / ratio,
          y: ((-corner.y * 0.5 + 0.5) * fullH - cutTop) / ratio,
        }
      }

      // Move each label just past the rack's right-hand side.
      for (const [id, group] of units) {
        const label = labelRefs.current.get(id)
        if (!label) continue
        const x = Math.max(
          toScreen(group, WIDTH / 2, 0, DEPTH / 2).x,
          toScreen(group, WIDTH / 2, 0, -DEPTH / 2).x,
        )
        const y = toScreen(group, WIDTH / 2, 0, DEPTH / 2).y
        label.style.transform = `translate(${x + 12}px, ${y}px) translateY(-50%)`
        label.dataset.on = String(id === hoveredRef.current || id === activeRef.current)
      }

      // Corner brackets around the hovered unit's faceplate.
      const focus = focusRef.current
      const hovered = hoveredRef.current && units.get(hoveredRef.current)
      if (focus) {
        if (hovered) {
          const half = hovered.userData.height / 2
          const points = [
            toScreen(hovered, -WIDTH / 2, half, DEPTH / 2),
            toScreen(hovered, WIDTH / 2, half, DEPTH / 2),
            toScreen(hovered, -WIDTH / 2, -half, DEPTH / 2),
            toScreen(hovered, WIDTH / 2, -half, DEPTH / 2),
          ]
          const left = Math.min(...points.map((p) => p.x)) - 6
          const right = Math.max(...points.map((p) => p.x)) + 6
          const topEdge = Math.min(...points.map((p) => p.y)) - 5
          const bottom = Math.max(...points.map((p) => p.y)) + 5
          focus.style.transform = `translate(${left}px, ${topEdge}px)`
          focus.style.width = `${right - left}px`
          focus.style.height = `${bottom - topEdge}px`
          focus.hidden = false
        } else {
          focus.hidden = true
        }
      }
    }
    raf = requestAnimationFrame(tick)

    // Cleanup when the component goes away: stop the loop, drop listeners,
    // free the GPU memory three.js was holding.
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      sizes.disconnect()
      visibility.disconnect()
      ratioQuery.removeEventListener('change', onRatioChange)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerleave', onLeave)
      container.removeEventListener('click', onClick)
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored)
      rack.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          for (const material of [obj.material].flat()) material.dispose()
        }
      })
      sceneTarget.dispose()
      maskTarget.dispose()
      maskMaterial.dispose()
      cellsRead.dispose()
      cellsWrite.dispose()
      cellMaterial.dispose()
      displayMaterial.dispose()
      glyphs?.dispose()
      renderer.dispose()
      // Hand the WebGL context back now: browsers allow only a few at once.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [navigate, base, reducedMotion, generation])

  return (
    <div ref={containerRef} className="relative overflow-hidden border-l border-line select-none max-md:hidden">
      {/* The canvas gets inserted here, before the overlay. */}
      <div ref={focusRef} className="rack-focus pointer-events-none absolute top-0 left-0" hidden />
      <nav className="pointer-events-none absolute inset-0" aria-label="Rack">
        {sections.map((section) => (
          <Link
            key={section.id}
            to={`${base}/${section.id}`}
            // "rack-label" is only a marker the mouse code looks for; data-on
            // is set by the animation loop when the unit is lit.
            className="rack-label pointer-events-auto absolute top-0 left-0 bg-paper px-1.5 text-[11px] tracking-[0.1em] whitespace-nowrap text-dim no-underline data-[on=true]:bg-ink data-[on=true]:text-paper"
            ref={(el) => {
              if (el) labelRefs.current.set(section.id, el)
              else labelRefs.current.delete(section.id)
            }}
            // Keyboard focus highlights the unit just like the mouse does.
            onFocus={() => (hoveredRef.current = section.id)}
            onBlur={() => (hoveredRef.current = null)}
            onPointerEnter={() => (hoveredRef.current = section.id)}
            onPointerLeave={() => (hoveredRef.current = null)}
          >
            -- {section.title.toUpperCase()}
          </Link>
        ))}
      </nav>
    </div>
  )
}

// Draws each character into a strip, side by side, at exactly the size of one
// cell in device pixels, so the shader can copy them over pixel for pixel and
// they stay crisp.
function makeGlyphAtlas(chars: string, w: number, h: number, fontFamily: string) {
  const canvas = document.createElement('canvas')
  canvas.width = w * chars.length
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  // Pick the font size whose characters are exactly one cell wide. Fonts
  // differ (most are 0.6 times their size, some wider), so measure one.
  ctx.font = `100px ${fontFamily}`
  const size = (100 * w) / ctx.measureText('@').width
  ctx.font = `${size}px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ;[...chars].forEach((char, i) => ctx.fillText(char, i * w + w / 2, h / 2))
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  // Copy pixels exactly: no blending between neighbours, no smaller copies.
  texture.minFilter = THREE.NearestFilter
  texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  return texture
}
