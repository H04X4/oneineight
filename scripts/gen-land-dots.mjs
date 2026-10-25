// Генерирует равномерную сетку точек суши для глобуса (запускается один раз при сборке данных).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { geoContains } from 'd3-geo'
import { feature } from 'topojson-client'

const require = createRequire(import.meta.url)
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/land-110m.json'), 'utf8'))
const land = feature(topo, topo.objects.land)
const STEP = 1.9
const out = []
for (let lat = -58; lat <= 78; lat += STEP) {
  const lonStep = STEP / Math.max(0.25, Math.cos((lat * Math.PI) / 180))
  for (let lon = -180; lon < 180; lon += lonStep) {
    if (geoContains(land, [lon, lat])) out.push(Math.round(lon * 10) / 10, Math.round(lat * 10) / 10)
  }
}
writeFileSync(process.argv[2], JSON.stringify(out))
console.log('dots:', out.length / 2)
