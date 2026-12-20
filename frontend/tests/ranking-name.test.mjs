import test from 'node:test'
import assert from 'node:assert/strict'
import { rankingName } from '../src/utils/rankingName.ts'
import { MAX_PROFILE_NAME_LENGTH, normalizeProfileName, profileNameLength } from '../src/utils/profileName.ts'

test('preserves names of up to 15 characters', () => {
  for (const name of ['ZeroX', 'ComposeDeveloper'.slice(0, 15), 'WWWWWWWWWWWWWWW']) {
    assert.equal(rankingName(name), name)
  }
})

test('shows only the first 15 characters without ellipsis', () => {
  assert.equal(rankingName('1234567890123456'), '123456789012345')
  assert.equal(rankingName('ComposeDeveloper'), 'ComposeDevelope')
})

test('does not split Vietnamese combining accents or joined emoji', () => {
  const prefix = 'a'.repeat(14)
  assert.equal(rankingName(prefix + 'e\u0302\u0301' + 'x'), prefix + 'e\u0302\u0301')
  assert.equal(rankingName(prefix + '👩‍💻' + 'x'), prefix + '👩‍💻')
})

test('registration counts normalized Unicode code points like PostgreSQL and Java', () => {
  assert.equal(MAX_PROFILE_NAME_LENGTH, 15)
  assert.equal(profileNameLength(' 123456789012345 '), 15)
  assert.equal(profileNameLength('1234567890123456'), 16)
  assert.equal(profileNameLength('e\u0302\u0301'.repeat(15)), 15)
  assert.equal(profileNameLength('😀'.repeat(16)), 16)
  assert.equal(normalizeProfileName(' e\u0302\u0301 '), 'ế')
})
