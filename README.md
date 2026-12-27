# Loon-Plugins

自用 Loon 插件仓库，所有规则与脚本均封装在独立插件中，支持在 Loon 插件列表一键手动启停、零本地残留，并通过 GitHub 持续更新。

## 插件列表

### 1. 酷安去广告（纯 JS 版）

- **插件链接**：`https://raw.githubusercontent.com/Ax767/Loon-Plugins/main/CoolApk/CoolApk_Remove_Ads.lpx`
- **脚本路径**：`CoolApk/coolapk_remove_ads.js`
- **主要特性**：
  - 全量改用纯 JS `http-response` 过滤 `api.coolapk.com`，彻底绕开 `response.json.jq` 在 MITM HTTP/2 → HTTP/1.1 大包（如 `/v6/page/dataList` 数码页）上的 26～61 秒死锁问题。
  - 覆盖开屏与初始化（`/v6/main/init`）、首页信息流（`/v6/main/indexV8`）、数码/话题/分类页（`/v6/page/dataList`、`/v6/main/dataList`）、帖子详情（`/v6/feed/detail`）、评论区（`/v6/feed/replyList`）、底部相关推荐（`/v6/feed/relatedRecommendList`）及搜索热搜/结果页（`/v6/search`）。
  - 广告与归因域名全部收拢在插件 `[Rule]` 内，关闭插件即零残留：
    - 默认拦截：`sdkquic.e.qq.com`、`idfa2.shuzilm.cn`、`iuni.telecome.cn`
    - 插件策略可选（`#!select = 京东营销SDK策略`）：`dg.k.jd.com`、`dgstatic.jd.com`（默认 `DIRECT` 放行，可在插件策略页切为 `REJECT` 拦截）
  - 内置 `[Argument]` 开关：屏蔽搜索页热搜、隐藏发现页「酷品」、过滤底部相关推荐广告、过滤搜索结果页广告。
- **使用建议**：
  - 安装本插件后，请在 Loon 中**停用原有 `酷安去广告` 插件**（以及避免与 `墨鱼去开屏2.0` 的酷安规则叠跑），防止冲突与卡死。
  - 停用或删除本插件后，所有域名拦截规则、重写与脚本均会一并失效，无本地残留。

### 2. Jump 去广告（自用净化版）

- **插件链接**：`https://raw.githubusercontent.com/Ax767/Loon-Plugins/main/Jump/Jump_Remove_Ads.lpx`
- **主要特性**：
  - 完整保留原版 `Jump去广告` 的开屏重写规则（`switch.jumpvg.com/jump/getlaunchad/v2` 与 `/jump/recommend/ad_conf`，并修正了原版正则中 `https:?` 与未转义 `.` 的写法）及纯广告 SDK 域名拦截（`zlsdk.1rtb.net`、`jp.ad.gameley.com`、`toblog.ctobsnssdk.com`、`admobile.top`）。
  - 剔除了原版 `[Rule]` 中全局拦截的 3 个跨 App 业务 CDN 域名，彻底避免误杀其他 App 的按钮图标与图片素材：
    - `s3plus.meituan.net`（美团对象存储 CDN，托管美团 App/小程序按钮切图与字体）
    - `images.pinduoduo.com`（拼多多图片 CDN）
    - `qh-material.taobao.com`（淘宝素材 CDN）
- **使用建议**：
  - 安装本插件后，请在 Loon 中**停用原有 `Jump去广告` 插件**，即可删除本地为绕过误杀添加的 3 条 `DIRECT` 自定义规则（`s3plus.meituan.net`、`images.pinduoduo.com`、`qh-material.taobao.com`），实现零本地残留。
