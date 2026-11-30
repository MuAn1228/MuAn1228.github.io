# 项目交接说明（Handoff）

## 项目概况
- 这是一个 Hexo 博客项目（Hexo 8.x + Butterfly 5.7.0 主题）。
- 仓库：https://github.com/MuAn1228/MuAn1228.github.io
- 线上地址：https://MuAn1228.github.io/
- 本地项目根目录：`D:\blog`（Windows）。
- 注意：你的终端/工作目录可能默认不在 `D:\blog`（例如可能在 `d:\code\trae_blog\blog`）。执行任何命令前先确认并切换到 `D:\blog`。

## 构建 / 预览 / 部署
- 本地预览：`hexo clean && hexo s`（默认 http://localhost:4000）
- 部署：`git push origin source:main`（本地分支 `source` → 远端 `main`）。**工作流已改为 push main 自动触发**（2026-08-24 起，提交 9677906），推送后约 1-2 分钟自动部署完成，无需手动触发。**不要使用 `hexo d`**。可用匿名 API 查状态：`https://api.github.com/repos/MuAn1228/MuAn1228.github.io/actions/runs?per_page=1`。
- 提交前务必本地预览验证。

## 工程约定
- 文件名只能使用 ASCII 字符（中文文件名会导致 Hexo 500 错误）。
- 自定义 JS 放在 `source/js/`，自定义 CSS 集中在 `source/css/custom.css`。
- 主题脚本注入点：`_config.butterfly.yml` 的 `inject.bottom`。
- **页面级资源按需加载（2026-08-26）**：`inject.bottom` 只保留轻量脚本；重型脚本由 `source/js/page-assets.js` 统一管理——①首页独占特效（three.min.js / vanta.birds / hero-3d / marquee / github-heatmap）仅首页加载；②音乐引擎（APlayer.min.js + music-playlist.js）与 3D 标签云（tagcanvas.min.js + tagcloud.js）在浏览器空闲（requestIdleCallback）时再加载，不阻塞首屏。**改页面功能时不要把重型脚本塞回全局 inject。**
- **页面内联 `<script src>` 特效脚本不要加 `defer`**（books-ascii-title / pixel-snow / travel-reel 的 defer 已于 2026-08-24 移除，提交 5f0a8bf）——defer 会让特效脚本晚于依赖脚本执行，造成加载时序问题。games/books/movies/arcade 等 3D 页面单独加的 `three.min.js` 带 `defer` 是例外（这些特效脚本自身有轮询等待 THREE 或 init 挂在 DOMContentLoaded，defer 先于它执行）。

## 关键自定义功能（canvas 特效）
| 文件 | 作用 |
| --- | --- |
| `source/js/letterglitch.js` | 展示页：标题字母故障效果 |
| `source/js/game-ballpit.js` | 游戏页顶部：3D 球池（球体贴图用游戏封面） |
| `source/js/driftwall.js` | 书籍页：漂移墙效果 |
| `source/js/name-particles.js` | 大多数页标题：粒子文本（鼠标排斥） |
| `source/js/pixel-snow.js` | 电影页标题横幅：像素雪背景 |
| `source/js/travel-reel.js` | 旅行页标题横幅：胶片画廊（React Bits Pro ReelGallery 原生 JS 复刻，倾斜胶片条随滚动漂移） |
| `source/js/cursor.js` | 鼠标指针：RGB Cursor Dark 动画（不再有紫色光点） |
| `source/js/blackhole.js` | 展示页(`/showcase/`)顶部：Three.js 黑洞 hero（吸积盘+引力透镜+缩放运镜，左键旋转/右键平移/滚轮缩放） |

## 看板娘：博客版小鲸鱼（2026-10-24，替换 Live2D）
- 参考 `https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget`，但**不是照搬**：原项目是 1.14MB 的 DSH 宿主插件（依赖 `/dsh-whale/*`、DeepSeek 余额与记账接口）。博客版是重写，去掉了余额/记账/DSH 接口与资源管理，只保留小鲸鱼角色、气泡、拖拽吸附、左贴镜像、按压 Q 弹、按压音效，并把气泡改成博客场景：①问候（时段问候 + 当前时间 + 日期/页面语境）②随机台词 ③站内导航（展示/旅行/音乐/游戏/关于本站/交易）。
- 文件：`source/js/whale-widget.js`（IIFE，逻辑）、`source/css/whale-widget.css`（样式，注入 `inject.head`）、角色图 `source/img/whale/whale-maid.webp`（610×610，37KB，由原项目 PNG 转 WebP）、音效 `source/media/whale/press.mp3` / `release.mp3`（合计 9KB，首次按压时才创建 Audio，不预加载）。
- 主题注入：`_config.butterfly.yml` 的 `inject.head` 引入 CSS、`inject.bottom` 引入 JS（`?v=N`，改文件必须 bump）。**不要移回 `inject.head` 的 preload 写法，也不要重新引入 Live2D。**
- 几何：根节点正方形，尺寸 `clamp(122px, calc(min(250px, min(100vw,100vh)*0.28) * scale), 625px)`，默认 `scale=0.9`；气泡 SVG `viewBox 0 0 1026 700`，鲸鱼图在根节点右下 `59.45%`；文字块 `left:44.25%; top:38%; width:66%; height:64%`。贴右时留 `RIGHT_GAP=60px` 给 Butterfly `#rightside` 工具栏让位；其他边 `MARGIN=8px`。四边 1/4 区吸附，贴左整体 `scaleX(-1)`、文字单独镜像回来。
- **透明区域点穿**：`.whale-img` 是 `pointer-events:none`，脚本在图片 load 后用 canvas 生成 alpha 命中图，文档级 `pointerdown` 只有命中不透明像素才拦截/拖拽；否则点击穿透到页面。不要改成直接给图片 `pointer-events:auto`，会挡住右下角工具栏。
- 状态：`localStorage` 键 `blog-whale-v1`（scale/sound/h/v/x/y），`sessionStorage` 键 `blog-whale-hidden`（本次浏览隐藏，关标签页恢复）。右键鲸鱼也能打开设置菜单（大小 60–200%、按压音效、回到右下角、隐藏）。
- 页面适配：交易页 `html:has(.gmt-term) #whale-widget` 始终隐藏。博客小屋已于 2026-11-17 删除，相关隐藏规则已移除。暗色模式用白底蓝描边气泡 + 白色菜单，不依赖主题变量。
- 已删除 Live2D：`source/js/live2d.js`、`source/lib/live2d/`、`source/live2d_api/`（74 个文件，约 2.17MB）。`custom.css` 的 `#waifu` 定位块已移除，`finance.css` 的隐藏选择器已改为 `#whale-widget`。
- 验证：`tmp_test/whale-standalone.html`（验证时复制到 `public/` 再经本地服务器运行）无头 Chrome 独立探针（桌面 1280×800 / 移动 390×844）全部 PASS（尺寸/位置、透明角落点穿、悬停菜单按钮、三页气泡、拖拽吸附与左贴镜像、菜单缩放与归位、隐藏、`gmt-term` / `#blog-room` 隐藏）；真实首页 dump-dom 也确认 `#whale-widget` 已注入。**注意无头 Chrome 的虚拟时间下 CSS 过渡不会推进，探针里临时关闭了 transition，否则吸附/镜像会读到补间中间值。**
- 拖拽实现坑：`endDrag` 必须**先**读取 `getBoundingClientRect()`，再移除 `whale-dragging`（恢复 transition），否则吸附判定读到的是补间起点（曾导致每次拖拽都往反方向吸附）。量完再移除，并把 rect 传给 `settleAfterDrag`。

