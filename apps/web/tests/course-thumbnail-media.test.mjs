import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getCourseThumbnailMediaDirectory } from '../services/media/media.ts'

describe('getCourseThumbnailMediaDirectory', () => {
  test('keeps checked-in public course covers on the frontend origin', () => {
    expect(
      getCourseThumbnailMediaDirectory(
        'org_default',
        'course_mentora_capcut-mobile-editing',
        '/course-assets/capcut/01.png',
      ),
    ).toBe('/course-assets/capcut/01.png')
  })

  test('keeps uploaded course covers on the configured media backend', () => {
    expect(
      getCourseThumbnailMediaDirectory('org_default', 'course_1', 'cover.webp'),
    ).toContain('content/orgs/org_default/courses/course_1/thumbnails/cover.webp')
  })

  test('ships every CapCut module cover and bypasses tenant rewriting', () => {
    for (let module = 1; module <= 6; module += 1) {
      const filename = `${String(module).padStart(2, '0')}.png`
      expect(existsSync(join(process.cwd(), 'public/course-assets/capcut', filename))).toBe(true)
    }
    const proxy = readFileSync(join(process.cwd(), 'proxy.ts'), 'utf8')
    expect(proxy).toContain('examples|course-assets|embed')
  })
})
