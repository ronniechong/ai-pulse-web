import '@testing-library/jest-dom/vitest'

// jsdom doesn't implement canvas 2D contexts. lib/tokens.ts resolves oklch()
// colors to rgb() via a real canvas pixel readback at *module import time*
// (CHART_COL), so anything importing tokens.ts (directly or transitively)
// needs getContext('2d') to return something instead of null, or the import
// itself throws. The exact rgb() values this stub produces don't matter for
// tests — nothing here asserts on CHART_COL's resolved colors, only on pure
// logic (deltaColor, lerpColor) that never depends on toRgb's output.
HTMLCanvasElement.prototype.getContext = ((): unknown => ({
  fillStyle: '',
  fillRect: () => {},
  getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) }),
})) as typeof HTMLCanvasElement.prototype.getContext

// jsdom doesn't implement window.scrollTo — ArchivePage's pagination
// click handler calls it purely for UX, irrelevant to what tests assert.
window.scrollTo = () => {}
