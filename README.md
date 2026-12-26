# Motion Trace

After downloading and extracting the repository, open the [new workspace](studio/index.html) in your browser. Load the example with jitter at the end and advance one frame at a time. The [original interface](index.html) and [architecture diagram](studio/architecture.html) also open locally.

Capture one-dimensional motion from a screen recording or a measured trajectory. Reuse its timing, overshoot and rebound on another control, compare interface prototypes, or teach time-domain response. This is an offline browser tool with no external dependencies.

![motion-trace in the browser](docs/preview.jpg)

## First run

Open `index.html` in a modern browser. Try the three synthetic examples or import `samples/bounce.csv`. The sample first reaches its goal at 140 ms, peaks at 180 ms with 12% overshoot and ends at 540 ms. A 50 px move therefore peaks at 56 px. Preview the motion, choose X or Y, change the signed travel and adjust the maximum error.

- **Recording** — use a browser-decodable local video (up to 250 MiB). Choose a 0.1–5 s window from release to rest. Click *inside* a solid-colored moving region on the first frame. Select its axis, RGB tolerance and approximate seek rate, then press **提取轨迹**. Inspect the curve before reusing it. Close the clip to cancel a running scan.
- **CSV** — two comma-separated numeric columns, optional header `time_ms,position`, 3–5,000 rows and at most 1 MiB. Times must increase, with gaps of at least 0.0001 ms. The selected duration must be 1–60,000 ms. Constant endpoint displacement cannot be normalized. No quoted cells.
- **Output** — save CSS, a Web Animations JSON object, or the original sampled CSV. The CSS applies `.traced-motion`, using a transform and a reduced-motion fallback. Wrap an element if it already has its own transform. JSON usage after parsing the downloaded file as `motion`:

```js
element.animate(motion.keyframes, motion.options)
```

## Model and architecture

1. `video.js` seeks a local media element. `tracker.js` finds four-connected components within a Euclidean RGB threshold. The clicked component seeds the track. Subsequent matches favor small along-axis displacement, stronger cross-axis continuity and similar area. Detection uses a working image up to 720 × 540 and returns positions in source-pixel units.
2. `trace.js` normalizes each sample to (x − x₀) / (xₙ − x₀), so reversed motion is supported. The final sample defines the target. The first crossing is linearly interpolated. Settling is the last entry into ±2% with at least 60 ms of subsequent evidence. Peaks and flat turning points are retained, then an iterative subdivision splits at the largest position error at the original sample times.
3. `plot.js` draws the source curve and exported nodes. `app.js` owns cancellation, preview, clipboard fallback and downloads. Preview travel is scaled to fit. The output keeps the original duration and requested pixel distance.

## Verification and limits

Run `node --test` with Node.js 20+ for sample timing, error bounds, reverse travel, invalid inputs and a color distractor. For a browser check, record a colored block that moves 100 px, overshoots by 20 px, then settles. Trim the idle tail, import, and inspect the sampled CSV. The reported peak should approach 20% if a requested frame captures the peak.

Browser seeks use requested timestamps and can miss or repeat actual frames, especially in compressed or variable-rate clips. Very small regions, other objects of the same color, occlusion and moving backgrounds may break or misdirect a track. A failed import preserves the previous curve. The recovered path is a sampled observation, not a unique identification of a controller. Possible next steps include decoder timestamps, manual correction anchors and multi-axis paths.

## 中文使用说明

双击 `index.html`，可用快回弹、慢回弹、末尾抖动三个样例，或导入 `samples/bounce.csv`。样例在 140 ms 首次到达，180 ms 达峰，越界 12%，总时长 540 ms。把目标行程设为 50 px，峰值仍保留比例，达到 56 px。适用于前端动效复用、原型对照和响应曲线教学。

打开浏览器可解码的本地录屏，截取松手到停稳的 0.1 至 5 秒。点选第一帧纯色条的内部，选横向或纵向，调整色差，再提取轨迹。点击关闭录屏可取消跟踪。数据导入采用毫秒时间与位置两列，3–5,000 点，时间必须递增。首末位移为零时无法归一。下载 CSS 后给控件加 `.traced-motion`，已有变换的控件可套外层。关键帧 JSON 可按上文交给 Web Animations API，也能保存原始采样 CSV。

`video.js` 负责视频定位，`tracker.js` 提取与所选颜色接近的连通区域。`trace.js` 按首末位移归一，保留峰谷，在超出误差限的采样点继续细分。`plot.js` 与 `app.js` 负责绘图、预览和导出。末帧位置定义为终点，进入 ±2% 后还需至少 60 ms 才能报告稳定时间。

用 Node.js 20+ 执行 `node --test`。另可录下一个移动 100 px、冲过 20 px 后停稳的色块，检查读数。时间采用浏览器请求定位值，可能重复或跳过视频帧。同色干扰、遮挡和变色均可能误跟踪，需回看采样结果。后续可扩展到按解码时间戳提取、手动修正锚点和二维路径。
