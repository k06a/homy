Build 663 (c050009), 2026-12-20T06:45:21.691Z

Build 663: 3 run(s)

| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| idle | 9.15 | 18.4 | 216 | 30.0 | 89.9 | 0% | 0.00 | 0.00 | 385 | 108 | Land.drawPass 1.29, Mill.update 0.65, Air.step 0.64, Town.update 0.57 |
| night | 7.62 | 13.0 | 41.1 | 0.00 | 24.0 | 0% | 0.00 | 0.00 | 388 | 108 | Land.drawPass 1.40, Town.draw 0.58, Town.update 0.57, Own.place 0.50 |
| drive | 49.3 | 102 | 472 | 339 | 30.0 | 86% | 0.00 | 0.00 | 138 | 99.2 | Land.lightTick 14.1⚠️, Mill.update 3.21, Nest.update 2.72, Settle.step 2.56 |
| flight | 34.0 | 77.2 | 623 | 135 | 49.9 | 0% | 0.00 | 0.00 | 66.0 | 120 | Plane.update 5.31, Land.lodData 4.93, Nest.update 3.37, Settle.step 3.28 |
| tunnel | 41.3 | 74.2 | 111 | 265 | 0.00 | 0% | 0.00 | 0.00 | 428 | 157 | Town.update 8.67⚠️, Settle.step 3.15, Land.lightTick 3.01⚠️, Town.draw 2.54⚠️ |
| taxi | 19.6 | 41.4 | 158 | 43.9 | 55.9 | 0% | 0.00 | 0.00 | 414 | 154 | Town.update 3.59⚠️, Land.drawPass 1.97, Land.lodData 1.62, Land.lightTick 0.81 |
| cold | 18.0 | 40.6 | 117 | 52.9 | 65.8 | 32% | 0.00 | 0.00 | 184 | 140 | Navi.step 2.77, Land.meshChunk 2.18⚠️, Land.lightTick 1.22⚠️, Land.update 1.20⚠️ |
| map | 20.0 | 38.8 | 579 | 29.9 | 30.0 | 0% | 0.00 | 0.00 | 115 | 131 | BigMap.sample 5.02, BigMap.place 1.34, Land.drawFurn 1.24, Rail.roads 1.05 |

Over budget (ms/frame, budget): drive Land.lightTick 14.08 > 1 · tunnel Town.update 8.67 > 1 · taxi Town.update 3.59 > 1 · tunnel Land.lightTick 3.01 > 1 · tunnel Town.draw 2.54 > 1 · drive Land.update 2.51 > 1 · drive Land.meshChunk 2.44 > 1 · tunnel Land.meshChunk 2.44 > 1
