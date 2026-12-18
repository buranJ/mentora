import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getActivityVideoStreamUrl, getCourseThumbnailMediaDirectory } from '../services/media/media.ts'

describe('getCourseThumbnailMediaDirectory', () => {
  test('keeps checked-in public course covers on the frontend origin', () => {
    expect(
      getCourseThumbnailMediaDirectory(
        'org_default',
        'course_mentora_capcut-mobile-editing',
        '/course-assets/capcut/01.webp',
      ),
    ).toBe('/course-assets/capcut/01.webp')
  })

  test('keeps uploaded course covers on the frontend origin during SSR', () => {
    expect(
      getCourseThumbnailMediaDirectory('org_default', 'course_1', 'cover.webp'),
    ).toBe('/content/orgs/org_default/courses/course_1/thumbnails/cover.webp')
    expect(getActivityVideoStreamUrl('org_1', 'course_1', 'activity_1', 'lesson.mp4'))
      .toBe('/api/v1/stream/video/org_1/course_1/activity_1/lesson.mp4')
  })

  test('ships every CapCut module cover and bypasses tenant rewriting', () => {
    for (let moduleNumber = 1; moduleNumber <= 6; moduleNumber += 1) {
      const filename = `${String(moduleNumber).padStart(2, '0')}.webp`
      expect(existsSync(join(process.cwd(), 'public/course-assets/capcut', filename))).toBe(true)
    }
    const proxy = readFileSync(join(process.cwd(), 'proxy.ts'), 'utf8')
    expect(proxy).toContain('examples|course-assets|content|embed')
  })

  test('uses the same-origin media and stream proxies on a LAN address', () => {
    const previousWindow = globalThis.window
    const previousDocument = globalThis.document
    globalThis.window = {
      location: { hostname: '192.168.68.107' },
      __RUNTIME_CONFIG__: {
        NEXT_PUBLIC_LEARNHOUSE_BACKEND_URL: 'http://localhost:1338/',
        NEXT_PUBLIC_LEARNHOUSE_DOMAIN: 'localhost',
      },
    }
    globalThis.document = { cookie: '' }
    try {
      expect(getCourseThumbnailMediaDirectory('org_1', 'course_1', 'cover.webp'))
        .toBe('/content/orgs/org_1/courses/course_1/thumbnails/cover.webp')
      expect(getActivityVideoStreamUrl('org_1', 'course_1', 'activity_1', 'lesson.mp4'))
        .toBe('/api/v1/stream/video/org_1/course_1/activity_1/lesson.mp4')
      expect(readFileSync(join(process.cwd(), 'next.config.js'), 'utf8')).toContain("source: '/content/:path*'")
    } finally {
      globalThis.window = previousWindow
      globalThis.document = previousDocument
    }
  })
})