## 当前状态 & 重要决策（务必记住）
- 游戏页顶部横幅的球池（`game-ballpit.js`）用 `/data/games.json` 里的游戏封面作为球体贴图，这是**最终采用方案**。
- 曾尝试把球改成程序化绘制的运动球（篮球/足球/乒乓球/台球/排球/网球/高尔夫），但用户反馈「效果还不如之前的游戏球」并已回退。**不要再改成运动球，除非用户主动要求。**
- 粒子标题参数：排斥半径 `RADIUS=15`，粒径 `DOT=1.5`（用户逐步调小后的最终值）。
- **挂绳特效（lanyard）已删除**：曾加入首页（导航栏 Mu An's Blog 右侧的 3:4 照片胸卡 + 物理摆动），期间经历过位置/尺寸/图片方向多轮修改（fe22e45），最终用户决定整体删除（5e954f8）。相关文件 `lanyard.js`、`lib/GLTFLoader.js`、`img/lanyard/`、`lib/lanyard/` 均已删除。**`lib/three.min.js` 必须保留**（hero-3d / rubik / pixel-snow / game-ballpit 都在用）。
- 以上特效及其样式均已提交并推送上线。
- 球池可调参数在 `game-ballpit.js` 顶部的 `CFG` 对象里。
- **Sakana 式物理立牌已全量回滚（2026-08-27，commit 34eb8e2）**：曾尝试为看板娘增加物理摆动/拖拽/弹性效果，因拖拽坐标系 bug（看板娘在右下角，clientX 被 clamp 到正最大值，永远锁在右下角方向）导致功能异常，用户决定放弃并全量回滚。文件 sakana-physics.js/sakana-widget.js/sakana.css 均已删除。**不要重新实现该功能。**

## 旅行页胶片画廊（travel-reel）
- 展示源 `source/data/travel-gallery.json`，缩略图目录 `source/img/travel/`（md5 命名 .jpg，源图在 `D:\photo\lvxing\`）。
- 可调参数在 `travel-reel.js` 顶部的 `CFG`：直角矩形（`radius:0`）、无纵向拱形（`arch:0`）、加宽 3 倍视口实现无缝循环（`target=viewW*3`）。
- EXIF 方向映射容易出错（脚本曾漏掉 orient 4、错映射 orient 6 导致照片倒放）。**若某张照片方向错误，与其纠结 EXIF 映射表，用户更接受直接把该缩略图旋转 180° 的简单方案。** 修正后需浏览器目视核对（源图浏览器会自动应用 EXIF，作对照）。
- 最近一次修复：4bab6/1287988 两张照片方向（提交 10b753c，已推送远端 main）。

## 旅行地图（沐安的山海回响，2026-11-23）
- 入口 `source/travel/index.md`；加载顺序 Leaflet → `travel-world.js?v=1`（个人世界资料）→ `travel-atlas-effects.js?v=3`（地标/地形/罗盘）→ `travel-map.js?v=5`（交互/游记/刻印）。仅本页加载，custom.css 缓存版本 `20261123-4`。
- 用户要求定制游戏风「沐安的山海回响」，并明确**地图必须与全站蓝紫粉主色一致，不要再改成独立绿金主题**。保留古卷纹理、五种手绘 SVG 地标、自制 MA 罗盘与刻印探索；省份、地标、光点、罗盘、控件统一紫色系，真实照片和卫星影像不染色。纹理 `source/img/travel/atlas-vellum.webp` 由 ImageGen 生成，用 CSS 去绿并映入紫色底；设计与生成提示词见 `docs/travel-atlas-art-direction.md`。地标与连线都是象征，不代表真实精确城市坐标或行程；公开网页不能保证无法复刻。
- 访客可点击/键盘唤醒地标，`localStorage['blog-travel-echoes-v1']` 只保存访客收集的刻印，与作者真实到访/文章数分开。刻印栏复用同一 SVG 地标；未知省份不解锁；存储不可用时仍可使用。详情仅使用生成器提取的真实本地照片与原文完整句，河北无文不虚构。卫星影像仍点击后才加载，并暂停隐藏的萤火 canvas。
- **桌面滚轮缩放必须保留**；触屏默认保留页面滚动，点「操作地图」开启拖拽/缩放。动效可关闭，并尊重 reduced-motion、标签页隐藏与地图离屏；离页/初始化失败都要清理 canvas、RAF、观察器和 Leaflet 层。
- `scripts/travel-data.js` 的 visited 与文章数分离：河北有足迹但 counts=0，不得虚构文章或跳不存在的省分类。文章链接使用生成器的真实 posts 数据，cover/excerpt 分别来自已有本地图片与原文。回归 `node test/travel-map.js [--built]`（源码36项，构建37项）。

## 展示页黑洞 hero（/showcase/，重要坑）
- 黑洞效果整体呈现叠在 **展示页顶部**（铺满 100vw），下方是原「极简居中」展示内容，中间用渐变过渡（2026-08-24 起渐变高度 60px、目标色 `rgba(0,0,0,0.35)`，提交 5f0a8bf），适配明/暗模式。
- 黑洞 hero 容器在 `source/showcase/index.md` 里是 `#showcase` 内最顶部的 `<div id="blackhole-hero" class="blackhole-hero">`，canvas 由 `blackhole.js` 注入，用容器宽高自适应。
- 展示页相关 CSS 统一放在 custom.css 的「展示页顶部黑洞横幅」块，**选择器必须写 `html:has(#showcase) …`，不能写 `html.page-showcase …`**——Hexo/Butterfly 生成的 `<html>` 上**没有** `page-showcase` 类，写 `html.page-showcase` 会让所有样式失效，导致顶部白条、内容铺不满宽度。
- 顶部白条/窄条的另一个元凶：theme 默认 `.layout` 首个子节点 `#page` 是白色卡片（`padding:50px 40px; width:74%`），黑洞被包在里面就露出白条。需要在展示页把 `#content-inner #page` / `#article-container` 的 `padding/margin` 清零、`width:100%`、背景透明。
- 黑洞视觉参数（2026-08-24 定稿，提交 5f0a8bf）：吸积盘 `diskInner:3.0 / diskOuter:10.0`；相机初始正对赤道面 `(0,0.5,50)` 距离适中；`sph.phi` 上限 `0.95π` 才能看到南极；滚轮缩放范围 `1.5~60`；像素比上限 2；辉光 `glow*0.025`、整体亮度 `*0.8`。
- 展示页桌面端已**隐藏侧边栏**（`html:has(#showcase) #content-inner #aside-content { display:none }`，提交 f273a34）——黑洞整宽铺顶会盖住右侧卡片列（个人简介/热门文章/打赏等），用户最终选择隐藏该列保持极简，不单独显示右侧模块。

## 夜间模式适配（默认 dark，重要）
- 打开即夜间模式通过 `_config.butterfly.yml` 的 `display_mode: dark` 实现：Butterfly 由服务端把 `<html data-theme="dark">` 渲染出来，**前端 localStorage 不会覆盖这个初始值**（提交 36d1b1f）。
- Butterfly 的明/暗模式由 `<html>` 上的 `data-theme` 属性驱动，自定义深色样式统一用属性选择器 `[data-theme='dark'] …`（单双引号均可，与渲染值 `dark` 匹配）。**务必用这种方式写夜间样式，不要改内联 JS。**
- 已适配的模块（提交 c65ff2b）：
  - 左侧侧边栏全部卡片：`[data-theme='dark'] .card-widget` → 深色毛玻璃 `background: rgba(18,18,24,0.78) !important`。
  - 首页底部 GitHub 热力图卡片：`[data-theme='dark'] .github-heatmap-wrap` 同样换深色毛玻璃。
  - 热力图格子颜色：由 `github-heatmap.js` 的硬编码改为 CSS 类 `.gh-lv0..4`，并在 custom.css 定义，深色模式下 `.gh-lv0`（空白格）用 `#2b2e3d`，随主题自动切换。热力图 `#github-heatmap` 由 `github-heatmap.js` 动态 append 到 `#recent-posts` 底部。
- **坑**：改夜间模式样式后，旧构建缓存会让人误以为样式没生效（背景仍显示白色半透明）。必须 `hexo clean` 重建再验证，用浏览器实测 `getComputedStyle` 的 backgroundColor 而非肉眼看旧页面。

