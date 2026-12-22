Build 708 (83900a9), 2026-12-22T07:46:56.557Z

Build 708: 3 run(s)

| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| idle | 5.29 | 10.0 | 36.1 | 0.00 | 15.0 | 0% | 0.00 | 0.00 | 380 | 104 | Land.drawPass 0.84, Walk.casters 0.32, Own.place 0.31, Walk.scene 0.29 |
| night | 4.75 | 7.40 | 15.4 | 0.00 | 0.00 | 0% | 0.00 | 0.00 | 377 | 105 | Land.drawPass 0.90, Own.place 0.37, Town.draw 0.34, Fauna.draw 0.26 |
| drive | 21.7 | 52.1 | 109 | 110 | 115 | 9% | 0.00 | 0.00 | 193 | 119 | Land.lightTick 4.93⚠️, Land.meshChunk 3.60⚠️, Wx.step 1.16, Land.update 1.01⚠️ |
| flight | 11.2 | 25.6 | 1174 | 34.9 | 89.9 | 0% | 0.00 | 0.00 | 67.0 | 113 | Rail.roads 2.24, Land.lodData 1.50, Folk.update 0.94, BigMap.sample 0.84 |
| tunnel | 14.0 | 33.7 | 217 | 35.0 | 55.0 | 0% | 0.00 | 0.00 | 419 | 136 | Land.drawPass 1.95, Land.meshChunk 1.49⚠️, Town.update 1.05⚠️, Land.lightTick 1.00 |
| taxi | 9.31 | 18.2 | 107 | 20.0 | 64.0 | 0% | 0.00 | 0.00 | 446 | 139 | Town.update 1.81⚠️, Land.drawPass 0.92, Land.lodData 0.51, Walk.casters 0.44 |
| cold | 10.2 | 21.9 | 64.6 | 20.0 | 70.0 | 16% | 0.00 | 0.00 | 198 | 122 | Navi.step 2.15, Wx.step 1.03, Land.meshChunk 0.96, BigMap.sample 0.76 |
| map | 7.05 | 15.7 | 37.0 | 0.00 | 22.4 | 0% | 0.00 | 0.00 | 122 | 120 | BigMap.sample 1.10, Land.drawFurn 0.66, BigMap.place 0.64, Walk.scene 0.23 |

Over budget (ms/frame, budget): drive Land.lightTick 4.93 > 1 · drive Land.meshChunk 3.60 > 1 · taxi Town.update 1.81 > 1 · tunnel Land.meshChunk 1.49 > 1 · tunnel Town.update 1.05 > 1 · drive Land.update 1.01 > 1
