import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const read = (path) => readFileSync(join(root, path), 'utf8')

describe('Phase 5C live lesson recordings', () => {
  const classroom = read('components/LiveLearning/LiveClassroom.tsx')
  const panel = read('components/LiveLearning/LiveRecordingPanel.tsx')
  const service = read('services/live_learning/liveSessions.ts')

  test('teacher controls use server recording endpoints', () => {
    expect(service).toContain('/recordings')
    expect(service).toContain('/recordings/stop')
    expect(panel).toContain('startLiveRecording')
    expect(panel).toContain('stopLiveRecording')
    expect(panel).toContain('isInstructor && sessionIsLive')
  })

  test('recording indicator has semantic text for every participant', () => {
    expect(classroom).toContain('<LiveRecordingPanel')
    expect(panel).toContain('role="status"')
    expect(panel).toContain("t('live.recording_active')")
    expect(panel).not.toMatch(/!isInstructor.*recording_active/)
  })

  test('processing, failure and private Media playback are explicit', () => {
    expect(panel).toContain("item.status === 'processing'")
    expect(panel).toContain("item.status === 'failed'")
    expect(panel).toContain("item.status === 'ready' && item.media_uuid")
    expect(panel).toContain('getMediaFileDirectory')
    expect(panel).toContain('<video')
  })

  test('student cannot receive recording controls from the component', () => {
    expect(panel).toContain('isInstructor && sessionIsLive && !active')
    expect(panel).toContain('isInstructor && active')
  })
})
