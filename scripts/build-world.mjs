// Builds the two static map assets: public/world.json (country shapes, loaded
// only when a map is shown) and src/explore/countries.json (code -> name).
// Run by hand when a boundary or naming dependency changes:
//   node scripts/build-world.mjs
import fs from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const iso = require('i18n-iso-countries')
const topojson = require('topojson-client')
const world = require('world-atlas/countries-110m.json')

// Unwraps a ring that crosses the date line, then cuts it at 180 degrees.
// Left whole, it would smear across a flat map.
const clip = (ring, keep) =>
  ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const out = keep(p[0]) ? [p] : []
    if (keep(p[0]) !== keep(q[0])) out.push([180, p[1] + ((180 - p[0]) / (q[0] - p[0])) * (q[1] - p[1])])
    return out
  })
const close = (ring) => (ring.length ? [...ring, ring[0]] : ring)
function cut(polygon) {
  let offset = 0
  const ring = polygon[0].map(([x, y], i, all) => {
    if (i) {
      const step = x - all[i - 1][0]
      if (step > 180) offset -= 360
      if (step < -180) offset += 360
    }
    return [x + offset, y]
  })
  if (Math.min(...ring.map((p) => p[0])) < -180) for (const p of ring) p[0] += 360
  if (Math.max(...ring.map((p) => p[0])) <= 180) return [polygon]
  const west = [close(clip(ring, (x) => x <= 180))]
  const east = [close(clip(ring, (x) => x > 180)).map(([x, y]) => [x - 360, y])]
  return [west, east].filter((p) => p[0].length > 3)
}
const round = (polygon) => polygon.map((ring) => ring.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]))

const geo = topojson.feature(world, world.objects.countries)
geo.features = geo.features
  .filter((f) => f.properties.name !== 'Antarctica')
  .map((f) => {
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    return {
      type: 'Feature',
      properties: { name: iso.numericToAlpha3(String(f.id).padStart(3, '0')) ?? f.properties.name },
      geometry: { type: 'MultiPolygon', coordinates: polygons.flatMap(cut).map(round) },
    }
  })
fs.writeFileSync('public/world.json', JSON.stringify(geo))

const SHORT = { KOR: 'South Korea', TWN: 'Taiwan', NLD: 'Netherlands', GBR: 'United Kingdom' }
const names = Object.fromEntries(
  Object.entries(iso.getAlpha3Codes()).map(([a3, a2]) => [a3, [SHORT[a3] ?? iso.getName(a3, 'en', { select: 'alias' }), a2]]),
)
fs.writeFileSync('src/explore/countries.json', `${JSON.stringify(names)}\n`)
