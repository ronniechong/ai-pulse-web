import { describe, expect, it } from 'vitest'
import { COL, deltaColor, lerpColor } from './tokens'

describe('deltaColor', () => {
  it('returns the faint token for null/undefined/zero', () => {
    expect(deltaColor(null)).toBe(COL.faint)
    expect(deltaColor(undefined)).toBe(COL.faint)
    expect(deltaColor(0)).toBe(COL.faint)
  })

  it('returns the up token for a positive value', () => {
    expect(deltaColor(1)).toBe(COL.up)
    expect(deltaColor(0.001)).toBe(COL.up)
  })

  it('returns the down token for a negative value', () => {
    expect(deltaColor(-1)).toBe(COL.down)
    expect(deltaColor(-0.001)).toBe(COL.down)
  })
})

describe('lerpColor', () => {
  it('returns the start color at t=0 and end color at t=1', () => {
    expect(lerpColor('rgb(0, 0, 0)', 'rgb(100, 200, 50)', 0)).toBe('rgb(0, 0, 0)')
    expect(lerpColor('rgb(0, 0, 0)', 'rgb(100, 200, 50)', 1)).toBe('rgb(100, 200, 50)')
  })

  it('interpolates linearly at t=0.5', () => {
    expect(lerpColor('rgb(0, 0, 0)', 'rgb(100, 200, 50)', 0.5)).toBe('rgb(50, 100, 25)')
  })

  it('clamps t outside [0, 1]', () => {
    expect(lerpColor('rgb(0, 0, 0)', 'rgb(100, 200, 50)', -5)).toBe('rgb(0, 0, 0)')
    expect(lerpColor('rgb(0, 0, 0)', 'rgb(100, 200, 50)', 5)).toBe('rgb(100, 200, 50)')
  })
})
