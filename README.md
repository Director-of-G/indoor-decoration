# 石景山机器人实验室 · 202

在浏览器中编辑实验室布置并进行三维漫游。支持桌椅尺寸调整、设备联动、方案 JSON 导入导出和 GLB 导出。

[布局编辑器](https://director-of-g.github.io/indoor-decoration/) · [室内漫游](https://director-of-g.github.io/indoor-decoration/#walk)

## 运行

使用支持 WebGL 2 和 DecompressionStream 的现代浏览器。在项目根目录启动静态 HTTP 服务。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

访问 http://127.0.0.1:8080/ 。直接双击 HTML 时浏览器会限制模型和 Worker 的加载。

## 使用

- 拖动物件移动，通过圆柄旋转，右键拖动平移，滚轮缩放。Ctrl + Z 撤销。
- 室内漫游时按 W A S D 移动，拖动环视。高画质模式在停下后恢复完整分辨率及倒影。
- 草稿和版本只存于当前浏览器。迁移到另一个设备或站点前，请导出方案 JSON。
- 空房对照、园区外景和实时光照仅用于预览。尺寸、家具外观、设备与机电点位用于布置估算。

## 维护

仓库包含可直接部署的静态文件。主分支为 `main`，`gh-pages` 分支从根目录发布。更新时保持两者快进同步。

```sh
git push origin main main:gh-pages
```

`studio.js` 包含 WebGL 渲染和编辑逻辑。`delivery.js` 调度分级加载，`decoder.js` 在 Web Worker 中解压几何。模型资源按内容哈希命名，`models.json` 是加载入口。完整模型会在首屏可用后加载，在省流量模式下按需加载。近景和导出使用高精度层。

若持有包含家具模板的原始编辑器模型包，可以用 Python 和 NumPy 重新打包。

```sh
python3 tools/pack.py path/to/interior.gz
```

机器人模型来源和许可见 [NOTICE.txt](NOTICE.txt)。
