import { describe, expect, test } from 'bun:test'
import { isValidMediaUrl, sanitizeMediaUrl } from '../components/Objects/SafeImage.tsx'

describe('isValidMediaUrl', () => {
  test('accepts absolute http(s), blob and same-origin root-relative paths', () => {
    expect(isValidMediaUrl('https://cdn.example.com/a.png')).toBe(true)
    expect(isValidMediaUrl('http://localhost:1338/content/a.png')).toBe(true)
    expect(isValidMediaUrl('blob:http://localhost/1234')).toBe(true)
    expect(isValidMediaUrl('/course-assets/capcut/01.png')).toBe(true)
  })

  test('rejects script schemes and protocol-relative hosts', () => {
    expect(isValidMediaUrl('javascript:alert(1)')).toBe(false)
    expect(isValidMediaUrl('data:image/svg+xml,<svg/>')).toBe(false)
    expect(isValidMediaUrl('//evil.example.com/a.png')).toBe(false)
    expect(isValidMediaUrl('/\\evil.example.com/a.png')).toBe(false)
    expect(isValidMediaUrl('course-assets/a.png')).toBe(false)
  })

  test('sanitizeMediaUrl keeps relative covers and drops markup', () => {
    expect(sanitizeMediaUrl('/course-assets/capcut/01.png')).toBe('/course-assets/capcut/01.png')
    expect(sanitizeMediaUrl('/a.png"><script>')).toBeUndefined()
  })
})
