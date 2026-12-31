// A 3D server rack drawn as ASCII art by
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
// Glyphs are measured in real device pixels, not CSS pixels. On a screen
// at 125% or 150% a CSS pixel isn't a whole number of device pixels, and
// characters copied onto half pixels come out soft.

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import * as THREE from 'three'
import { buildRack, DEPTH, WIDTH } from './rack3d'
import { drawerMotion, rackMotion } from './rackMotion'
import { RackPrint, type RackFrame } from './RackPrint'
import { readRows } from './readRows'
import { rackInput } from './rackInput'
import { densities, type RackOptions } from './rackOptions'
import { sections } from './sections'

const RAMP = ' .:;=+*#%@' // characters from dark to bright
const EDGES = '|\\-/' // edge characters, in the order the cell pass numbers them
// Connection bits ordered left, right, up, down. A single arm extends
// through the cell so short runs don't end in a half-length stroke.
const JOINS = ' ───│┘└┴│┐┌┬│┤├┼'
const CANDIDATES = ' .:;!il|+~=rxovz*%#MW8B@'
const EDGE_THRESHOLD = 0.4 // how sharp a change in brightness counts as an edge
const EDGE_VOTES = 0.2 // share of a cell's pixels that must agree on an edge
const FILL = 0.61 // how much of the panel's height the rack takes up
const BASE_PITCH = 0.14 // fixed elevation, even when viewed from behind
// Fixed sampling density keeps the edge detector independent of display DPI.
const SAMPLE_W = 4
const SAMPLE_H = 8
const INK = new THREE.Color(0xe9e9e6).convertLinearToSRGB()
const PAPER = new THREE.Color(0x0e0e0d).convertLinearToSRGB()

type Props = {
  activeId?: string
  mobile: boolean
  reducedMotion: boolean
  stage: number
  options: RackOptions
  hovered: string | null
  onHover: (id: string | null) => void
  dismiss: () => void
}

