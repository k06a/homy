Build 713 (6d6b83b), 2026-12-23T07:31:31.994Z

Build 713: 3 run(s)

| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| idle | 5.47 | 9.30 | 31.4 | 0.00 | 15.0 | 0% | 0.00 | 0.00 | 377 | 105 | Land.drawPass 0.94, Own.place 0.36, Walk.scene 0.35, Walk.casters 0.29 |
| night | 5.11 | 7.80 | 24.0 | 0.00 | 5.99 | 0% | 0.00 | 0.00 | 377 | 105 | Land.drawPass 0.96, Own.place 0.37, Town.draw 0.37, Fauna.draw 0.23 |
| drive | 24.2 | 54.4 | 135 | 105 | 64.7 | 15% | 0.00 | 0.00 | 187 | 119 | Land.lightTick 5.40⚠️, Land.meshChunk 3.80⚠️, Land.update 1.13⚠️, Wx.step 1.10 |
| flight | 13.1 | 28.5 | 1192 | 34.9 | 89.8 | 0% | 0.00 | 0.00 | 59.0 | 113 | Rail.roads 2.50, Land.lodData 1.50, Folk.update 1.08, BigMap.sample 0.87 |
| tunnel | 14.7 | 35.3 | 198 | 40.0 | 40.0 | 0% | 0.00 | 0.00 | 411 | 143 | Land.drawPass 2.10, Land.meshChunk 1.44⚠️, Town.update 1.14⚠️, Wx.step 1.10 |
| taxi | 9.70 | 19.0 | 112 | 23.9 | 63.9 | 0% | 0.00 | 0.00 | 432 | 138 | Town.update 1.74⚠️, Land.drawPass 0.96, Land.lodData 0.51, Walk.casters 0.42 |
| cold | 9.74 | 20.3 | 88.0 | 40.0 | 60.0 | 15% | 0.00 | 0.00 | 219 | 119 | Navi.step 2.08, Land.meshChunk 0.92, Wx.step 0.84, Land.drawPass 0.83 |
| map | 7.47 | 18.0 | 39.1 | 0.00 | 30.0 | 0% | 0.00 | 0.00 | 117 | 118 | BigMap.sample 1.15, BigMap.place 0.70, Land.drawFurn 0.54, Minimap.compose 0.27 |

Over budget (ms/frame, budget): drive Land.lightTick 5.40 > 1 · drive Land.meshChunk 3.80 > 1 · taxi Town.update 1.74 > 1 · tunnel Land.meshChunk 1.44 > 1 · tunnel Town.update 1.14 > 1 · drive Land.update 1.13 > 1 · tunnel Land.lightTick 1.07 > 1
