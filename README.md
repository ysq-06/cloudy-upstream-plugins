# Cloudy 上游兼容音源插件独立仓库（`v1.2.0`）

本仓库与 **Cloudy Multi** 聚合版插件目录（`cloudy-local/plugins/` 及 `cloudy-plugins` / `cloudy-plugin-*` 仓库）完全独立存放，严格遵循原版上游 [`nya-owo/cloudy`](https://github.com/nya-owo/cloudy) 音源插件规范（`docs/plugins.zh-CN.md`，截至 `6d7b2ae` / `cloudy api: 1`）。

> 本仓库为汇总分发仓库（包含 6 个纯上游音源插件的源码与打包）。若需在原版 Cloudy 中通过 `owner/repo` 直接安装与自动更新单个插件，请使用下方表格中的**独立插件仓库**。

## 汇总下载

- GitHub Releases：[v1.2.0](https://github.com/ysq-06/cloudy-upstream-plugins/releases/tag/v1.2.0)
- Gitee 镜像：[v1.2.0](https://gitee.com/shuoqi628/cloudy-upstream-plugins/releases/tag/v1.2.0)

## 包含插件与独立仓库（均为 `v1.2.0`）

| 目录 | ID | 独立仓库（GitHub / Gitee） | 发行包 | 主要适配点 |
| --- | --- | --- | --- | --- |
| `qq/` | `qq` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-qq) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-qq) | `cloudy-plugin-qq-v1.2.0.zip` | 新增原生 **QQ 扫码**（`ptlogin2` + `qrImage`），支持 `QQ` / `微信` / `网页` 三种登录方式；保留 `color`、`hires`；移除重复 `defaultQuality`/`clearLogin` |
| `kugou/` | `kugou` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-kugou) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-kugou) | `cloudy-plugin-kugou-v1.2.0.zip` | `permissions.network` 收敛为 `*.kugou.com`；移除重复 `defaultQuality`/`clearLogin` |
| `bodian/` | `bodian` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-bodian) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-bodian) | `cloudy-plugin-bodian-v1.2.0.zip` | 收敛为 `*.kuwo.cn`；保留移除 `audition` 试听回退修复；移除重复设置 |
| `bilibili/` | `bilibili` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-bilibili) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-bilibili) | `cloudy-plugin-bilibili-v1.2.0.zip` | 移除重复 `aisubtitle.hdslb.com` 及 `defaultQuality`/`clearLogin` |
| `fnos/` | `fnos` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-fnos) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-fnos) | `cloudy-plugin-fnos-v1.2.0.zip` | 修正 `qualities` 从低到高（`standard → high → lossless`）；保留 `{setting:server}` 动态域名；移除重复 `clearLogin` |
| `lx/` | `lx` | [GH](https://github.com/ysq-06/cloudy-upstream-plugin-lx) / [Gitee](https://gitee.com/shuoqi628/cloudy-upstream-plugin-lx) | `cloudy-plugin-lx-v1.2.0.zip` | 移除 `permissions.network: ["*"]` 改为 `{setting:baseUrl}` / `{setting:sourceUrl}`；`scriptFile` 改为 `accept: [".js", ".json"]`；移除聚合版私有 `page: "sources"`；新增 `color`、`files` 持久化与 `action` 连通性检查 |

## 与 Cloudy Multi 聚合版的区别

- 本系列仓库面向原版上游 **`nya-owo/cloudy`**（`1.5.5+` / `cloudy api: 1`），不包含聚合版私有字段（如 `page: "sources"`）及聚合版扩展包（如 Wallpaper Engine 壁纸插件、多音源聚合扩展等）。
- 若你使用的是 **Cloudy Multi 聚合版**，请继续使用独立的 [`ysq-06/cloudy-plugins`](https://github.com/ysq-06/cloudy-plugins)（及 Gitee 镜像 [`shuoqi628/cloudy-plugins`](https://gitee.com/shuoqi628/cloudy-plugins)）。

## 本地打包

```powershell
.\pack-all.ps1
```

产物输出到 `dist/`（仅含上述 6 个纯上游音源插件的 `.zip`，不混杂聚合版扩展包）。