## 展示页文字内容（Obsidian 存档）
- 展示页正文文字已存档到本地 Obsidian：`D:\obsidian\Obsidian Vault\博客\展示.md`（含 关于我/摄影/编程之路/Skills/作品/联系 全量文字）。**用户以后会在该文件里改文字**，改完再同步回 `source/showcase/index.md`。
- 网页端展示页现仅保留 关于我 → Skills → 作品 → 联系（提交 0fba330 已删除「摄影」含 6 张图、以及「编程之路」板块；这两段内容以「网页端已移除」标注保留在 展示.md 里）。
- **注意**：本机 Write/Edit 工具只允许写 `d:\blog` 工作目录，写 `D:\obsidian\...` 会被拒绝。往 Obsidian 写文件须用终端 PowerShell 的 `[System.IO.File]::WriteAllText(...)`（UTF-8 无 BOM）。

## 关于本站模块（/about-site/，新增）
- 页面内容源 `source/about-site/index.md`（导航顶层项，位于 展示 之后，与 旅行/展示/娱乐 并列）。
- 文案存档在本地 Obsidian：`D:\obsidian\Obsidian Vault\博客\关于本站.md`（含原始段落；用户后续改文字再同步回 `source/about-site/index.md`，网页端版本已润色+分节）。
- 该页为标准页面布局，标题由 name-particles 粒子化；无独立 canvas 横幅。

## 我的装备（/equipments/，2026-11-18）
- 导航「装备」位于「展示」之后。入口 `source/equipments/index.md`；`scripts/equipment-gallery.js` 注册 Hexo 标签，构建时从 `source/data/equipment.json` 渲染全部 13 件设备（含 Redmi Watch 4），禁用 JS 仍可查看设备与官方链接。
- 图片位于 `source/img/equipment/`，全部使用本地 WebP 官方产品图，来源台账 `docs/equipment-image-sources.json`。**用户已确认一加 Ace 3 Pro 为钛空镜银、罗技 G304 为白色、华硕天选 6 Pro 酷睿版为黑色**，对应图片使用 `oneplus-ace3-pro-silver.webp` / `logitech-g304-white.webp` / `asus-tx6pro-black.webp`；其余未注明配色为官方示意，不推断实际内存/轴体等。绿联型号已确认 **PB725**，SANC 是 **N50Pro6 升降支架版**（官网图片为同型号系列示意）。
- **用户否定首版黑绿独立展馆风格**：现恢复全站蓝紫粉渐变、标准粒子标题、紫色胶囊按钮与毛玻璃卡片；不要再覆盖本页 `#web_bg`、body、导航、页脚来做独立配色。样式集中在 `source/css/custom.css` 的装备馆块，以 `html:has(#equipment-gallery)` 隔离；明暗模式跟随 `data-theme`，桌面三列、手机两列、极窄屏一列。
- `source/js/equipment-gallery.js?v=4` 由 `page-assets.js?v=12` 仅在装备页按需加载；提供分类、主视觉切换、图片缩放和原生 dialog。弹窗首次打开时固定切换队列，关闭重置；PJAX 离页清理事件/弹窗/滚动锁。修改脚本须同步 bump 子脚本及 page-assets 的版本，样式当前缓存版本 `custom.css?v=20261119-2`。
- **顶部精简（2026-11-19）**：用户要求删除左侧「数码·影像·创作 / 把热爱装进日常 / 桌面上的灵感…」宣传栏，现只保留全宽居中设备预览。顶部从全部 items 生成13个真实设备名称选项，并有上一件/下一件循环；不再按 featured 筛选（三个旧 featured/scene 字段已移除）。下方分类筛选不限制顶部预览队列。
- **详细资料（2026-11-19）**：每件设备现有10–13项参数及客观description、configNote、specSources，核验来源存档 `docs/equipment-spec-sources.json`。用户确认一加为16GB+512GB；天选为i7-14650HX、16GB RAM、RTX5060 Laptop 8GB、Intel UHD、系统总存储954GB（约1TB）、64位Windows、无笔/触控。屏幕刷新率、平板容量和键盘轴体等未确认项不要按顶配推断；不要把系统页面中的设备/产品标识或已用存储量写进网页。桌面详情右栏独立滚动、左侧图片和切换按钮保持可见，手机整体滚动且关闭按钮吸顶；切换设备时重置两处滚动位置。
- **真 3D 仅罗技 G304**：官方白色 GLB `source/media/equipment/logitech-g304-white.glb`（约 10.9MB，按钮明确提示，不能换回黑色模型），查看器 `source/lib/model-viewer/model-viewer.min.js`（4.1.0，Apache-2.0），来源与校验见 `docs/equipment-3d-sources.json`。只有用户点击详情中的「官方 3D」才动态 import 查看器并下载模型；其余设备是官方产品图与轻微 CSS 空间倾斜，不应称作真 3D。模型无外部纹理/解码器依赖，KHR_texture_transform 原生支持；关闭/切设备/离页移除 viewer 并取消过时加载。
- 回归 `node test/equipment-gallery.js [--built]`（25 项）；真实浏览器已验证白色模型加载、旋转、按需网络请求、390px/320px 布局、明暗模式及原生弹窗。主题当前未开启 PJAX，PJAX 重入由模拟事件回归覆盖，不据此宣称浏览器实跑过真实 PJAX。

## 行情终端模块（/finance/，美股+基金仪表盘，导航名「交易」）
- 文件：`source/finance/index.md`（HTML 结构）+ `source/js/finance-tracker.js`（数据引擎+布局管理器+渲染，单文件 IIFE）+ `source/css/finance.css`。全屏暗色终端风格，URL `/finance/`，页面 title 与导航菜单均为「交易」（导航位于 展示 之后）。
- **数据源（2026-09-08 大迁移）**：所有公共 CORS 代理已全军覆没，Yahoo 直连也被 403。行情已整体迁移到**腾讯财经（实时行情，script 标签免代理）+ 东方财富（K线，CORS 直连）**。关键坑：①BRK.B 带点号会生成非法变量名 `v_usBRK.B` 导致整个 script 块语法失败，必须过滤；②贵金属 `p[7]` 才是昨收，`p[3]` 是开盘价；③腾讯 usfqkline 对美股只返回 2 天数据不可用，K线用东方财富；④东方财富间歇性 ERR_EMPTY_RESPONSE，已加 3 次重试，不要在 fetch headers 里设 Referer（forbidden header）。基金仍用天天基金+腾讯接口。
- 布局：localStorage `gmt-layout-v2`；预设 4 套在 JS `PRESETS`；右列组件（如 09 基金）用 `right:8px` 锚定 + 预设 geo width=-1 表示。
- 用户自选基金 4 只在 JS `FUNDS` 常量（017811/016370/019172/017641），用户本人是基金交易者。
- **移动端适配（2026-08-24，提交 6b674ea）**：全部在 `finance.css` 的媒体查询里处理，JS 不用改。
  - `@media (max-width:1024px)`：页面关横向溢出（html/body `overflow-x:hidden`）、命令栏紧凑、隐藏 `.w-asof`/`.cmd-ver`。
  - `@media (max-width:768px)`：组件全宽纵向堆叠——`#grid` 改 static、`.widget` 用 `position:static;width:100%;left/top/right:auto!important` 覆盖 JS 内联绝对定位；**图/表类组件必须设显式高度**（heatmap 400 / breadth 240 / news 460 / sector 300 / aapl 320 / metal 280 / clock 380 / indices 440 / funds auto），否则会塌陷（news 的 `#news-list` 是 `absolute;inset:27px 0 0`、breadth/clock/indices 用 flex:1 或百分比高度，`height:auto` 时内容被裁、与相邻组件重叠）；sticky 命令栏/跑马灯/工具栏改 static 防止滚动时盖住内容。
  - **坑**：本环境浏览器无法真正模拟移动视口（CDP/device metrics override 无效，读到的还是桌面宽度），移动端布局只能靠 CSS 推理 + 用户在手机实测反馈。