export function RackScene({ options, mobile, activeId, reducedMotion, stage, hovered, onHover, dismiss }: Props) {
  const capture = useRef<() => RackFrame | undefined>(() => undefined)
  const ejectUntil = useRef(0)
  const printing = useRef(false)
  const [rear, setRear] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const labelRefs = useRef(new Map<string, HTMLAnchorElement>())
  const controls = useRef<HTMLDivElement>(null)
  const navigation = useRef<HTMLElement>(null)
  const rotate = useRef<(direction: number) => void>(() => {})
  const [away, setAway] = useState(false)
  // Remember a successful interaction for this tab, even when
  // effects are toggled. The hint also works without storage.
  const [showTip, setShowTip] = useState(() => {
    try {
      return !sessionStorage.getItem('rack-explored')
    } catch {
      return true
    }
  })
  useEffect(() => {
    if (showTip) return
    try {
      sessionStorage.setItem('rack-explored', '1')
    } catch {
      // Storage is optional.
    }
  }, [showTip])
  const focusRef = useRef<HTMLDivElement>(null)
  const wake = useRef<() => void>(() => {})
  const hoveredRef = useRef(hovered)
  const stageRef = useRef(stage)
  const optionsRef = useRef(options)
  useEffect(() => {
    hoveredRef.current = hovered
    stageRef.current = stage
    optionsRef.current = options
    wake.current()
  }, [hovered, stage, options])
  const hoverUnit = useEffectEvent((id: string | null) => {
    if (hoveredRef.current !== id) onHover(id)
    hoveredRef.current = id
  })
  const dismissWindow = useEffectEvent(dismiss)
  const activeRef = useRef(activeId)
  useEffect(() => {
    activeRef.current = activeId
    wake.current()
  }, [activeId])
  // Bumped when the GPU drops our drawing context (see below): changing it
  // re-runs the effect, which builds everything again from scratch.
  const [generation, setGeneration] = useState(0)
  const navigate = useNavigate()
  // Router navigation can change identity on each URL change. Keep the
  // renderer and its motion history alive across section changes.
  const openSection = useEffectEvent((id: string) => navigate(`/${id}`))

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // --- The 3D scene ---------------------------------------------------------
    const scene = new THREE.Scene()
    scene.add(new THREE.AmbientLight(0xffffff, 0.32))
    const key = new THREE.DirectionalLight(0xffffff, 4.5)
    key.position.set(-3, 4, 8)
    const rim = new THREE.DirectionalLight(0xffffff, 1.1)
    rim.position.set(4, 2, -3)
    scene.add(rim)
    scene.add(key)
    // A light that follows the mouse, so the shading shifts as you move.
    const torch = new THREE.PointLight(0xffffff, 2.5, 12)
    torch.position.set(0, 0, 4)
    scene.add(torch)

    const model = buildRack()
    const { rack, units, leds, height: rackHeight } = model
    const chassis = new THREE.Box3().setFromObject(rack)
    // Include extended drawers and patch leads in the ASCII pass.
    chassis.min.z -= 0.6
    chassis.max.z += DEPTH * 0.5
    const motion = rackMotion(reducedMotion, !!activeRef.current)
    const drawers = Array.from(units, ([id, group]) => ({ id, group, slide: drawerMotion(reducedMotion) }))
    rack.rotation.set(BASE_PITCH, motion.yaw, 0)
    scene.add(rack)

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
    // Far enough back that the rack fills FILL of the height.
    const distance = rackHeight / 2 / (Math.tan(THREE.MathUtils.degToRad(14)) * FILL)
    const center = mobile ? 0 : 0.45
    camera.position.set(center, 0, distance)
    camera.lookAt(center, 0, 0)

    // --- Renderer -------------------------------------------------------------
    const renderer = new THREE.WebGLRenderer()
    renderer.domElement.className =
      'absolute top-0 left-0 motion-safe:transition-opacity duration-300 ease-in-out'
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
    const cellOptions = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }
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
      defines: { CELL_PX_W: SAMPLE_W, CELL_PX_H: SAMPLE_H },
      uniforms: {
        tScene: { value: sceneTarget.texture },
        tPrevious: { value: cellsRead.texture },
        tMask: { value: maskTarget.texture },
        useMask: { value: 0 },
        sceneSize: { value: new THREE.Vector2() },
        edgeThreshold: { value: EDGE_THRESHOLD },
        minVotes: { value: SAMPLE_W * SAMPLE_H * EDGE_VOTES },
        enhanced: { value: false },
        frameOnly: { value: false },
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
        uniform bool enhanced;
        uniform bool frameOnly;


        // Brightness of one pixel of the scene, 0 to 1. The pow() turns the
        // render target's "linear" light values into what the eye sees.
        float lum(vec2 px) {
          // The model is monochrome and each sample is an exact texel.
          return pow(texelFetch(tScene, ivec2(px), 0).r, 1.0 / 2.2);
        }

        float maskAt(vec2 px) {
          return texture2D(tMask, (px + 0.5) / sceneSize).r;
        }

        // Rounds the direction of a change to one of four edge directions:
        // 0 = |, 1 = \\, 2 = -, 3 = /  (the edge runs at right angles to it).
        float edgeBin(float gx, float gy) {
          const float slope = 0.41421356; // tan(22.5 degrees)
          if (abs(gy) < abs(gx) * slope) return 0.0;
          if (abs(gx) < abs(gy) * slope) return 2.0;
          return gx * gy > 0.0 ? 1.0 : 3.0;
        }

        void main() {
          // This target is one pixel per cell, so the pixel position IS the cell.
          vec2 cell = floor(gl_FragCoord.xy);
          vec2 origin = cell * vec2(CELL_PX_W, CELL_PX_H);
          float sum = 0.0;
          float frameSamples = 0.0;
          vec4 arms = vec4(0.0);
          vec4 votes = vec4(0.0); // one count per edge direction: | \\ - /
          vec4 maskVotes = vec4(0.0); // the same, for the outline

          for (int y = 0; y < CELL_PX_H; y++) {
            for (int x = 0; x < CELL_PX_W; x++) {
              vec2 p = origin + vec2(float(x), float(y));
              vec3 sampleColor = texelFetch(tScene, ivec2(p), 0).rgb;
              sum += pow(sampleColor.r, 1.0 / 2.2);
              // Structural pixels have a blue tag. Equipment is grayscale.
              frameSamples += step(0.5, sampleColor.b - sampleColor.g);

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
                // Only strokes reaching a cell boundary can join there.
                if (enhanced && bin == 0.0) {
                  if (y >= CELL_PX_H - 2) arms.z++;
                  if (y < 2) arms.w++;
                }
                if (enhanced && bin == 2.0) {
                  if (x == 0) arms.x++;
                  if (x == CELL_PX_W - 1) arms.y++;
                }
                votes += vec4(bin == 0.0, bin == 1.0, bin == 2.0, bin == 3.0);
              }

              // Bilinear filtering averages four mask pixels at each corner.
              // Subtract the pairs to recover Sobel weights in four reads.
              if (useMask > 0.5) {
                float mtl = maskAt(p + vec2(-0.5, 0.5)), mtr = maskAt(p + vec2(0.5, 0.5));
                float mbl = maskAt(p + vec2(-0.5, -0.5)), mbr = maskAt(p + vec2(0.5, -0.5));
                float mgx = 4.0 * (mtr + mbr - mtl - mbl);
                float mgy = 4.0 * (mtl + mtr - mbl - mbr);
                if (length(vec2(mgx, mgy)) > 0.5) {
                  float bin = edgeBin(mgx, mgy);
                  maskVotes += vec4(bin == 0.0, bin == 1.0, bin == 2.0, bin == 3.0);
                }
              }
            }
          }
          float tone = sum / float(CELL_PX_W * CELL_PX_H);
          // Store glyph centers rather than arbitrary previous samples. Values
          // near a boundary have to cross a small dead band to change glyphs.
          float brightness = floor(tone / brightnessStep + 0.5) * brightnessStep;

          // What this cell showed last frame.
          vec4 previous = texture2D(tPrevious, (cell + 0.5) / vec2(textureSize(tPrevious, 0)));
          float prevBrightness = previous.r;
          float prevEdge = mod(floor(previous.g * 255.0 + 0.5), 5.0);

          // Hysteresis: only change when the evidence is clearly different, so
          // cells near a tipping point don't flicker between two characters.
          // Brightness: keep the old value unless it moved most of a step.
          if (abs(tone - prevBrightness) < brightnessStep * 0.68) {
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
          float outline = useMask > 0.5 ? 0.4 * maskAt(origin + vec2(CELL_PX_W, CELL_PX_H) * 0.5) : 0.0;
          float bestMask = max(max(maskVotes.x, maskVotes.y), max(maskVotes.z, maskVotes.w));
          if (bestMask >= minVotes * 0.5) {
            outline = 1.0;
            edge = bestMask == maskVotes.x ? 1.0 : bestMask == maskVotes.y ? 2.0 : bestMask == maskVotes.z ? 3.0 : 4.0;
          }

          // Keep the original direction for hysteresis alongside the junction.
          float join = 0.0;
          // Require roughly a full stroke of coverage to keep joins from
          // bleeding onto equipment where it meets a rail.
          bool allowJoin = enhanced && (!frameOnly || frameSamples >= float(CELL_PX_W));
          if (allowJoin && (edge == 1.0 || edge == 3.0)) {
            vec4 ends = step(vec4(2.0), arms);
            join = dot(ends, vec4(1.0, 2.0, 4.0, 8.0));
            if (dot(ends, vec4(1.0)) < 2.0) join = edge == 1.0 ? 12.0 : 3.0;
          }
          gl_FragColor = vec4(brightness, (edge + 5.0 * join) / 255.0, outline, tone);
        }
      `,
    })

    // --- Pass 3: the display pass ---------------------------------------------
    const displayMaterial = new THREE.ShaderMaterial({
      defines: { EDGE_STRENGTH: '0.78' },
      uniforms: {
        cellSize: { value: new THREE.Vector2() },
        stage: { value: 2 },
        model: { value: sceneTarget.texture },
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
        uniform vec2 cellSize;
        uniform float stage;
        uniform sampler2D model;
        uniform sampler2D tCells;
        uniform vec2 cellCount;
        uniform sampler2D tGlyphs;
        uniform float glyphCount;
        uniform float rampCount;
        uniform vec3 ink;
        uniform vec3 paper;

        void main() {
          vec2 size = cellSize;
          if (stage < 0.5) {
            vec3 color = texture2D(model, gl_FragCoord.xy / (size * cellCount)).rrr;
            gl_FragColor = vec4(max(paper, pow(color, vec3(1.0 / 2.2))), 1.0);
            return;
          }
          vec2 cell = floor(gl_FragCoord.xy / size);
          // Which device pixel inside the cell this is. Cells are whole
          // pixels, so this lands exactly on one pixel of the glyph.
          vec2 inCell = (floor(mod(gl_FragCoord.xy, size)) + 0.5) / size;

          vec4 data = texture2D(tCells, (cell + 0.5) / cellCount);
          float code = floor(data.g * 255.0 + 0.5);
          float edge = mod(code, 5.0);
          float joint = floor(code / 5.0);
          if (edge == 0.0 && (stage < 1.5 || data.r == 0.0)) {
            gl_FragColor = vec4(paper, 1.0);
            return;
          }
          // Edge characters sit after the brightness ramp in the atlas.
          float index = edge > 0.0
            ? rampCount - 1.0 + edge
            : floor(data.r * (rampCount - 1.0) + 0.5);

          if (joint > 0.0) index = rampCount + 4.0 + joint;
          float shape = texture2D(tGlyphs, vec2((index + inCell.x) / glyphCount, inCell.y)).a;
          // Characters in dark areas are drawn dimmer too, so shadows recede
          // and the bright faces and the edge lines stand out.
          // Regular edges are drawn a little softer than full ink, so an
          // outline (the only thing at full strength) stands out on its own,
          // without the rest of the rack having to change.
          // Keep glyph selection stable, but let ink follow coverage continuously.
          float strength = edge > 0.0 ? EDGE_STRENGTH : 0.18 + 0.75 * data.a;
          strength = mix(strength, 1.0, data.b);
          gl_FragColor = vec4(mix(paper, ink * strength, shape), 1.0);
        }
      `,
    })

    const cellScene = fullScreen(cellMaterial)
    const displayScene = fullScreen(displayMaterial)

    // --- Sizing ---------------------------------------------------------------
    // Display dimensions in device pixels. The scene is drawn a little larger than the
    // panel, rounded up to whole cells; the extra falls off the top edge.
    let ratio = 0 // device pixels per CSS pixel; 0 = not set up yet
    let cellW = 1
    let cellH = 2
    let current = optionsRef.current
    const applyModel = () => {
      model.original.visible = !current.industrial
      model.industrial.visible = current.industrial
      model.cables.visible = current.cables
      model.shadows(current.shadows)
      cellMaterial.uniforms.enhanced.value = current.edges !== 'Off'
      cellMaterial.uniforms.frameOnly.value = current.edges === 'Frame'
      if (model.cursor) model.cursor.visible = true
    }
    applyModel()
    let fullW = 1 // scene picture size, in device pixels
    let fullH = 1
    let glyphs: THREE.Texture | null = null
    let needsDraw = true

    // The rack is drawn in the same font as the page around it.
    const fontFamily = getComputedStyle(container).fontFamily
    // Only read the GPU when a visitor asks for a print. cellsWrite holds
    // the last displayed character grid, even when the animation is asleep.
    let ramp = RAMP
    capture.current = () => {
      if (renderer.getContext().isContextLost() || !container.hasAttribute('data-ready')) return
      const { width, height } = cellsWrite
      const pixels = new Uint8Array(width * height * 4)
      renderer.readRenderTargetPixels(cellsWrite, 0, 0, width, height, pixels)
      const outline = stageRef.current === 1
      const rows = readRows(pixels, width, ramp, EDGES, JOINS, outline)
      const angle = (Math.round(rack.rotation.y * 180 / Math.PI) % 360 + 360) % 360
      if (rows.length) return { rows, outline, angle }
    }
    const buildGlyphs = () => {
      glyphs?.dispose()
      ramp = current.extended ? measuredRamp(cellW, cellH, fontFamily) : RAMP
      const chars = ramp + EDGES + JOINS
      glyphs = makeGlyphAtlas(chars, cellW, cellH, fontFamily)
      cellMaterial.uniforms.brightnessStep.value = 1 / (ramp.length - 1)
      displayMaterial.uniforms.rampCount.value = ramp.length
      displayMaterial.uniforms.glyphCount.value = chars.length
      displayMaterial.uniforms.tGlyphs.value = glyphs
      needsDraw = true
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = container
      if (w === 0 || h === 0) return // hidden (on phones): nothing to size

      const width = densities[current.density]
      const pixelRatio = window.devicePixelRatio
      const nextW = Math.max(1, Math.round(width * pixelRatio))
      const nextH = Math.max(2, Math.round(2 * width * pixelRatio))
      if (ratio !== pixelRatio || nextW !== cellW || nextH !== cellH) {
        ratio = pixelRatio
        cellW = nextW
        cellH = nextH
        displayMaterial.uniforms.cellSize.value.set(cellW, cellH)
        renderer.setPixelRatio(ratio)
        buildGlyphs()
      }

      renderer.setSize(w, h)
      const cols = Math.ceil(renderer.domElement.width / cellW)
      const rows = Math.ceil(renderer.domElement.height / cellH)
      fullW = cols * cellW
      fullH = rows * cellH
      const sampleW = cols * SAMPLE_W
      const sampleH = rows * SAMPLE_H
      sceneTarget.setSize(sampleW, sampleH)
      maskTarget.setSize(sampleW, sampleH)
      cellsRead.setSize(cols, rows)
      cellsWrite.setSize(cols, rows)
      cellMaterial.uniforms.sceneSize.value.set(sampleW, sampleH)
      displayMaterial.uniforms.cellCount.value.set(cols, rows)
      // Reserve space for the longest label even at the widest rotation.
      const availableWidth = Math.max(1, w - (mobile ? 0 : 152))
      camera.position.z = distance * Math.max(1, (h * 0.64) / availableWidth)
      // Leave the feet clear of the controls, including on short screens.
      const lift = mobile ? 29 : Math.max(32, 80 - h * 0.07)
      camera.setViewOffset(fullW, fullH, 0, Math.round(lift * ratio), fullW, fullH)
      camera.updateMatrixWorld()
      // Centre the instructions under the chassis, allowing for the label column.
      if (controls.current) {
        const origin = new THREE.Vector3().project(camera)
        controls.current.style.left = ((origin.x + 1) * fullW / ratio / 2) + 'px'
      }
      wake.current()
      needsDraw = true
    }
    resize()
    // Resize on the next frame, not inside the observer's callback: changing
    // sizes inside it can trigger a "ResizeObserver loop" warning.
    let resizeFrame = 0
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(resize)
    })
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
    document.fonts.load(`12px ${fontFamily}`, CANDIDATES + EDGES + JOINS).then(() => {
      if (!disposed) {
        buildGlyphs()
        wake.current()
      }
    })

    // Only draw while the rack is on screen.
    let onScreen = true
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      wake.current()
      needsDraw = true
    })
    visibility.observe(container)

    // Pick the front of the equipment cases only. The first case hit
    // also blocks clicks through the top, sides or back of a drawer.
    const pickPoint = new THREE.Vector2()
    const raycaster = new THREE.Raycaster()
    const lightTarget = new THREE.Vector3(0, 0, 4)
    const input = rackInput(renderer.domElement, {
      motion,
      active: () => !!activeRef.current,
      wake: () => wake.current(),
      hover: hoverUnit,
      pick(x, y) {
        if (Math.cos(rack.rotation.y) < 0.42) return null
        // The offscreen image is rounded up to whole character cells.
        pickPoint.set(
          (x + 1) * renderer.domElement.width / fullW - 1,
          (y + 1) * renderer.domElement.height / fullH - 1,
        )
        raycaster.setFromCamera(pickPoint, camera)
        const hit = raycaster.intersectObjects(model.cases, false)[0]
        return hit?.face?.normal.z === 1 ? hit.object.userData.section : null
      },
      select(id) {
        if (id) {
          setShowTip(false)
          openSection(id)
        } else dismissWindow()
      },
      light(x, y) {
        if (!reducedMotion && !activeRef.current) lightTarget.set(
          THREE.MathUtils.clamp(x, -1, 1) * 3.5, THREE.MathUtils.clamp(y, -1, 1) * 3, 4,
        )
      },
    })
    rotate.current = direction => {
      if (activeRef.current) return
      if (direction) motion.step(direction, performance.now())
      else motion.home(performance.now(), 800)
      wake.current()
    }
    let explored = false
    let wasAway = false
    let paused = false
    const slidePsu = drawerMotion(reducedMotion)
    let wasRear = false
    setRear(false)
    setAway(false)
    let previousActive = ''

    // --- Animation loop -------------------------------------------------------
    // Draw on demand. After motion settles the only wakeup is the next
    // status-light change, and even that pauses behind an open window.
    let last = 0
    let raf = 0
    let timer = 0
    let nextBlink = 0
    let lastLit = ''
    const corner = new THREE.Vector3()
    const schedule = () => {
      if (!raf && !disposed) raf = requestAnimationFrame(tick)
    }

    // Restrict the costly Sobel pass to cells inside the projected chassis.
    // Clear the rest of each cell target
    // so moving edges never leave trails.
    const projected = new THREE.Box3()
    const projection = new THREE.Matrix4()
    const clipCells = () => {
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      projected.copy(chassis).applyMatrix4(projection.multiply(rack.matrixWorld))
      const { width, height } = cellsWrite
      const left = Math.floor((projected.min.x + 1) * width / 2) - 2
      const bottom = Math.floor((projected.min.y + 1) * height / 2) - 2
      const right = Math.ceil((projected.max.x + 1) * width / 2) + 2
      const top = Math.ceil((projected.max.y + 1) * height / 2) + 2
      cellsWrite.scissor.set(left, bottom, right - left, top - bottom)
      cellsWrite.scissorTest = true
    }

    const tick = (now: number) => {
      raf = 0
      clearTimeout(timer)
      if (printing.current) {
        paused = true
        return
      }
      if (paused) {
        motion.touch(now)
        paused = false
      }
      if (!onScreen || container.clientWidth === 0 || !glyphs) return
      const dt = now - last > 100 ? 16 : Math.min(now - last, 50)
      last = now

      if (current !== optionsRef.current) {
        const previous = current
        current = optionsRef.current
        applyModel()
        if (previous.density !== current.density) resize()
        else if (previous.extended !== current.extended) buildGlyphs()
        // Don't carry old glyph thresholds or outlines into a new preset.
        cellsWrite.scissorTest = false
        renderer.setRenderTarget(cellsWrite)
        renderer.clear()
        needsDraw = true
      }

      if (displayMaterial.uniforms.stage.value !== stageRef.current) {
        displayMaterial.uniforms.stage.value = stageRef.current
        needsDraw = true
      }

      const active = activeRef.current ?? ''
      // Keep the chosen angle while inspecting the label or preparing to print.
      if (motion.away && container.querySelector('.rack-print:is(:hover, :focus)')) motion.touch(now)
      if (motion.tick(now, dt, !!active)) schedule()
      const turned = motion.yaw !== rack.rotation.y
      if (turned) {
        rack.rotation.y = motion.yaw
        needsDraw = true
      }
      if (active) lightTarget.set(0, 0, 4)
      if (!torch.position.equals(lightTarget)) {
        torch.position.lerp(lightTarget, 1 - Math.exp(-dt / 100))
        if (torch.position.distanceToSquared(lightTarget) < 0.0001) torch.position.copy(lightTarget)
        else schedule()
        needsDraw = true
      }
      if (!explored && motion.explored) {
        explored = true
        setShowTip(false)
      }
      if (motion.away !== wasAway) {
        wasAway = motion.away
        setAway(wasAway)
      }

      // A section can also open from the index while the back is showing.
      // Wait until the front is visible before extending the selected drawer.
      let sliding = false
      for (const { id, group, slide } of drawers) {
        const open = id === active && Math.cos(motion.yaw) > 0.65
        const extension = slide(open, now)
        if (extension !== (open ? 1 : 0)) schedule()
        const z = extension * DEPTH * 0.46
        if (z === group.position.z) continue
        group.position.z = z
        sliding = true
      }
      const rear = Math.cos(motion.yaw) < -0.88
      if (!rear || active) ejectUntil.current = 0
      const eject = now < ejectUntil.current
      const travel = slidePsu(eject, now)
      // Keep time during the short hold, independent of the random LED timer.
      if (eject || travel > 0) schedule()
      if (model.psu.position.z !== -0.56 * travel) {
        model.psu.position.z = -0.56 * travel
        sliding = true
      }
      if (sliding) {
        model.syncParts()
        needsDraw = true
      }

      if (turned || sliding || previousActive !== active) {
        previousActive = active
        rack.updateMatrixWorld()
        input.refresh()
      }

      // Outline the hovered and the open unit: put their meshes on the mask
      // layer, so the mask picture shows just them.
      const inspectPsu = rear && !!container.querySelector('.rack-psu:is(:hover, :focus-visible)')
      const lit = `${hoveredRef.current}|${activeRef.current}|${inspectPsu}`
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
        if (inspectPsu) model.psu.traverse(obj => obj.layers.enable(MASK_LAYER))
        cellMaterial.uniforms.useMask.value = anyOutlined || inspectPsu ? 1 : 0
      }

      // Pause the status lights while reading a window.
      if (!reducedMotion && !activeRef.current) {
        if (now >= nextBlink) {
          // Switch activity comes in short bursts. Batch changes so that
          // individual ports don't each trigger a full redraw of the rack.
          for (const led of leds) led.visible = Math.random() < 0.22
          if (current.industrial && model.cursor) model.cursor.visible = !model.cursor.visible
          nextBlink = now + (Math.random() < 0.45 ? 250 : 950)
          needsDraw = true
        }
        timer = window.setTimeout(schedule, nextBlink - now)
      }

      if (!needsDraw) return
      needsDraw = false

      renderer.setRenderTarget(sceneTarget)
      renderer.render(scene, camera)
      if (stageRef.current !== 0) {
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
        cellsWrite.scissorTest = false
        renderer.setRenderTarget(cellsWrite)
        renderer.clear()
        clipCells()
        renderer.setRenderTarget(cellsWrite)
        renderer.autoClear = false
        renderer.render(cellScene, quadCamera)
        renderer.autoClear = true
      }
      renderer.setRenderTarget(null)
      // On high-DPI displays most pixels are empty paper. Clear them in one
      // operation and limit the glyph shader to the same projected rectangle.
      if (stageRef.current !== 0) {
        const rect = cellsWrite.scissor
        renderer.setClearColor(0x0e0e0d)
        renderer.clear()
        renderer.setScissor(
          rect.x * cellW / ratio, rect.y * cellH / ratio,
          rect.z * cellW / ratio, rect.w * cellH / ratio,
        )
        renderer.setScissorTest(true)
        renderer.autoClear = false
      }
      renderer.render(displayScene, quadCamera)
      renderer.autoClear = true
      renderer.setScissorTest(false)
      renderer.setClearColor(0x000000)

      if (!container.hasAttribute('data-ready')) container.setAttribute('data-ready', '')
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

      const facing = Math.cos(rack.rotation.y)
      if (rear !== wasRear) {
        wasRear = rear
        setRear(rear)
      }
      if (rear) {
        // Project the supply into the same screen space as the front drawers.
        const center = toScreen(model.psu, 0, 0, -0.05)
        const edge = toScreen(model.psu, 0.235, 0.17, -0.05)
        container.style.setProperty('--psu-x', center.x + 'px')
        container.style.setProperty('--psu-y', center.y + 'px')
        container.style.setProperty('--psu-width', 2 * Math.abs(edge.x - center.x) + 8 + 'px')
        container.style.setProperty('--psu-height', 2 * Math.abs(edge.y - center.y) + 8 + 'px')
      }
      if (mobile) return
      if (navigation.current) {
        const opacity = THREE.MathUtils.smoothstep(facing, 0.42, 0.72)
        navigation.current.style.opacity = String(opacity)
        navigation.current.hidden = opacity === 0
        navigation.current.inert = opacity < 0.2
      }
      // Move each label just past the rack's right-hand side.
      for (const [id, group] of units) {
        const label = labelRefs.current.get(id)
        if (!label) continue
        const x = Math.max(
          toScreen(rack, WIDTH / 2, group.position.y, DEPTH / 2).x,
          toScreen(rack, WIDTH / 2, group.position.y, -DEPTH / 2).x,
        )
        const y = toScreen(rack, WIDTH / 2, group.position.y, DEPTH / 2).y
        label.style.transform = `translate(${x + 12}px, ${y}px) translateY(-50%)`
        label.dataset.on = String(id === hoveredRef.current || id === activeRef.current)
      }

      // Corner brackets around the hovered unit's faceplate.
      const focus = focusRef.current
      const hovered = hoveredRef.current && units.get(hoveredRef.current)
      if (focus) {
        if (hovered && facing >= 0.42) {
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
    wake.current = schedule
    schedule()

    // Cleanup when the component goes away: stop the loop, drop listeners,
    // free the GPU memory three.js was holding.
    return () => {
      capture.current = () => undefined
      disposed = true
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      cancelAnimationFrame(resizeFrame)
      sizes.disconnect()
      visibility.disconnect()
      ratioQuery.removeEventListener('change', onRatioChange)
      input.dispose()
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored)
      rack.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          for (const material of [obj.material].flat()) material.dispose()
        }
      })
      model.disposeMaps()
      sceneTarget.dispose()
      maskTarget.dispose()
      maskMaterial.dispose()
      cellsRead.dispose()
      cellsWrite.dispose()
      for (const pass of [cellScene, displayScene]) {
        pass.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose()
        })
      }
      cellMaterial.dispose()
      displayMaterial.dispose()
      glyphs?.dispose()
      renderer.dispose()
      // Hand the WebGL context back now: browsers allow only a few at once.
      renderer.forceContextLoss()
      container.removeAttribute('data-ready')
      renderer.domElement.remove()
    }
  }, [mobile, reducedMotion, generation])

  return (
    <div
      ref={containerRef}
      data-turned={away}
      className={`relative overflow-hidden opacity-0 data-ready:opacity-100 motion-safe:transition-opacity duration-200 desktop:border-l border-line select-none phone:h-full [&>canvas]:touch-pan-y [&>canvas]:cursor-grab ${activeId ? '[&>canvas]:opacity-75' : ''}`}
    >
      {/* The canvas gets inserted here, before the overlay. */}
      <div ref={focusRef} className="rack-focus pointer-events-none absolute top-0 left-0" hidden />
      {!mobile && <nav ref={navigation} className="pointer-events-none absolute inset-0" aria-label="Rack">
        {sections.map((section, i) => (
          <Link
            key={section.id}
            style={{ animationDelay: `${i * 55}ms` }}
            to={`/${section.id}`}
            // The animation loop sets data-on when the unit is lit.
            className="rack-label motion-safe:transition-colors duration-150 pointer-events-auto uppercase absolute top-0 left-0 bg-paper px-1.5 text-[11px] tracking-[0.1em] whitespace-nowrap text-dim no-underline data-[on=true]:bg-ink data-[on=true]:text-paper"
            ref={(el) => {
              if (el) labelRefs.current.set(section.id, el)
              else labelRefs.current.delete(section.id)
            }}
            onClick={() => setShowTip(false)}
            // Keyboard focus highlights the unit just like the mouse does.
            onFocus={() => onHover(section.id)}
            onBlur={() => onHover(null)}
            onPointerEnter={() => onHover(section.id)}
            onPointerLeave={() => onHover(null)}
          >
            <span aria-hidden="true">-- </span>
            {section.title}
          </Link>
        ))}
      </nav>}
      {!activeId && stage !== 0 && (
        <RackPrint rear={rear} wake={() => wake.current()} onUnlock={() => {
          if (!reducedMotion) {
            ejectUntil.current = performance.now() + 1450
            wake.current()
          }
        }} capture={() => capture.current()} onOpenChange={open => {
          printing.current = open
          wake.current()
        }} />
      )}
      <div
        ref={controls}
        hidden={!!activeId}
        className="absolute bottom-[2%] -translate-x-1/2 text-center text-xs text-dim whitespace-nowrap phone:bottom-1 phone:w-full phone:whitespace-normal phone:text-[10px]"
      >
        <div
          role="group"
          aria-label="Rotate rack"
          className={`relative flex items-center justify-center gap-1 phone:gap-0 border motion-safe:transition-colors ${showTip ? 'rack-tip border-line bg-panel' : 'border-transparent'}`}
        >
          <button onClick={() => rotate.current(-1)} className="size-11 shrink-0 text-base hover:text-ink" aria-label="Rotate left">←</button>
          {showTip && mobile && <p className="text-ink">swipe to rotate · tap to open</p>}
          {showTip && !mobile && <div className="py-1.5">
            <p className="text-ink">drag to rotate</p>
            <p>click a unit to open</p>
          </div>}
          {away && <button onClick={() => rotate.current(0)} className="h-11 w-36 phone:w-auto hover:text-ink">[reset view]</button>}
          <button onClick={() => rotate.current(1)} className="size-11 shrink-0 text-base hover:text-ink" aria-label="Rotate right">→</button>
        </div>
      </div>
    </div>
  )
}

