# V1.1.0 开发交接

项目目录 more-last-fortress，分支 main。目标账号 morebyoutside。[公开仓库](https://github.com/morebyoutside/more-last-fortress) 已建立。没有改动其他 GitHub 或 Vercel 项目。

|阶段|状态|
|---|---|
|P0 战斗、存档与离线缓存|本地实现并通过逻辑和 Chromium 断网回归|
|P1 地图、成长、塔、英雄与难度|八章四档难度、十二项挑战、二周目和远征均有模拟记录|
|P2 美术、音频与体验|已接入本地资源，真实手机性能、交互和听感待验收|
|P3 测试与发布|已在 GitHub Pages 上线并通过 Chromium 离线回归，真机待验收|

## V1.1.0 失落大陆

[正式版本](https://github.com/morebyoutside/more-last-fortress/releases/tag/V1.1.0) 发布提交 38100c8，[工作流](https://github.com/morebyoutside/more-last-fortress/actions/runs/51736967712) 成功。原 GitHub Pages 网址可匿名访问，已通过发布后在线和断网回归。package-release.yml 是仅手动运行的打包步骤，核对提交、资源版本后向同名发行页追加附件，不能覆盖现有文件。

原站和仓库不变。回滚基线为 backup/pre-1.1.0，指向 97a1862。资料片分支 expansion/lost-continent。旧标签 V1.0.2 的游戏文件与基线相同。检查点按顺序为 7397700 迁移与模式状态、af41ef5 章节与图集编号、70a643d 规则和数值、b78a784 交互与视听、34ad17d 回归和两种发行目标。

恢复开发时先运行 npm test、node --expose-gc tests/stress.js，再构建 PWA、单文件和嵌入包。按 README 的方式复现旧版升级。上线后运行 node tests/pages.cjs 与 node tests/lost.cjs --live。测试中使用的隔离存档不能作为玩家存档发布。

需要回滚时，先导出新版数据。由备份标签在新分支构建旧程序用于隔离验证，不得强推覆盖历史。V1.0.2 不能解析版本 2 存档，直接把旧程序发布到原作用域有覆盖新版数据的风险。生产回退应保留当前存档保护和独立存储键，或先发布针对性修复。旧版原件可在新版设置中另行导出。

itch.io 的登录安全验证阻止了后台操作。只提供独立 ZIP、商店说明和测试场景截图，未更改网站、收款方式或定价。真实 iPhone 与 Android 仍需验收。

## V1.0.2 横屏面板修复

[发布任务](https://github.com/morebyoutside/more-last-fortress/actions/runs/51603437538) 已成功部署 2499004，版本标签 V1.0.2。正式站通过六组 Chromium 横屏安全区模拟、离线读档和战斗回归。GitHub Actions 提示部分操作声明使用 Node 20 并已切换至 Node 24 执行，后续维护时可更新工作流依赖。

面板按安全区可用宽高居中，标题和导航固定。正文独立滚动，主菜单在弹层开启期间无法接收操作。新增 tests/panels.cjs 模拟刘海屏和短屏浏览器。

## V1.0.1 触控修复

[发布任务](https://github.com/morebyoutside/more-last-fortress/actions/runs/51569167396) 已成功部署 cfea975。正式站的 Chromium 回归验证了全屏、边缘建塔、断网续战与重新读档。iPhone 和 Android 实机仍待验证。

## V1.0.0 首次发布记录

远端 main 的首个发布提交为 91b530d，已核实 V1.0.0 指向该提交。匿名访问仓库首页返回 HTTP 200。

[首次工作流](https://github.com/morebyoutside/more-last-fortress/actions/runs/51528646481) 的逻辑测试、250 波压力测试、构建及 Pages 制品上传均通过。首次部署返回 404，GitHub 提示先启用 Pages。当前集成调用 Pages 创建接口返回 HTTP 403。

## 发布成功

启用 Pages 后，[正式工作流](https://github.com/morebyoutside/more-last-fortress/actions/runs/51529278982) 完成构建、测试和部署。[游戏网址](https://morebyoutside.github.io/more-last-fortress/) 匿名访问返回 HTTP 200。部署提交 80dc2c8 与标签 V1.0.0 之间仅有文档变更。浏览器验证范围及待办见 TEST_REPORT.md。

源代码和媒体均已纳入 Git。dist 与 Last-Fortress.html 是可重复生成的产物。测试均使用独立浏览器会话。
