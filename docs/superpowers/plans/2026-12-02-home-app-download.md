# 首页下载入口实施计划

> 使用现有 Vue H5 实现并验证；不修改安卓包和现有下载页面。

**目标：** 网页首页右上角显示圆角安卓下载按钮，商圈 App 内及非首页隐藏。

**结构：** 复用 `App.vue` 的 `tab` 和 `nativeApp`，链接现有 `/android-download/`；在 `style.css` 中针对窄屏调整标题布局。

**技术：** Vue 3、CSS、Vite、Playwright CLI。

## 任务

- [ ] 以手机视口运行浏览器验证：普通网页出现下载链接、地址为 `/android-download/`；当前版本应先失败。
- [ ] 在 `packages/h5/src/App.vue` 添加 `tab === 'shop' && !nativeApp` 条件链接。
- [ ] 在 `packages/h5/src/style.css` 添加右上角圆角样式，并在 320px 窄屏避免标题和按钮重叠。
- [ ] 验证普通网页显示、模拟 `CymNative.postMessage` 时隐藏、离开首页隐藏；检查 320px 和 360px 视口及链接跳转。
- [ ] 运行 `corepack pnpm test` 和 `corepack pnpm --filter @cym/h5 build`；报告 App 真机覆盖范围。
