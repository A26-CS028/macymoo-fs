import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bertentangan } from './sentimen.js'

test('label yang berlawanan dengan bintang perlu dibaca', () => {
  assert.equal(bertentangan(5, 'negatif'), true)
  assert.equal(bertentangan(4, 'negatif'), true)
  assert.equal(bertentangan(1, 'positif'), true)
  assert.equal(bertentangan(5, 'positif'), false)
  assert.equal(bertentangan(2, 'negatif'), false)
  assert.equal(bertentangan(3, 'negatif'), false)
})
