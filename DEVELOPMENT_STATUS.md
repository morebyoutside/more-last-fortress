# V1.0.0 开发交接

项目目录 more-last-fortress，分支 main。目标账号 morebyoutside。[公开仓库](https://github.com/morebyoutside/more-last-fortress) 已建立。没有改动其他 GitHub 或 Vercel 项目。

|阶段|状态|
|---|---|
|P0 战斗、存档与离线缓存|本地实现并通过逻辑和 Chromium 断网回归|
|P1 地图、成长、塔、英雄与难度|十二个战役条件有通关记录|
|P2 美术、音频与体验|已接入本地资源，真实手机性能、交互和听感待验收|
|P3 测试与发布|本地套件通过，未上线，未验证真机|

## 首次发布记录

远端 main 的首个发布提交为 91b530d，已核实 V1.0.0 指向该提交。匿名访问仓库首页返回 HTTP 200。

[首次工作流](https://github.com/morebyoutside/more-last-fortress/actions/runs/51528646481) 的逻辑测试、250 波压力测试、构建及 Pages 制品上传均通过。首次部署返回 404，GitHub 提示先启用 Pages。当前集成调用 Pages 创建接口返回 HTTP 403。

## 后续检查

1. 在[本仓库的 Pages 设置](https://github.com/morebyoutside/more-last-fortress/settings/pages)中将 Source 设为 GitHub Actions。只使用公开仓库免费托管。
2. 运行 pages.yml，检查部署结果。使用匿名浏览器验证正式地址、32 项资源、离线重开和存档。
3. 补充 iOS、Android 及桌面实机验证，结果记录在 TEST_REPORT.md。

源代码和媒体均已纳入 Git。dist 与 Last-Fortress.html 是可重复生成的产物。浏览器测试用本机随机端口，不读取用户浏览器或真实存档。
