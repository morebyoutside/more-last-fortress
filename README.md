# 孤城：最后防线 · Last Fortress

More Game Studio · V1.0.2 · 简体中文 · 横屏塔防

**[打开游戏](https://morebyoutside.github.io/more-last-fortress/)**　·　[部署记录](https://github.com/morebyoutside/more-last-fortress/actions/runs/51529278982)

![孤城](game/assets/cover.webp)

黑雾吞没大陆，难民正沿着林间古道赶来。你要在三座前线城堡布防，用元素共鸣阻止暗影大军。游戏免费，无广告、无内购、无账号、无追踪。运行时不访问第三方服务。战果、资源与进度保存在本机。

## 开始游戏

1. 打开已部署的 HTTPS 首页，横屏进入战役。初次游玩建议选择翡翠森林、皇家骑士和休闲难度。
2. 点上方「敌情」检查下一波。点弯道旁的加号，选择塔型，点击面板底部金色「建造」键，或再点一次选中的塔型。优先考虑森林内侧两个弯道的雷电与冰霜，攒钱在后段补重炮或弓箭。点击已建塔可升级、调整目标或按投入的七成出售。同类塔从第三座起降低全体同类输出。
3. 点「迎战」。右上可暂停、切换倍速和全屏。点放大镜放大地图，再点一次恢复全景。放大后单指拖动，双指捏合也能缩放。移到后台或转为竖屏会中止正在进行的战斗。
4. 英雄自动普攻。骑士、祭司的技能直接作用于城堡。射手、法师的技能以及全局陨星需要再点地图选定区域。瞄准时右下可取消。图鉴内有克制关系和共鸣数值。
5. 每两波选一次强化，每五波迎战首领。守完 15 波收复当前章节。暂停页可带存档返回，或按已守住波次结算。重新开始会放弃当局收益。结算才发放战功并推进英雄解锁。
6. 在主菜单右下角进入科技、图鉴或战绩。上下滑动查看内容，用左上角返回上一级或点右上角「×」回主城。无尽模式按已解锁地图开放，最高完整波数与最高分独立记录。

## 全屏与更新

点主菜单右上角「全屏」，或在战场上点暂停键旁的四角图标。再次点击可退出。受浏览器限制不能直接全屏时，尤其在 iPhone 上，建议从 Safari 添加到主屏幕后启动。浏览器和主屏幕应用可能不共享存档，请先导出。

已安装旧版本时，先联网打开，等待更新下载完毕，关闭所有游戏窗口后重新打开。核对左下角显示 V1.0.2。不要清除网站数据，以免丢失存档。

## 离线安装

- iPhone 用 Safari 打开 HTTPS 地址，点「分享 → 添加到主屏幕」。Android 用 Chrome 菜单的「安装应用」或「添加到主屏幕」。Mac、Windows 可用支持安装的浏览器，也可直接在同一浏览器内游玩。
- 安装后务必从主屏幕联网启动一次。不同浏览器和独立应用可能不共享数据。看到「离线游戏已准备完成」后，关闭窗口，开飞行模式重新进入，核对战绩与进度。左下状态和「设置 → 离线安装」可查看校验结果或重试。
- 关闭所有游戏窗口再重新打开以切换已下载的新版本。系统清理、隐私模式、空间不足或卸载可能导致资源和存档丢失。请定期导出 JSON，跨设备、跨域或从预览迁移到正式站时手动导入。游戏不会上传存档。
- 额外的 Last-Fortress.html 是桌面单文件版，包含全部媒体，无需安装或联机。在支持 import map 的现代桌面浏览器中打开。文件地址存储行为由浏览器决定，移动文件前请导出。手机安装使用上面的 PWA 流程。

## 构建与验证

需要 Node.js 22 或更新版本。核心构建和逻辑测试只用 Node 内置模块。运行以下命令。

```sh
npm test
node --expose-gc tests/stress.js
npm run build
node portable.js
python3 -m http.server 3000 --directory dist --bind 127.0.0.1
```

打开 http://localhost:3000/ 。不要直接打开 game/index.html，Service Worker 要求安全来源。手机访问一般局域网 HTTP 地址无法安装离线缓存。

浏览器测试需要 Playwright 与 Chromium。开发环境实测 Playwright 1.62.1，测试脚本默认使用 /usr/bin/chromium，可用环境变量 CHROME 指定可信浏览器的可执行文件。只在隔离的测试环境中运行脚本，脚本使用无沙箱的测试浏览器。安装测试依赖不会改变静态构建。

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npm run browser
node tests/touch.cjs
node tests/panels.cjs
node tests/portable.cjs
```

## 发布

[公开源码](https://github.com/morebyoutside/more-last-fortress) 和 [V1.0.2 标签](https://github.com/morebyoutside/more-last-fortress/tree/V1.0.2) 已上传。发布进度见 [进度记录](DEVELOPMENT_STATUS.md)。Pages 已启用 GitHub Actions。推送 main 会自动构建和发布。运行 node tests/pages.cjs 可在独立 Chromium 会话中对正式站点进行匿名访问及离线回归。运行 node tests/panels.cjs --live 可在独立浏览器内测试正式站点的横屏安全区、左右返回键、图鉴详情和长战绩列表。工作流运行逻辑测试和压力测试，发布 dist，不上传测试夹具或单文件版。无需域名、Vercel、数据库或付费服务。

静态文件全部使用相对 URL，部署时保留目录结构和尾部斜线。游戏运行时不需要 Node 或 Python。项目内图片由图像生成工具为本作生成，音频来自 Sound，已转为本地 MP3。道路、光效、徽记与图标为本项目绘制或从生成的图集中裁切。字体来自操作系统。未引入商业游戏素材或在线资产。生成内容未做第三方权利的独立法律审查。

## 项目导航

- [设计与架构](GAME_DESIGN.md) 记录规则、平衡、状态机及扩展点。
- [测试报告](TEST_REPORT.md) 记录真实运行条件和待验证项。
- [更新记录](CHANGELOG.md) 和 [开发状态](DEVELOPMENT_STATUS.md) 用于交接。