- **顶部背景图（2026-08-24，提交 1b7f1e9）**：`source/img/finance/header-bg.webp`（由原 header-bg.png 264KB 经 sharp 转出 ~25KB），原 png 已删，CSS 引用 `/img/finance/header-bg.webp`。改 finance.css / index.md 后记得把 `<link ...finance.css?` 版本号 `?v=N` +1；改 finance-tracker.js 后把 `<script src="/js/finance-tracker.js?v=N">` 的 `?v=N` +1（当前 ?v=11），否则浏览器缓存旧代码。
- **HTML 占位文本（2026-09-08 清理）**：index.md 里 6 处硬编码的 7 月 as-of 日期已全部改为「加载中…」，避免 JS 加载前用户看到 7 月旧日期。
- 验证：项目有 jsdom，用 jsdom 冒烟测试（stub canvas/fetch 补 Origin 头）可端到端验证，见 `.workbuddy/skills/hexo-jsdom-smoke-test/`。Chrome 无头截图在本机环境失败，勿浪费时间。

## 音乐播放器模块（全站常驻，重要）
- **架构**：`source/js/music-playlist.js` 是全站唯一音频引擎（迷你播放器，硬编码 49 首歌单，fixed mini APlayer），通过 `window.__blogMusic` 暴露接口；音乐页 `/fun/music/` 的大播放器 `music-playlist-grid.js`（读 `/data/music-playlist.json` 394 首）复用同一引擎。两者共用：切页声音不断、状态镜像。
- **后台顺序播放（2026-10-01）**：常驻引擎持有完整活动歌单，同一个 APlayer/audio 在 `ended` 中同步切歌；音乐页用 `registerPlaylist/select/getState` 和 `blog-music-statechange` 镜像状态，离页时解除页面监听。**不要在音乐页再绑定 `ended` 切歌，也不要让下一首依赖页面 DOM 或定时器。** 已添加 Media Session 锁屏播放/暂停/上一首/下一首控制；安卓真机后台行为仍需用户实测。
- **本地化机制**：本地 mp3 存 GitHub 仓库 `MuAn1228/music-assets`（默认分支 `master`），经 jsDelivr 分发（`https://cdn.jsdelivr.net/gh/MuAn1228/music-assets@master/<songId>.mp3`）。**仓库真实白名单以 `source/data/local-playlist-ids.json`（155 个 id）为唯一权威**，判定代码里一律读它，不要凭歌名/直觉硬编码。
- **音源优先级（2026-08-26 提交 5862597 定案）**：① CDN 白名单（最稳）→ ② Meting API `api.injahow.cn/meting/?server=netease&type=song&id=xxx` → ③ 网易云官方外链 `https://music.163.com/song/media/outer/url?id=xxx.mp3` 兜底（仅约 40% 免费可外链的歌曲可用，版权受限返回 HTML）。
- **必读坑（别再踩）**：
  - **假本地坑**：曾把 4 首歌标了 `local:true` 但仓库无文件（1496089152/1831482748/2101397575/1497588709），播放时 jsDelivr 404 静默失败。已改为按 local-playlist-ids.json 白名单判定并去掉错误标记。
  - `api.i-meto.com` 已复活（元数据可用），但**音频 URL 必须带 `Referer: https://api.i-meto.com/` 才能 206**，浏览器播放自带本站 referer → 必然 404，勿用。
  - `api.injahow.cn` 存在全局限流（返回 `{"message":"请求次数已达上限"}`），别再为此折腾代码，限流是常态，failover 已兜住。
  - 网易云 CDN 直链带时效签名（`m801.music.126.net/20260826...`），只用作当前会话的 src，不能存 sessionStorage 跨页复用。
