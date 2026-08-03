import sharp from 'sharp'

const [input, output] = process.argv.slice(2)

if (!input || !output) {
  throw new Error('Usage: node scripts/prepare-character-animation-sheet.mjs <input> <output>')
}

const grid = 5
const cell = 400
const metadata = await sharp(input, { failOn: 'none' }).metadata()

if (!metadata.width || !metadata.height) throw new Error('sprite_sheet_dimensions_invalid')

const outputWidth = grid * cell
const outputBuffer = Buffer.alloc(outputWidth * outputWidth * 4)
let visiblePixels = 0
for (let row = 0; row < grid; row += 1) {
  for (let column = 0; column < grid; column += 1) {
    // The 1254px review board cannot be divided evenly by five. Crop each
    // source cell before scaling so a late-row grid line never drifts into a
    // runtime frame after the resize.
    const left = Math.round(column * metadata.width / grid)
    const right = Math.round((column + 1) * metadata.width / grid)
    const top = Math.round(row * metadata.height / grid)
    const bottom = Math.round((row + 1) * metadata.height / grid)
    const inset = 5
    const { data, info } = await sharp(input, { failOn: 'none' })
      .extract({ left: left + inset, top: top + inset, width: right - left - inset * 2, height: bottom - top - inset * 2 })
      .resize(cell, cell, { kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })

    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const sourceOffset = (y * info.width + x) * info.channels
        const targetOffset = ((row * cell + y) * outputWidth + column * cell + x) * 4
        const red = data[sourceOffset]
        const green = data[sourceOffset + 1]
        const blue = data[sourceOffset + 2]
        // The model produces a white review board. Keep the cool-blue edge
        // highlights, but key out neutral near-white board pixels.
        const neutralLight = Math.min(red, green, blue) > 170 && Math.max(red, green, blue) - Math.min(red, green, blue) < 22
        outputBuffer[targetOffset] = red
        outputBuffer[targetOffset + 1] = green
        outputBuffer[targetOffset + 2] = blue
        outputBuffer[targetOffset + 3] = neutralLight ? 0 : data[sourceOffset + 3]
        if (outputBuffer[targetOffset + 3] > 0) visiblePixels += 1
      }
    }
  }
}

// A few generated source boards put a neutral-gray separator slightly inside
// a cell rather than exactly on its edge. Remove only a near-full-width row
// of those neutral pixels; colored silhouettes and effects remain untouched.
for (let y = 0; y < outputWidth; y += 1) {
  let neutralPixels = 0
  for (let x = 0; x < outputWidth; x += 1) {
    const offset = (y * outputWidth + x) * 4
    const red = outputBuffer[offset]
    const green = outputBuffer[offset + 1]
    const blue = outputBuffer[offset + 2]
    if (outputBuffer[offset + 3] > 0 && Math.min(red, green, blue) > 30 && Math.max(red, green, blue) - Math.min(red, green, blue) < 6) neutralPixels += 1
  }
  if (neutralPixels <= outputWidth * .7) continue
  for (let x = 0; x < outputWidth; x += 1) {
    const offset = (y * outputWidth + x) * 4
    const red = outputBuffer[offset]
    const green = outputBuffer[offset + 1]
    const blue = outputBuffer[offset + 2]
    if (Math.min(red, green, blue) > 30 && Math.max(red, green, blue) - Math.min(red, green, blue) < 6) outputBuffer[offset + 3] = 0
  }
}

if (visiblePixels < outputWidth * outputWidth * 0.02) throw new Error('character_subject_coverage_too_small')

await sharp(outputBuffer, { raw: { width: outputWidth, height: outputWidth, channels: 4 } })
  .webp({ quality: 92, alphaQuality: 100, effort: 6 })
  .toFile(output)

console.log(JSON.stringify({ input, output, width: outputWidth, height: outputWidth, grid: '5x5', visiblePixels }))
