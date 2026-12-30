// Read the same glyphs as the display shader, without the screen's margins.
// WebGL starts at the lower left, text starts at the upper left.
export function readRows(pixels: Uint8Array, width: number, ramp: string, edges: string, joins: string, outline: boolean) {
  const rows: string[] = []
  let left = width
  for (let end = pixels.length; end > 0; end -= width * 4) {
    let row = ''
    for (let i = end - width * 4; i < end; i += 4) {
      const edge = pixels[i + 1] % 5
      const joint = Math.floor(pixels[i + 1] / 5)
      const shade = Math.round(pixels[i] * (ramp.length - 1) / 255)
      const character = edge ? (joint ? joins[joint] : edges[edge - 1]) : outline ? ' ' : ramp[shade]
      if (character !== ' ') left = Math.min(left, row.length)
      row += character
    }
    if (rows.length || row.trim()) rows.push(row.trimEnd())
  }
  while (rows.length && !rows.at(-1)) rows.pop()
  return rows.map(row => row.slice(left))
}