- **切页续播/防卡死**：`pjax:send` 记录 `wasPlayingOnNav`，`pjax:complete` 时非用户主动暂停则 `ap.play()`。audio `error` 在捕获阶段由常驻引擎统一处理，阻止 APlayer 内置 2 秒重试；迷你/大歌单均最多连续跳过 2 首，之后停播，`playing` 才重置失败计数。
- **切页性能**：`source/js/pjax-prefetch.js`（注入在 music-playlist.js 之前）对悬停/聚焦的站内链接做低优先级 `<link rel=prefetch>`，把 pjax 的 fetch 提前到空闲时段，避免瞬时并发挤占音频缓冲。
- **历史状态（2026-08-26 用户实测后，曾搁置）**：50 首中 10 首走 CDN（稳定），40 首走网络源（Meting 限流时仅官方外链可用歌能播）。当时用户实测切页普遍断流，暂缓排查。下载缺失 mp3 上传 music-assets 并同步白名单的方案未执行。2026-10-01 本次修复范围为手机后台顺序切歌，切页音频是否流畅仍需真机验证。
- 验证：jsdom 冒烟测试可以端到端验证解析逻辑（stub APlayer/Audio + mock Meting 拒绝，见 .workbuddy/skills/hexo-jsdom-smoke-test/）；浏览器沙箱无音频输出，切页续播只能验证状态（isPlaying）即可。
- 后台连播回归：`node test/music-background.js`，使用实际 vendored APlayer、模拟媒体事件及 fetch，覆盖隐藏页面连续切歌、PJAX 重入、暂停、锁屏控制、失败上限和会话恢复。
- **原厂浏览器排查（2026-10-03）**：一加 Ace 3 Pro 原厂浏览器仍在后台曲终停播，返回前台才切下一首；前台连播正常，未开省电模式且应用耗电管理中没有浏览器。新增独立诊断页 `/music-check/`，用 DOM 中的原生 audio 连播三段 12 秒提示音，记录媒体事件、播放 Promise 拒绝和页面生命周期；报告仅保存在当前标签页，不上传。音乐页歌单上方有新窗口打开入口，`/fun/music-check/` 也会跳转到检测页，避免地址混淆造成 404。代码 `source/js/music-background-check.js`，音频 `source/media/music-check/`（由 `tools/generate-music-check.py` 生成）；回归 `node test/music-background-check.js [--built]`。该页用于获取真机证据，不能据模拟测试宣称后台问题已解决。
- **不可播歌曲台账（2026-09-07 全量检测）**：389 首中 155 本地 CDN、185 直链、38 仅 Meting 可播、**11 首三路全灭**，清单/原因/替代候选与处理方式见 `docs/music-unplayable-songs.md`（其中「春娇与志明」1831482748 同时存在于迷你播放器硬编码歌单）。同日修复两张失效封面：Body 换同源封面、Kerosene 落地本地 `source/img/music/kerosene.jpg`。
- **真机报告与兼容处理（2026-10-04）**：HeyTapBrowser 40.10.23.1 的报告显示，锁屏后第一段 `ended` 在 12.9 秒正常执行，13 秒已切换音源并请求播放第二段；第二段 `readyState=4` 仍 `paused=true`，播放 Promise 无成功或拒绝记录。这不是已证实的后台 JS 冻结。新增 `source/js/music-playback-guard.js`，由 page-assets 在 APlayer 后、引擎前按需加载，检测页复用同一代码：保留播放意图、仅在播放意图存在时开启原生 autoplay、在 canplay/canplaythrough 后仍暂停时每次换源最多补一次播放请求；暂停取消补播，音频元素保留在文档中。不依赖定时器，不另加 ended 切歌。真机兼容效果仍需再次确认；模拟测试不能证明原厂浏览器限制已被绕过。
- **补播未解决、连续流对照（2026-10-04）**：第二份真机报告确认，12.8 秒已后台补播第二段，但直到返回前台后 118.1 秒才开始播放；`completedTracks=3` 不能据此认定后台连播成功。新增 `/music-check/continuous.html`（脚本 `music-continuous-check.js`），用一个 MediaSource/audio、`audio/mpeg` sequence 缓冲三段 MP3，缓冲完成后只调用一次 play；曲间不换 src、不再次 play。音乐页检测入口与 `/fun/music-check/` 指向该对照；原检测页保留。音频仍由 generate-music-check.py 用项目已有 ffmpeg 生成。本机原生 Chromium 已验证约 36.13 秒、一次 src/一次 play 播放到底；`node test/music-continuous-check.js [--built]` 验证真实编解码。不将本机结果当作一加锁屏成功；该路径仍等待真机证据，尚未接入正式歌单。
- **MSE 连续流正式接入全站音乐引擎（2026-10-09，提交 8365181 + 71c8078）**：真机报告显示 3 段提示音在锁屏后连续播完（`srcAssignments=1 / playRequests=1 / backgroundCompleted=true`），据此把 MediaSource 连续流接进全站音乐引擎；Phase 2（71c8078）把连续流扩展到音乐页大歌单后，**用户真机实测：音乐页大播放器锁屏 / 切屏后曲终可无缝续播（2026-10-09）**。
  - 文件与加载顺序：`source/js/music-continuous.js`（新，导出 `window.__createBlogContinuousStream(audio, hooks)`）；`page-assets.js` 的 loadMusic 链改为 APlayer → `music-playback-guard.js?v=1` → `music-continuous.js?v=2` → `music-playlist.js?v=6`。**再改这些文件要同步 bump `_config.butterfly.yml` 里 `page-assets.js?v=`（当前 v=6）与 page-assets 内部的子脚本版本号**。
  - 机制：整个队列写进同一个 MediaSource（`audio/mpeg` + `mode='sequence'`），会话内只赋值一次 `blob:` src、只发起一次 `play()`；曲目边界只是时间轴分界点。对 APlayer 暴露虚拟时间轴（在 audio 实例上覆盖 `currentTime/duration/buffered`，内部用 `HTMLMediaElement.prototype` 描述符读写原生值），因此进度条/时长/Media Session 仍按单曲显示。
  - 接线：引擎包装 `ap.setAudio`（会话内只 `jump`，绝不换源）、`ap.play`（未建会话时启动会话）；`select/restoreSaved` 支持带 `offset` 恢复进度；`suppressJump` 抑制 APlayer `switch()→setAudio→seek(0)` 的回跳。**迷你歌单（引擎内硬编码 50 首）与音乐页大歌单（389 首）都已接入（Phase 2，2026-10-09，提交见 git log）；连续流只在当前歌单处于「`ap.options.order==='list'` + `ap.options.loop==='all'`」时启用，单曲循环 / 随机播放由 APlayer 原生逻辑负责，`streamFor()` 自动退回经典路径并结束会话。**
  - 可流式判定：jsDelivr 本地文件（155 首白名单）可直接 `fetch` 流式读取；**网易官方外链没有 CORS 头（中间 302 无 ACAO，浏览器 fetch 一律 Failed to fetch）**，大歌单的网络源改由引擎 `streamUrl()` 用 Meting `type=url` 端点（`/meting/?server=netease&type=url&id=X`）重新解析。该端点 302 → `m*.music.126.net` **两跳都带 `Access-Control-Allow-Origin: *`**（2026-10-09 真实 Chromium 探针 + 12 首随机抽样全部 OK，且 content-type 为 audio/mpeg），比 `type=song` 少一次请求；版权受限曲目该端点返回 200 HTML，由 content-type / 首字节检查拦下按不可用跳过（`api.injahow.cn` 限流是常态）。
  - 失败与回退：单曲不可流式 → `onUnavailable` 跳过，连续跳过 ≤2 首（`playing`/`advance` 会重置计数）后暂停并提示；`start` 失败或 MSE 结构性错误（append-failed / source-buffer-error）→ `fallbackClassic()` 回退经典路径（fatal 时永久置空模块）。**经典路径行为与参数不得因此回退而改变。**
  - 检测页：`/music-check/continuous.html` 新增「暂停 / 继续播放」按钮（锁屏播放控制也走同一路径），报告 `version: 4` 新增 `manualPauses/manualResumes` 与 `pause-request`/`resume-request` 事件，手动暂停不再计为 `interrupted`。用于验证「后台 play() 是否被系统挂起」。
  - 验证：`node test/music-background.js [--built]`（**40 用例**，含 10 个连续流接线用例与 4 个 Phase 3 用例（hidden 强制预取、无会话不预取、耳机键下一首 + 去重、耳机键上一首 + 去重），用假模块断言 start/jump 参数与 src/play 不增长；其中「mini→大歌单切换必须开新会话且不写经典曲目 src」「大歌单网络源走 Meting type=url」「单曲循环 / 随机退回经典路径」为 Phase 2 新增）；`node test/music-continuous-check.js [--built]`（真实 Chromium 约 36 秒，src=1/play=1/append=3/ended=true）；`tmp_test/mse-probe.js`（真实 Chromium 跑引擎 + 真实 `music-continuous.js`，确定性本地纯音与真实 jsDelivr mp3 两种模式；Phase 3 后确定性模式 bufferedEnd 已到 47–63s≈6 首深缓冲、跨界与跳转仍是 src=2/play=1）。
  - **已知边界（真机复验时注意）**：①后台「上一首/下一首」先看目标是否已排队：已排队（`BURST_AHEAD` 深预取队列）→ `pendingJump` 等待落位 + 纯 seek，不新增 src/play；只有「完全没排队」或「落在已回收历史（>600s）」才 `restart()` 重开会话，此时新的 `play()` 可能被系统挂起；②后台曲终续播的余量来自深预取（`BURST_AHEAD=6` 首，hidden 时强制补齐），**不再假设后台 `fetch` 一定可用**——2026-10-03/04 报告显示后台新发起的请求可能被挂起，`keepAlive` 的 4s 巡检能补则补，补不上时仍有已缓冲的 6 首；③外链不可流式的歌曲会被跳过（≤2 首后停播）；④mini↔大歌单切换时 APlayer 的 `List.clear()` 会自己把 `audio.src` 清空（`''`），这是它的内部行为而不是引擎写经典 src（测试断言只禁止写回经典曲目地址）；⑤loop/order 守卫在下一次引擎调用（select/setAudio/play）时才生效，播放中途改成单曲循环或随机不会立刻结束会话。
- **Phase 3：深预取「无限续播」+ 蓝牙耳机媒体键（2026-10-09）**：起因是用户真机反馈「续播只能续播一首，第三首还得回前台切回播放器」＋「OPPO Enco Free4 双击下一首 / 三击上一首无效」。
  - 深预取（`music-continuous.js`）：`fillBurst` 在播放期间持续把**后续 `BURST_AHEAD=6` 首**并行取到内存，并在前一段落位后按时间轴顺序整段追加（`drainBurst` / `finishBurst` / `abortBurst`：单首 45s 超时、失败后 30s 冷却并撤销未追加段；已追加过部分数据的段改为「按当前缓冲末尾收尾」，不阻塞时间轴）；`prefetchBurst()`（新公开 API）在 `visibilitychange→hidden` 时由 `music-playlist.js` 强制调用，把「正在流式取流」的那首也升级为整段取流（`promoteInflight`，跳过已追加前缀避免时间轴重复）。串行取流 20s 无新数据即认定被系统挂起 → 整段重取。另有 4s 巡检（`setInterval` 的 `keepAlive`）+ `timeupdate` 持续补齐。**深预取只在 `PREFETCH`/`BURST_AHEAD` 的余量内取流，不会无限下载。**
  - 后台切歌不重开会话：`jump()` 在目标「已由突发预取排队但尚未追加落位」时走 `pendingJump` 等待分支——先停在已缓冲末尾（音频继续走完最后 0.2s），等该段落位后由 `calibrate` 做纯 seek；`pendingJump` 期间 `onTimelineChanged` 不派发 `onAdvance`，避免界面来回跳。全程不新增 src/play，锁屏下同样有效。
  - 蓝牙耳机媒体键：Media Session 的 `previoustrack`/`nexttrack` 改走 `mediaKeyStep`（**同方向 150ms 内去重**：Media Session 回调与 keydown 兜底可能对同一次按键双触发，去重后不会跳两首；不同方向不去重），并新增 `keydown` 兜底（`MediaTrackNext`/`MediaTrackPrevious`，老内核 keyCode 176/177，`preventDefault`）。
  - 代价：深预取会增加流量（6 首≈20–40MB，且会 append 进 SourceBuffer；配额不足时按 `QuotaExceededError` 回收历史并把 `trimmedTo` 同步推进）。

