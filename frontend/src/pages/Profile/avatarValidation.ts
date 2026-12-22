export const MAX_AVATAR_BYTES = 10 * 1024 * 1024
export const MAX_AVATAR_DIMENSION = 1024
export const MAX_GIF_FRAMES = 200
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

export function validateAvatarSize(size: number) {
  if (!size) throw new Error('Choose a non-empty image.')
  if (size > MAX_AVATAR_BYTES) throw new Error('Avatar must be at most 10 MiB.')
}

export function validateAvatarDimensions(width: number, height: number) {
  if (width <= 0 || height <= 0 || width > MAX_AVATAR_DIMENSION || height > MAX_AVATAR_DIMENSION) {
    throw new Error('Avatar dimensions must be at most 1024 × 1024 pixels.')
  }
}

function ascii(bytes: Uint8Array, start: number, length: number) {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}

function inspectGif(bytes: Uint8Array) {
  const invalid = () => new Error('Could not read this GIF. Choose another file.')
  const u16 = (offset: number) => bytes[offset] | (bytes[offset + 1] << 8)
  if (bytes.length < 14) throw invalid()
  validateAvatarDimensions(u16(6), u16(8))
  let pos = 13
  function advance(length: number) {
    pos += length
    if (pos > bytes.length) throw invalid()
  }
  function next() {
    if (pos >= bytes.length) throw invalid()
    return bytes[pos++]
  }
  function skipBlocks() {
    let length: number
    while ((length = next()) !== 0) advance(length)
  }
  function skipColorTable(flags: number) {
    if (flags & 0x80) advance(3 * (2 ** ((flags & 7) + 1)))
  }
  skipColorTable(bytes[10])
  let frames = 0
  while (pos < bytes.length) {
    const marker = next()
    if (marker === 0x3b) {
      if (!frames) throw invalid()
      return frames
    }
    if (marker === 0x21) {
      next()
      skipBlocks()
    } else if (marker === 0x2c) {
      if (pos + 9 > bytes.length) throw invalid()
      validateAvatarDimensions(u16(pos + 4), u16(pos + 6))
      const flags = bytes[pos + 8]
      advance(9)
      skipColorTable(flags)
      next()
      skipBlocks()
      if (++frames > MAX_GIF_FRAMES) throw new Error('GIF must have at most 200 frames.')
    } else throw invalid()
  }
  throw invalid()
}

export function validateAvatarBytes(bytes: Uint8Array, declaredType: string) {
  validateAvatarSize(bytes.length)
  const header = ascii(bytes, 0, 6)
  const format = header === 'GIF87a' || header === 'GIF89a' ? 'image/gif'
    : bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte) ? 'image/png'
      : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? 'image/jpeg'
        : ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP' ? 'image/webp' : ''
  if (!format || (declaredType && declaredType !== format)) {
    throw new Error('Choose a valid PNG, JPEG, WebP or GIF image.')
  }
  if (format === 'image/gif') inspectGif(bytes)
}
