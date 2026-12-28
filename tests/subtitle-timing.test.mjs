import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shiftSubtitles } from '../src/components/Tools/LocalTools/subtitleTiming.mjs'

test('only shifts timing lines and preserves body timestamps', () => {
  const source = '1\n00:00:00,500 --> 00:00:02,000\nMeeting at 00:00:03,000\n'
  const result = shiftSubtitles(source, 2)
  assert.match(result.output, /00:00:02,500 --> 00:00:04,000/)
  assert.match(result.output, /Meeting at 00:00:03,000/)
  assert.equal(result.count, 1)
})

test('clips negative offsets and reports affected cues', () => {
  const result = shiftSubtitles('1\n00:00:00,500 --> 00:00:02,000\nhello', -1.5)
  assert.equal(result.clipped, 1)
  assert.match(result.output, /00:00:00,000 --> 00:00:00,500/)
})

test('preserves VTT settings and accepts minute-only timestamps', () => {
  const result = shiftSubtitles('WEBVTT\n\n00:58.500 --> 01:01.250 align:start\nhello', 2)
  assert.match(result.output, /00:01:00.500 --> 00:01:03.250 align:start/)
  assert.equal(result.extension, 'vtt')
})

test('limits preview without losing exported cues', () => {
  const source = Array.from({ length: 150 }, (_, i) =>
    (i + 1) + '\n00:01:00,000 --> 00:01:01,000\nhello').join('\n\n')
  const result = shiftSubtitles(source, 1)
  assert.equal(result.count, 150)
  assert.equal(result.cues.length, 100)
  assert.equal(result.output.match(/-->/g).length, 150)
})