## 音乐后台播放修复（2026-10-12，替代上述 Phase 3 取流实现）
- 用户反馈：一加 Ace 3 Pro 原厂浏览器 + OPPO Enco Free4，息屏后首曲中途停播、耳机切歌无效。已定位旧代码缺陷：hidden 主动取消正常下载；用 `appended` 判断整首完成会混入后续歌曲；未来取流失败可能截短当前曲；未缓存的上一首重建 src。
- `music-continuous.js` 改为整首下载完成后按顺序追加，首曲优先、后续最多两路并发和六首余量。点击时立即调用原生 play 保留手势授权，首曲完整下载前不追加音频；开始出声可能稍慢。hidden 只补队列，不取消正常下载，不假设后台网络/定时器必然运行。
- 未缓存的切歌目标追加到同一个 MediaSource，等待期间保留原播放位置；已缓冲目标纯 seek。未来曲目失败延迟至播放边界处理，不提前打断当前歌。缓冲满额时保留待追加数据，随进度回收历史后重试；首曲本身无法容纳或 MSE 结构错误才走原有经典回退。
- 媒体键保留 Media Session + keydown，跨来源重复事件去重，同来源连续按键正常处理；封面元数据错误不阻断播放状态更新。
- 新增 `source/js/music-diagnostics.js`，音乐页「导出本次播放诊断」记录正式播放器的原生缓冲、生命周期、收到的媒体键和失败原因，最多 160 条，仅当前标签页内存，手动下载，不上传、不记录签名音源地址。出现真机问题时优先使用此报告，独立提示音检测不能替代正式歌单证据。
- 缓存版本：`page-assets.js?v=7` → guard v1 → continuous v3 → diagnostics v1 → playlist v7。再次修改要同步 bump 对应版本。
- 回归：`node test/music-background.js [--built]`、`node test/music-continuous.js [--built]`、`node test/music-engine-browser.js [--built]`、`node test/music-diagnostics.js`。真实 Chromium 测试保留默认手势授权限制，通过 CDP 点击开始，音频解码真实，隐藏状态为模拟。
- **真机状态仍待复验**：本地测试不能证明 HeyTap 的锁屏/蓝牙行为已完全修复；无后台网络时续播仍受已完成缓冲余量限制，不得称为「无限续播」。

## 音乐响应与切歌优化（2026-11-17）
- 音乐页及 PJAX 进入时立即按需加载引擎，其他页面仍空闲加载。初始化只读本地白名单并构建完整队列，不再并发解析整份迷你歌单的 Meting 元数据；经典路径按需用 Meting `type=url`，失败先回退同曲官方外链，两源均失败才计入原有跳歌上限。
- 显式点歌优先下载与追加目标，不再等待无关的未来慢曲；首曲尚未追加时再次点歌可取消过时选择。保持整首下载后追加、同一 MediaSource、当前播放与后台下载不因 hidden 被取消的约束。
- 音乐页加载中保留最后点歌意图，可取消；歌单请求失败可手动重试，离页清理。状态更新只更新前后活动行，进度事件不重绘整份列表。
- 当前缓存版本：`page-assets.js?v=8` → guard v1 → continuous v4 → diagnostics v1 → playlist v8；音乐页 `music-playlist-grid.js?v=3`。本地音源白名单现为 157 首，音乐页大歌单 391 首。
- 回归：`node test/music-background.js [--built]`、`node test/music-continuous.js [--built]`、`node test/music-ui-response.js [--built]`、`node test/music-engine-browser.js [--built]`。Chromium 真实解码测试的 hidden 为模拟，原厂浏览器锁屏/蓝牙效果仍须真机验证。

## 耳机控制与后台排查（2026-11-30）
- 用户最新实测：一加 Ace 3 Pro 自带浏览器，耳机切歌无效、后台通常播放三首后停，返回页面也不恢复。线上代码与本地修改前版本一致；前12曲首块抽查可播放，CDN偶发连接超时。**尚未确定真机停播原因，不得宣称无限后台播放已解决。**
- 媒体键补齐 `MediaPlayPause/MediaPlay/MediaPause/MediaStop` 与旧键码179/178，Media Session与keydown跨来源去重，pending播放可暂停取消；上一首/下一首保持原有处理。
- 浏览器可能自行驱逐MSE历史缓冲，不经过脚本的`trimmedTo`。切歌和单曲内seek必须检查原生`buffered`范围，已驱逐目标在同一MediaSource重新下载追加，不可seek进空洞。
- 连续流六首是滚动预取窗口，不是总播放上限；两首歌单跨30次边界回归验证循环补齐、历史回收及单一src/play。后台下载与执行仍受系统限制。
- 诊断报告v2增加连续流状态（缓冲余量、下载数、待追加数、配额阻塞）及在线/离线事件；只保留当前标签页内存，不上传、不记录签名URL。真机中断后**不要刷新页面**，先导出正式播放器报告，查看媒体键是否到达及停播时缓冲/失败记录。
- 缓存版本：`page-assets.js?v=13` → guard v1 → continuous v5 → diagnostics v2 → playlist v9；音乐页grid仍v3。验证命令沿用上一节，真实Chromium测试不能替代一加锁屏/蓝牙实测。