// Measure the actual rasterized glyphs. The order changes with font hinting
// and pixel density, especially for the smallest cells.
function measuredRamp(w: number, h: number, fontFamily: string) {
  const ctx = drawGlyphs(CANDIDATES, w, h, fontFamily)
  const pixels = ctx.getImageData(0, 0, ctx.canvas.width, h).data
  const ranked = [...CANDIDATES].map((char, i) => {
    let ink = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        ink += pixels[4 * (y * ctx.canvas.width + i * w + x) + 3]
      }
    }
    return { char, ink }
  }).sort((a, b) => a.ink - b.ink)
  const step = ranked[ranked.length - 1].ink / 15
  const ramp = new Set([' '])
  for (let i = 1; i <= 15; i++) {
    const target = step * i
    ramp.add(ranked.reduce((a, b) => Math.abs(b.ink - target) < Math.abs(a.ink - target) ? b : a).char)
  }
  return ramp.size > 2 ? [...ramp].join('') : RAMP
}

function drawGlyphs(chars: string, w: number, h: number, fontFamily: string) {
  const canvas = document.createElement('canvas')
  canvas.width = w * chars.length
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.font = `100px ${fontFamily}`
  const size = (100 * w) / ctx.measureText('@').width
  ctx.font = `${size}px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ;[...chars].forEach((char, i) => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(i * w, 0, w, h)
    ctx.clip()
    ctx.fillText(char, i * w + w / 2, h / 2)
    ctx.restore()
  })
  return ctx
}

function makeGlyphAtlas(chars: string, w: number, h: number, fontFamily: string) {
  const ctx = drawGlyphs(chars, w, h, fontFamily)
  const canvas = ctx.canvas
  // Draw the box glyphs to the pixel boundary even when the font leaves
  // space above and below its strokes. Arms share a common center pixel.
  const thickness = Math.max(1, Math.round(w / 6))
  const cx = Math.floor((w - thickness) / 2)
  const cy = Math.floor((h - thickness) / 2)
  for (let bits = 1; bits < JOINS.length; bits++) {
    const x = (chars.length - JOINS.length + bits) * w
    ctx.clearRect(x, 0, w, h)
    if (bits & 1) ctx.fillRect(x, cy, cx + thickness, thickness)
    if (bits & 2) ctx.fillRect(x + cx, cy, w - cx, thickness)
    if (bits & 4) ctx.fillRect(x + cx, 0, thickness, cy + thickness)
    if (bits & 8) ctx.fillRect(x + cx, cy, thickness, h - cy)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  // Copy pixels exactly: no blending between neighbours, no smaller copies.
  texture.minFilter = THREE.NearestFilter
  texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  return texture
}
