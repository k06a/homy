Build 659 (55f5b54), 2026-12-19T06:37:21.157Z

Build 659: 3 run(s)

| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| idle | 9.51 | 18.4 | 87.9 | 29.9 | 74.8 | 0% | 0.00 | 0.00 | 383 | 109 | Land.drawPass 1.29, Air.step 0.78, Town.update 0.66, Town.draw 0.54 |
| night | 8.40 | 14.6 | 42.2 | 0.00 | 5.99 | 0% | 0.00 | 0.00 | 383 | 109 | Land.drawPass 1.48, Town.update 0.67, Town.draw 0.67, Own.place 0.54 |
| drive | 55.5 | 114 | 489 | 319 | 20.0 | 84% | 0.00 | 0.00 | 138 | 99.7 | Land.lightTick 15.8⚠️, Mill.update 3.88, Nest.update 3.53, Land.meshChunk 3.52⚠️ |
| flight | 37.3 | 86.8 | 721 | 149 | 54.6 | 0% | 0.00 | 0.00 | 62.0 | 116 | Plane.update 6.01, Land.lodData 4.89, Nest.update 3.75, Settle.step 2.65 |
| tunnel | 45.2 | 91.3 | 154 | 314 | 4.99 | 0% | 0.00 | 0.00 | 521 | 156 | Town.update 13.7⚠️, Town.draw 3.88⚠️, Land.lightTick 3.42⚠️, Land.meshChunk 3.04⚠️ |
| taxi | 19.2 | 41.7 | 171 | 51.9 | 47.9 | 0% | 0.00 | 0.00 | 413 | 148 | Town.update 3.62⚠️, Land.drawPass 2.04, Land.lodData 1.73, Land.lightTick 0.80 |
| cold | 19.8 | 40.6 | 134 | 58.3 | 51.6 | 31% | 0.00 | 0.00 | 182 | 135 | Navi.step 3.14, Land.meshChunk 2.10⚠️, Land.lightTick 1.45⚠️, Land.drawPass 1.28 |
| map | 15.4 | 38.2 | 573 | 15.0 | 30.0 | 0% | 0.00 | 0.00 | 89.0 | 125 | BigMap.sample 4.13, BigMap.place 1.30, Land.drawFurn 0.89, Rail.roads 0.75 |

Over budget (ms/frame, budget): drive Land.lightTick 15.85 > 1 · tunnel Town.update 13.73 > 1 · tunnel Town.draw 3.88 > 1 · taxi Town.update 3.62 > 1 · drive Land.meshChunk 3.52 > 1 · tunnel Land.lightTick 3.42 > 1 · tunnel Land.meshChunk 3.04 > 1 · drive Land.update 2.76 > 1
