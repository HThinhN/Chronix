import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_AVATAR_BYTES, validateAvatarSize, validateAvatarDimensions, validateAvatarBytes } from '../src/pages/Profile/avatarValidation.ts'

const header = [71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 0, 0, 0]
const frame = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0]
const gif = count => Uint8Array.from([...header, ...Array.from({ length: count }, () => frame).flat(), 0x3b])

test('accepts nonempty files up to exactly 10 MiB', () => {
  assert.equal(MAX_AVATAR_BYTES, 10485760)
  validateAvatarSize(8 * 1024 * 1024 + 1)
  validateAvatarSize(MAX_AVATAR_BYTES)
  assert.throws(() => validateAvatarSize(MAX_AVATAR_BYTES + 1), /10 MiB/)
  assert.throws(() => validateAvatarSize(0), /non-empty/)
})

test('checks dimension boundary', () => {
  validateAvatarDimensions(1024, 1024)
  assert.throws(() => validateAvatarDimensions(1025, 1), /1024/)
  assert.throws(() => validateAvatarDimensions(0, 1), /1024/)
})

test('recognizes image formats and rejects mismatched content', () => {
  validateAvatarBytes(Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), 'image/png')
  validateAvatarBytes(Uint8Array.of(255, 216, 255, 0), 'image/jpeg')
  validateAvatarBytes(Buffer.from('RIFF0000WEBP'), 'image/webp')
  validateAvatarBytes(gif(1), 'image/gif')
  assert.throws(() => validateAvatarBytes(gif(1), 'image/png'), /valid/)
  assert.throws(() => validateAvatarBytes(Buffer.from('not an image'), 'image/gif'), /valid/)
})

test('accepts a 200-frame GIF and rejects 201 frames', () => {
  validateAvatarBytes(gif(200), 'image/gif')
  assert.throws(() => validateAvatarBytes(gif(201), 'image/gif'), /200 frames/)
})

test('rejects truncated GIF, missing frames and oversized canvas or individual frame', () => {
  assert.throws(() => validateAvatarBytes(gif(1).subarray(0, -1), 'image/gif'), /Could not read/)
  assert.throws(() => validateAvatarBytes(gif(0), 'image/gif'), /Could not read/)
  const wide = gif(1)
  wide[6] = 1
  wide[7] = 4
  assert.throws(() => validateAvatarBytes(wide, 'image/gif'), /1024/)
  const frameWide = gif(1)
  frameWide[18] = 1
  frameWide[19] = 4
  assert.throws(() => validateAvatarBytes(frameWide, 'image/gif'), /1024/)
})