## 自制游戏《第九层事故 BULLET DEPTHS》（小游戏页 iframe 接入，2026-09-06）
- **游戏本体在独立仓库** `MuAn1228/bullet-depths`（源码在本机 `D:\game\tingjindilao`，SSH remote 已配好）。GitHub Pages 已开启（**master 分支根目录**），线上地址 `https://muan1228.github.io/bullet-depths/`。
- 游戏技术栈：纯原生 JS（27 个文件）+ 本地 vendored `lib/three.min.js`，零外部依赖、全相对路径、无构建步骤。**更新游戏 = 在 `D:\game\tingjindilao` 里 `git push`，Pages 约 1 分钟自动更新，博客侧无需任何改动**。
- 博客接入点：`source/fun/arcade/index.md`（小游戏页）第 4 个标签「第九层事故」，iframe 嵌入线上游戏。**iframe 懒加载**：首次激活标签才设置 src（`source/js/arcade.js` 的 `loadBulletdepths()`，幂等），带加载占位、全屏按钮、「独立页打开」兜底链接。**再改 arcade.js 记得 bump `index.md` 里的 `?v=`**（当前 `?v=2`）。
- 样式在 custom.css 的「小游戏·第九层事故」块（`.arcade-bd-*`）。
- GitHub Pages 响应无 `X-Frame-Options`/CSP frame-ancestors，可被博客 iframe 嵌入（已实测）。游戏无触屏支持，页面已注明仅 PC。
- 验证：线上 boottest 自测 `https://muan1228.github.io/bullet-depths/index.html?boottest` 标题应为 `BOOTTEST_PASS_P70_F0`（headless Chrome `--dump-dom` 实测通过）。**STEP 11 隐藏房偶发失败是游戏自身已知问题**（游戏 docs/KNOWN_ISSUES.md 已登记，file:// 下也会偶发），与托管无关，不是部署问题。
- jsdom 冒烟测试：`tmp_test/arcade-jsdom-test.js`（11 用例，验证标签切换 + iframe 懒加载逻辑；基于构建产物 `public/` 运行）。
- **Flappy Bird 美术 v2（2026-09-06，「音乐街区」主题）**：`source/js/flappy-bird.js` 整体重制——像素商店街视差背景（唱片行/甜品店/LIVE HOUSE/贩卖机/行人，离屏预渲染 840px 循环带）+ CD 盒堆障碍（6 种程序化专辑封面，替代绿管）+ Q 版贴纸少女角色（三帧：滑翔/振翅/眩晕）+ 药丸计分 UI + 白闪/震屏/拖尾粒子。物理/判定/操作与旧版完全一致。全部程序化绘制零外部图片；**改它必 bump `index.md` 的 `?v=`（当前 `?v=2`）**。视觉验证探针：`tmp_test/flappy-probe.html`（无头 Chrome `--dump-dom` 运行，canvas 导出 dataURL 再解码成 PNG 目检；探针里把 rAF shim 成 setTimeout，否则虚拟时间下游戏循环不推进）。
- **Flappy Bird 地图 3「杭州夜航」+ 角色更换（2026-09-08，提交 f5f8ecc）**：三地图循环切换（`MAP_ORDER=['street','snow','hangzhou']`，localStorage 记忆）。杭州地图四段式旅程（`HZ_JOURNEY_LEN=4800`，hz.jx 仅 play 态前进）：0-25% 西湖（雷峰塔 h152 远景暖灯、保俶塔、垂柳、石拱桥、渔舟、荷叶）→ 25-50% 西湖城区（白墙黛瓦、路灯、灯笼招牌）→ 50-75% 钱塘江（斜拉桥桥面 y238、两岸灯火）→ 75-100% 钱江新城（高楼幕墙、杭州之门双子塔、LED 屏、高架 y318），旅程结束切 840px 无缝循环带（跨缝塔保证接缝）。4 层视差（sky/far 0.45x/mid 1.0x/ground+env FX），环境动画 hzEnvFX（星星闪烁/城市灯光 15 组/桥上车辆/高架车流/飞机/月影/波光）。障碍 6 种杭州化变体 64×52（0 石桥墩/1 雷峰塔身/2 白墙黛瓦/3 桥墩钢架/4 高楼幕墙/5 灯柱广告），按阶段映射 `HZ_STAGE_VARIANTS`。**角色改为用户参考图 `source/img/flappy/hero-sheet.png`（仅杭州地图使用）**：深灰底 rgb(40,43,48) 容差 13 紧阈值 flood-fill 抠帧（7 行 48 连通域），glide=滑翔行第 3 帧/flapUp=run[1]/flapDown=jump[2]/hurt=hurt[0]/idle=idle[2]，`BIRD_DRAW_H=46`；街景保留 body.png 静态贴纸少女，雪镇保留 penguin-sheet 企鹅帧（三张角色图始终独立加载，按 mapId 分配）。**动画帧面朝右（肤色像素判定），BIRD_FLIP=false 正确，勿改**。入场 1.4s「MAP 03 / 杭州夜航」标题。脚本版本 `?v=14`；改它必 bump。验证：`tmp_test/patch_hz.py`（17 处断言补丁可重放）+ `tmp_test/flappy-hz-probe.html`→`parse_hz_dom.py`（四阶段+两图回归+hero 帧导出，无头 Chrome `--dump-dom --virtual-time-budget=20000`）+ 真机浏览器三图实测 + jsdom 11 用例。

## 电影观看外链安全模块（/watch/，方案 A，2026-08-24）
- **功能**：电影卡「在线观看」→ 离站确认页 `/watch/?movie=<id>` → 用户主动「继续访问」→ 第三方（目标为「网飞猫」）。**安全第一：宁可链接不可用，也不把用户带到未核验的第三方网站。**
- 文件：
  - `source/data/movies.json`：每部电影加 `id` + `watch:{site,path}` 映射（`path` 是**人工审核过的站内路径**，不是完整 URL）。
  - `source/data/sites.json`：**人工审核白名单**（唯一可信域名来源）。当前 ncat 为 `status:healthy`、`verificationMode:manual_user_environment`、`baseUrl=https://www.ncat21.com`（2026-08-25 人工核验 + 正式启用，configVersion=14）。
  - `source/data/health.json`：**watchdog 自动生成**的安全决策数据（客户端 Fail-Closed 依赖）。
  - `source/js/watch.js`：UMD 安全校验模块，导出 `evaluateWatch`（纯函数）并驱动确认页。任何检查失败 → `{ok:false}`，绝不跳转。
  - `source/watch/index.md`：离站确认页（HTML 骨架，逻辑在 watch.js）。
  - `source/js/media-grid.js`：电影卡渲染「在线观看」按钮，点击只把 movie id 带到确认页。
  - `watchdog_check.py` + `.github/workflows/watchdog.yml`：GitHub Actions 每 6h 跑一次（cron `23 */6 * * *`），对 sites.json 里 healthy 的站点做 DNS/TLS/HTTP/redirect/fingerprint/riskScan 检查，写 health.json。
- **核心安全规则（改动前必读，勿放宽）**：
  - 状态**只有两态**：`HEALTHY` / `DISABLED`。异常/UNKNOWN/超时/配置错/数据损坏/域名变化/redirect 异常/风险信号 → 一律 `DISABLED`。
  - **destination 只能由 movie_id → site_id → approved path 构建**。禁止开放重定向（不出现 `/go?url=` `/watch?url=`），用户永远不能提供 URL。
  - `health.json` **Fail Closed**：不存在/解析错/schema 不符/版本不支持/过期/status 非 healthy/映射缺失/target 不符白名单 → DENY。**不做任何 fallback**（旧 health.json、旧域名、搜索结果、猜测 URL）。
  - **redirect 链逐跳验证**：每跳只允许 approved host + 人工批准的 `allowedRedirectHosts`，仅 https、无 userinfo。
  - **新域名不自动发现/自动恢复**：人工核验 → 手动填 sites.json → 建基线 → 置 healthy → watchdog 下次检查通过 → health.json 变 healthy。
  - Threat Intelligence 未接入 → `not_configured`（不是「更安全」的证据）；`MALICIOUS/SUSPICIOUS/TIMEOUT/UNAVAILABLE/RATE_LIMITED` → DISABLED。
  - fingerprint/risk marker 只是**风险信号**，不是「网站安全」的证明。
- **人工恢复 ncat 的流程（2026-08-25 已完成）**：拿到真实域名 → 人工核验 → 填 `sites.json` 的 `baseUrl/hosts/allowedRedirectHosts/baseline` → `begin` 迁移（pending_verification）→ 正式 watchdog → `approve`（healthy）→ `renew` 签发限时 permit → 客户端恢复「继续访问」。
- **verificationMode（2026-08-25 新增，verificationMode 已纳入 SECURITY_FIELDS / siteConfigHash）**：
  - 枚举仅允许 `automated`（默认）/ `manual_user_environment`。缺失/非法 → 站点无效、health disabled（Fail Closed）。
  - **manual 模式语义**：机器负责所有可自动证明的安全门（DNS/TLS/配置绑定），**不关闭任何机器门**；仅「内容确认」由人工在真实用户环境完成，并以限时 maintenancePermit 承接。
  - **`BLOCKED_BY_WAF` 是独立证据态**，严格定义为 **DNS PASS + TLS PASS + 明确 WAF/anti-bot 阻断证据**（HTTP 850 / 明确 anti-bot challenge / 明确 WAF 响应头）。普通 403/404/500/timeout/connection reset **不得**归类为 BLOCKED_BY_WAF，保持原 UNKNOWN/FAIL 语义。禁止任何站点特判。
  - health 顶层 `status` 保留二态 `healthy/disabled`，另加诊断三态 `healthState`（`AUTOMATED_HEALTHY`/`MANUAL_VERIFIED`/`DISABLED`）与 `automatedContentCheck`（`PASS`/`BLOCKED_BY_WAF`/`FAIL`/`UNKNOWN`）。合法组合：`healthy+AUTOMATED_HEALTHY`、`healthy+MANUAL_VERIFIED`、`disabled+DISABLED`；非法组合客户端 DENY。
  - **`healthy` 仅表示机器基础安全门与当前 verificationMode 所要求的安全条件成立，【不】意味着内容级自动检查 PASS**（`healthy+MANUAL_VERIFIED+BLOCKED_BY_WAF` 即内容被 WAF 阻断、由人工许可承接）。
  - manual 模式 ALLOW 需 **有效 maintenancePermit**：12–24h，含 `issuedAt/expiresAt/approvedHost/configVersion/siteConfigHash/verificationMethod/verificationNotes` + 全部 7 项 attestation；任何关键字段缺失 → DENY；不允许永久 permit、不允许自动续签；permit 绑定 approvedHost/configVersion/siteConfigHash/verificationMode，换域名或配置变化后旧 permit 自动失效。
  - FAIL / 通用 UNKNOWN **永远不能人工翻案**（manual renew 门禁要求 health 已为 MANUAL_VERIFIED + BLOCKED_BY_WAF）；candidate 永远不能进入跳转链；禁止 fallback 旧域名/候选域名。
  - 时钟异常防护：客户端拒绝 `now < permit.issuedAt` 与 `now < health.generatedAt`（防回拨时钟复用过期许可），结合短 TTL 双重收窄窗口。
  - 人工签发 permit 走 `tools/domain-migrate.py renew --site ncat --issued-by 姓名 --verification-method … --verification-notes … --attestation <7 项>`（TTL 默认 24h，manual 强制 [12h,24h]）。
