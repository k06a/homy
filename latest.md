Build 659 (55f5b54), 2026-12-18T06:54:42.121Z

Build 659: 3 run(s)

| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| idle | 8.37 | 15.7 | 70.1 | 22.5 | 89.9 | 0% | 0.00 | 0.00 | 383 | 109 | Land.drawPass 1.19, Air.step 0.65, Town.draw 0.51, Town.update 0.50 |
| night | 7.35 | 12.9 | 43.6 | 0.00 | 18.0 | 0% | 0.00 | 0.00 | 379 | 109 | Land.drawPass 1.26, Town.draw 0.58, Own.place 0.47, Town.update 0.40 |
| drive | 49.9 | 91.4 | 286 | 363 | 14.9 | 56% | 0.00 | 0.00 | 151 | 110 | Land.lightTick 15.1⚠️, Land.meshChunk 4.39⚠️, Mill.update 3.01, Nest.update 2.29 |
| flight | 28.6 | 69.9 | 494 | 94.8 | 59.9 | 0% | 0.00 | 0.00 | 65.0 | 119 | Plane.update 4.32, Land.lodData 3.86, Nest.update 2.43, Settle.step 2.15 |
| tunnel | 34.0 | 70.3 | 177 | 210 | 9.98 | 0% | 0.00 | 0.00 | 530 | 158 | Town.update 9.43⚠️, Town.draw 2.58⚠️, Land.drawPass 2.41, Land.lightTick 2.34⚠️ |
| taxi | 16.1 | 34.1 | 165 | 31.9 | 63.7 | 0% | 0.00 | 0.00 | 420 | 153 | Town.update 2.98⚠️, Land.drawPass 1.72, Land.lodData 1.27, Land.lightTick 0.73 |
| cold | 18.0 | 47.1 | 141 | 65.7 | 106 | 30% | 0.00 | 0.00 | 177 | 140 | Navi.step 2.61, Land.meshChunk 2.12⚠️, Land.lightTick 1.63⚠️, Land.drawPass 1.13 |
| map | 18.4 | 40.6 | 451 | 15.0 | 30.0 | 0% | 0.00 | 0.00 | 121 | 130 | BigMap.sample 3.77, BigMap.place 1.39, Land.drawFurn 1.12, Rail.roads 0.98 |

Over budget (ms/frame, budget): drive Land.lightTick 15.09 > 1 · tunnel Town.update 9.43 > 1 · drive Land.meshChunk 4.39 > 1 · taxi Town.update 2.98 > 1 · tunnel Town.draw 2.58 > 1 · tunnel Land.lightTick 2.34 > 1 · drive Land.update 2.28 > 1 · cold Land.meshChunk 2.12 > 1
