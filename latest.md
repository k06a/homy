Build 686 (58eb93b), 2026-12-21T07:31:00.628Z

Build 686: 3 run(s)

| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| idle | 6.96 | 11.6 | 39.9 | 0.00 | 37.4 | 0% | 0.00 | 0.00 | 386 | 104 | Land.drawPass 1.12, Town.update 0.51, Own.place 0.40, Town.draw 0.40 |
| night | 5.91 | 9.10 | 20.4 | 0.00 | 5.99 | 0% | 0.00 | 0.00 | 373 | 105 | Land.drawPass 1.10, Town.update 0.42, Town.draw 0.41, Own.place 0.36 |
| drive | 35.4 | 67.9 | 324 | 239 | 29.9 | 18% | 0.00 | 0.00 | 204 | 109 | Land.lightTick 8.09⚠️, Land.meshChunk 4.32⚠️, Settle.step 2.37, Train.update 1.37 |
| flight | 16.8 | 39.3 | 154 | 64.8 | 79.8 | 0% | 0.00 | 0.00 | 74.0 | 118 | Land.lodData 1.94, Settle.step 1.71, Town.update 1.17⚠️, Nest.update 0.83 |
| tunnel | 23.0 | 52.6 | 240 | 130 | 15.0 | 0% | 0.00 | 0.00 | 567 | 148 | Town.update 6.66⚠️, Land.drawPass 2.02, Town.draw 1.79⚠️, Land.meshChunk 1.39⚠️ |
| taxi | 10.1 | 19.8 | 102 | 16.0 | 64.0 | 0% | 0.00 | 0.00 | 433 | 144 | Town.update 2.00⚠️, Land.drawPass 1.04, Land.lodData 0.47, Walk.casters 0.37 |
| cold | 11.5 | 32.3 | 115 | 50.0 | 120 | 27% | 0.00 | 0.00 | 197 | 131 | Navi.step 2.10, Land.meshChunk 1.47⚠️, Wx.step 1.23, Land.drawPass 0.94 |
| map | 11.7 | 29.2 | 149 | 15.0 | 44.9 | 0% | 0.00 | 0.00 | 128 | 124 | BigMap.sample 1.60, Land.drawFurn 0.83, Rail.roads 0.77, BigMap.place 0.72 |

Over budget (ms/frame, budget): drive Land.lightTick 8.09 > 1 · tunnel Town.update 6.66 > 1 · drive Land.meshChunk 4.32 > 1 · taxi Town.update 2.00 > 1 · tunnel Town.draw 1.79 > 1 · cold Land.meshChunk 1.47 > 1 · tunnel Land.meshChunk 1.39 > 1 · flight Town.update 1.17 > 1
