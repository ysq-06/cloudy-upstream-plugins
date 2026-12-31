# Cloudy 上游兼容音源插件独立仓库（`v1.3.0`）

本仓库与 **Cloudy Multi** 聚合版插件目录（`cloudy-local/plugins/` 及 `cloudy-plugins` / `cloudy-plugin-*` 仓库）完全独立存放，严格遵循原版上游 [`nya-owo/cloudy`](https://github.com/nya-owo/cloudy) 音源插件规范（`docs/plugins.zh-CN.md`，已对齐 `1.5.5+` 至 `main` @ `dbc10824` / `cloudy api: 1`）。

> 本仓库为汇总分发仓库（包含 6 个纯上游音源插件的源码与打包）。若需在原版 Cloudy 中通过 `owner/repo` 直接安装与自动更新单个插件，请使用下方表格中的**独立插件仓库**。

## 汇总下载

- GitHub Releases：[v1.3.0](https://github.com/ysq-06/cloudy-upstream-plugins/releases/tag/v1.3.0)（上一版 [v1.2.0](https://github.com/ysq-06/cloudy-upstream-plugins/releases/tag/v1.2.0)）
- Gitee 镜像：[v1.3.0](https://gitee.com/shuoqi628/cloudy-upstream-plugins/releases/tag/v1.3.0)

## `v1.3.0` 维护要点（封面加载修复 & 上游新接口对齐）

- **彻底修复上游 `picture.Sized` 回退导致封面加载失败/双 `?` / 内网 `http://` 被改写**：上游 `sizedImage` 在 URL 不含 `{size}` 时会回退到 `picture.Sized`，强行将 `http://` 改为 `https://` 并在末尾追加 `?param=NxN`。本版为所有插件的图片 URL 统一补齐 `{size}`（原生尺寸占位符或 `?_={size}` / `&_={size}` 哨兵，兼容 PR #916 的 `music.SizedImage` 与 `music.FullImage`）。
- **对齐上游 `webAddress` 安全过滤（PR #898）**：所有图片 / 头像 / 字幕地址均规范化为 `https://` 或 `http://`，丢弃非 Web 协议地址。
- **对齐 `stream({ avoid, signal })` 与结构化错误码**：`qq`、`kugou`、`bilibili`、`lx` 优先避开 `avoid` 中的坏节点 CDN；错误统一使用 `{ code, message }`（如 `setup`、`signIn`、`noStream`、`rateLimited`、`unavailable`）。
- **规范 `signIn` 与 `signal` 传递**：中止后不再调用 `host.signInPrompt`；`qq` 微信扫码已扫描态补齐 `scanned: true`；移除清单中已不存在的旧 `webLogin` / `clearLogin` 死分支。

## 包含插件与独立仓库（均为 `v1.3.0`）

| 目录 | ID | 独立仓库（GitHub / Gitee） | 发行包 | 主要适配点 |
| --- | --- | --- | --- | --- |
| `qq/` | `qq` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-qq) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-qq) | `cloudy-plugin-qq-v1.3.0.zip` | 封面升级 `T002R800x800M000` 并优先 `album.pmid` + `{size}` 哨兵；新增 `qpic.y.qq.com`/`p.qpic.cn`/`*.qlogo.cn` 图片头规则；`playlist()` 切换 `musicu` `uniform_get_Dissinfo` 主接口（兼容旧 CGI 回退）；`lossless`/`hires` 增加绿钻 VIP 标签（不锁播）；支持 `avoid` 选 `sip` 与微信 `scanned: true` |
| `kugou/` | `kugou` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-kugou) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-kugou) | `cloudy-plugin-kugou-v1.3.0.zip` | 保留原生 `/stdmusic/{size}/` 动态尺寸并补读 `trans_param.union_cover`；支持 `avoid` 避让坏 CDN；错误码与 `signal` 规范化 |
| `bodian/` | `bodian` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-bodian) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-bodian) | `cloudy-plugin-bodian-v1.3.0.zip` | 移除盲改 `.webp -> .jpg`（上游已原生解码 WebP）；改用酷我 `/star/albumcover/{size}/` 动态尺寸；错误码与 `signal` 规范化 |
| `bilibili/` | `bilibili` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-bilibili) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-bilibili) | `cloudy-plugin-bilibili-v1.3.0.zip` | `hdslb.com/bfs/` 图片附加 `@{size}w_{size}h_1c.jpg` 并与字幕 URL 规范化分离；风控返回 `rateLimited`；`stream` 汇总 `backupUrl` 并避让 `avoid` |
| `fnos/` | `fnos` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-fnos) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-fnos) | `cloudy-plugin-fnos-v1.3.0.zip` | `coverUrl` 改为 `&size={size}`（不再写死 `600`），保留局域网 `http://` 且消除双 `?`；未配置地址抛 `setup`、过期抛 `signIn` |
| `lx/` | `lx` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-lx) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-lx) | `cloudy-plugin-lx-v1.3.0.zip` | 封面统一 `normalizeCoverUrl`（HTTPS 升级与 `{size}` 处理）；设置与导入变更主动 `emit("accountChanged")`；支持 `avoid` 与 `setup`/`noStream` 错误码 |

## 与 Cloudy Multi 聚合版的区别

- 本系列仓库面向原版上游 **`nya-owo/cloudy`**（`1.5.5+`–`main` / `cloudy api: 1`），不包含聚合版私有字段（如 `page: "sources"`）及聚合版扩展包（如 Wallpaper Engine 壁纸插件、多音源聚合扩展等）。
- 若你使用的是 **Cloudy Multi 聚合版**，请继续使用独立的 [`ysq-06/cloudy-plugins`](https://github.com/ysq-06/cloudy-plugins)（及 Gitee 镜像 [`shuoqi628/cloudy-plugins`](https://gitee.com/shuoqi628/cloudy-plugins)）。

## 本地打包

```powershell
.\pack-all.ps1
```

产物输出到 `dist/`（自动读取各插件 `plugin.json` 的 `version`，清理旧版本并输出 6 个纯上游音源插件的 `.zip` 及 SHA-256）。