- **当前状态（2026-08-27 更新）**：ncat = `healthy`（approvedHost=`www.ncat21.com`，唯一 approved host，configVersion=14）；health.json = `healthy + MANUAL_VERIFIED + BLOCKED_BY_WAF`（DNS/TLS PASS，内容被 WAF 阻断、由人工许可承接）；`maintenancePermit` 已签发（TTL 12h，人工 renew，禁止 24h/自动续签/永久 permit）。**状态只能人工变更：permit 到期须人工续签；禁止自动续签、自动改状态、自动 candidate→approved。**
- **watchdog 与部署**：watchdog 用 `GITHUB_TOKEN` push health.json 到 main **不会**触发 `update-contributions.yml`（GitHub 防递归规则），所以 watchdog 自己带部署步骤（Setup Pages + deploy-pages）。两者共用 `concurrency.group: pages` 防冲突。
- 测试：`node test/watch-security.js`（177 个用例）+ `node test/fault-drill.js`（55）+ `node test/hash-crosscheck.js`（63）+ `python test/candidate-security.py`（52）+ `python test/dns-security.py`（55）+ `python test/domain-migrate-security.py`（77），全部 exit 0 才通过。

## GitHub Actions 部署坑（重要，2026-09-07 新增）
- **Pages 发布包同步（2026-11-18）**：曾出现上传成功但紧接着 deploy-pages 查询到 0 个 artifact，重跑后又因同名包累计变成 2 个失败。`update-contributions.yml` 现用 `github-pages-${{ github.run_id }}-${{ github.run_attempt }}` 为上传/部署指定相同独立包名，并在部署前用 `gh api` 最多轮询 30 秒确认当前包可见（需要 `actions:read`）。不要把上传和部署的包名改成不同值，或退回重试共享同名包。
- 仓库有两个 workflow 都会部署到 GitHub Pages，且共用 `concurrency.group: pages`（后部署的覆盖先部署的）：
  1. `update-contributions.yml`：每天 08:17（北京）+ 每次 push main 触发，**构建前会 fetch_contributions.py** 更新热力图数据。
  2. `watchdog.yml`：每 6 小时触发，**构建前原来没有 fetch_contributions.py**（2026-09-07 已修复，commit 390dc5a）。
- **坑**：watchdog 每 6 小时跑一次，如果它构建前不 fetch contributions，就会用仓库里旧的 `source/data/contributions.json` 构建并部署，覆盖掉 update-contributions 刚更新的最新热力图数据——表现为热力图贡献数停留在某个旧日期（曾停在 2026-08-15，totalContributions=96）。
- **规则**：**任何会执行 `hexo generate` + `deploy-pages` 的 workflow，构建前都必须跑 `fetch_contributions.py`**（带 `GH_TOKEN` 环境变量）。新增部署 workflow 时务必检查这一点。
- **凭据失效恢复（2026-10-01）**：两个部署 workflow 同时提供 `GH_FALLBACK_TOKEN: ${{ github.token }}`。`fetch_contributions.py` 仅在主凭据缺失或 HTTP 401 时用 Actions 自带凭据读取公开统计；其他错误及两路失败仍阻止构建，不能忽略抓取失败而发布旧数据。
- 同理，如果未来有其他需要定时更新的静态数据（如 finance 行情），也要注意所有部署 workflow 都必须在构建前更新该数据，否则会被覆盖回旧值。

## 后续工作方式
1. 改代码 → 本地 `hexo s` 预览验证 → `git commit` → `git push origin source:main` → **自动部署（约 1-2 分钟），无需手动触发**。
2. 尽量只改需要改的地方，不引入无关变更。
3. 提交前先 `git status` 检查是否有历史遗留的本地未提交改动——用户说"线上没生效"时，多半是改动没推送，先查 diff 再动手。

## 私密文章加密（/private/）与历史重写（2026-10-25，重要）
- 链路：明文只存在本机 Obsidian（`D:\obsidian\Obsidian Vault\博客文章\我的爱情观.md`、`我的世界观.md`、`我的前半生.md`；《我的前半生》图片在 `D:\photo\wodeqianbansheng\`）→ `node tools/private-encrypt.js`（交互输入口令，PBKDF2-SHA256 600000 次 + AES-256-GCM，全局单 salt）→ 写出 `source/data/private/essays.json`（**只含密文**）→ 浏览器 `source/js/private-essays.js` 用 `crypto.subtle` 解密，派生密钥按 salt 缓存在 `localStorage['private-key-v1']`。
- **绝对规则：不要把 `--demo` 生成的密文提交进仓库。** `--demo` 的固定口令明文写在脚本里，等于公开密码。换口令只需重跑脚本（salt 会变，旧的缓存密钥自动失效），不需要改前端。
- **历史重写记录（2026-10-25）**：首版提交 `a1d02ed` 曾用 `--demo` 口令加密并公开推送，等于内容可公开解密。已用 `git filter-repo --force --invert-paths --path source/data/private/essays.json` 从全部历史移除该路径（完整备份 `D:\blog-mirror-backup-20261025.git`），再以新口令密文重新提交一次（新历史中该文件只有 1 个提交），并 `git push --force origin source:main` / `source:source` 覆盖远端。
- 若要再次重跑 filter-repo：先删 `.git/filter-repo/already_ran`，否则它会要求交互确认而卡住；filter-repo 会移除 `origin`，记得重新 `git remote add origin git@github.com:MuAn1228/MuAn1228.github.io.git`。重写后本地 `main` 与远端已分叉，日常仍用 `source` 分支推送，不要误推旧 `main`。
- **残留暴露面（git 无法修改）**：`refs/pull/2/head`、`refs/pull/3/head` 是 GitHub 内部 ref，其历史仍含 `a1d02ed`；只能删除对应分支（已删 dependabot three-0.186.1 并关闭 PR #3），彻底清除缓存提交需要 GitHub Support。不要以为重写历史就等于全网不可见。

## ncat maintenancePermit 续签
- 当前 permit 有效期至北京时间 **2026-08-28 06:33**（expiresAt=2026-08-27T22:33:39Z），configVersion=14，approvedHost=www.ncat21.com。
- 到期后手动执行：`powershell -ExecutionPolicy Bypass -File d:\blog\tools\renew-permit.ps1`
- 脚本已内置 [0/4] 同步远端 health.json 步骤，无需手动 fetch。脚本依赖 `$env:GITHUB_TOKEN` 环境变量（Fine-grained PAT，需 source 仓库 Pull requests: Read and write 权限）。
- 若续签时提示 token 权限不足，先检查 `$env:GITHUB_TOKEN` 是否有效。
