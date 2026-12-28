import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shiftSubtitles, nudgeSubtitle } from '../src/components/Tools/LocalTools/subtitleTiming.mjs'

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

test('range offsets leave other cues intact and manual edits override offsets', () => {
  const source = '1\n00:00:01,000 --> 00:00:02,000\na\n\n2\n00:00:03,000 --> 00:00:04,000\nb'
  const range = shiftSubtitles(source, 2, { rangeStart: 2, rangeEnd: 2 })
  assert.equal(range.cues[0].from, '00:00:01,000')
  assert.equal(range.cues[1].from, '00:00:05,000')
  const edited = shiftSubtitles(source, 2, { edits: { 2: { start: '00:00:10,000', end: '00:00:11,000' } } })
  assert.equal(edited.cues[1].from, '00:00:10,000')
  assert.throws(() => shiftSubtitles(source, 0, { edits: { 1: { start: 'bad', end: 'bad' } } }))
  assert.throws(() => shiftSubtitles(source, 0, { rangeStart: 2, rangeEnd: 1 }))
})

test('allows editing and previewing cues after the first hundred', () => {
  const source = Array.from({ length: 150 }, (_, i) =>
    (i + 1) + '\n00:01:00,000 --> 00:01:01,000\nhello').join('\n\n')
  const result = shiftSubtitles(source, 0, { previewStart: 100, previewLimit: 10,
    edits: { 101: { start: '00:02:00,000', end: '00:02:01,000' } } })
  assert.equal(result.cues[0].number, 101)
  assert.equal(result.cues[0].from, '00:02:00,000')
  assert.equal(result.cues.length, 10)
})

test('individual moves accumulate at millisecond precision and preserve duration at zero', () => {
  const first = nudgeSubtitle({ from: '00:00:00,500', to: '00:00:02,000' }, 0.1)
  assert.deepEqual(first, { start: '00:00:00,600', end: '00:00:02,100' })
  const second = nudgeSubtitle({ from: first.start, to: first.end }, 0.1)
  assert.equal(second.start, '00:00:00,700')
  assert.deepEqual(nudgeSubtitle({ from: second.start, to: second.end }, -1),
    { start: '00:00:00,000', end: '00:00:01,500' })
})
