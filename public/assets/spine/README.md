# Glassborne Spine 帧切换包

`glassborne-frame-swap.json` 和 `glassborne-frame-swap.atlas` 描述一个单槽位、四个区域附件的 Spine 4.2 帧切换动画：`idle`、`move`、`cast`、`hurt`。

- 纹理：同目录上一级的 `../characters/glassborne-actions.png`。导入 Spine 前，请将该 PNG 复制到 atlas 同目录，或在 Spine Editor 中重新链接纹理。
- 浏览器运行时：首版使用同目录上一级的四张 WebP 分帧，它们更适合低端移动设备的轻量预览；不加载 Spine Runtime。
- 美术续作：此包不是骨骼变形动画。将四个区域附件转为绑定后的身体部件、补 root / torso / head / arms / crystal-orbit 骨骼与网格权重，再重新导出二进制 Spine 资源。

这样保证了“先生成图、可立刻在游戏中使用；再由 Spine 逐步精修”的资产路径，不把生成图误报成已完成的骨骼动画。
