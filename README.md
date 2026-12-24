# 旅团手记 · BG3 Companion

在自己的电脑上读取《博德之门 3》存档，查看接下来去哪、出发前准备什么，以及哪些任务已经结束。

**简体中文** · **Windows x64 / Steam** · **WebView2 独立桌面窗口** · **只读存档**

![旅团手记封面，夕照下的山间修道院](public/assets/abbey.jpg)

> 这是一个非官方玩家工具。攻略、物品说明和战斗提示包含剧透。请将项目下载到自己的电脑运行。GitHub 仓库和 GitHub Pages 无法直接扫描你的本机存档。

## 快速开始

# 旅团手记 v1.4.0 ｜ 三章隐藏遭遇与更新提醒

**旧版用户请先关闭手册，下载本页 Assets 里的 BG3-Companion-v1.4.0-win-x64.exe，双击新版启动。** 原有 EXE 不会自动升级。Windows x64 需要 WebView2 运行时，无需 Node.js。使用自定义配置的玩家可将新版放回原目录。

- 「探索路线 → 地点与遭遇」覆盖三章 107 处，新增第一章 23 处、第二章 18 处、第三章 28 处。包含无独立任务日志的可选区域、对话、战斗和机关。
- 搜索“食人魔”“幽影獒犬”“萨林”或“骨刺手套”查看路线、备战及获取条件。新增内容会改变进度百分比的分母。
- 对能从随身物品核实的取物目标自动标记。没有充分证据的遭遇仍可手动确认。
- 可从侧栏「检查更新」开启启动提醒，默认关闭。只查询 GitHub 公开发行页，不上传游戏数据，不会自动安装。
- 本程序未做 Windows 发布者签名。附 SHA256SUMS.txt 供核对，下载后可在 PowerShell 执行 `Get-FileHash .\BG3-Companion-v1.4.0-win-x64.exe`。

[今后请从这里查看最新正式版](https://github.com/JudyLi04/Baldur-s-Gate-3-Local-Game-Assistant-zh/releases/latest)

### 玩家使用 Windows 单文件版

1. 在 GitHub 仓库的 **Releases → Assets** 中下载 `BG3-Companion-v1.2.0-win-x64.exe`。只需要这一个文件，无需安装 Node.js、解压源码或下载其他玩家的存档。
2. 确保游戏已在这台电脑上存过档。双击 EXE 即可打开独立桌面窗口。启动时不打开外部浏览器或命令行。首启会在 `%LOCALAPPDATA%\BG3Companion` 解压并校验组件，随后读取本机游戏资料。
3. 右上角可选 **存档实景**、**暮色修道院** 和 **经典浅色**。实景取自当前存档内置缩略图，切换存档时自动更新，缺图时显示插画。缩略图的清晰度由游戏决定。
4. 游戏保存后手册会跟随新档。重复双击会尝试唤起已有窗口。关闭主窗口会一并退出本地读档服务。点击资料链接可在应用内的独立资料窗口阅读。

推荐 Windows 10/11 x64、.NET Framework 4.8 或更高版本和 [Microsoft Edge WebView2 Evergreen 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。若系统已具备这些组件，下载一个 EXE 即可。程序不自动安装系统组件。

本版没有 Windows 发布者签名。请从可信来源下载，可将 PowerShell 命令 `Get-FileHash .\BG3-Companion-v1.2.0-win-x64.exe` 的结果与发布者提供的 SHA256SUMS.txt 核对。遇到系统拦截时请先确认来源，亦可选择源码版。

### 从源码运行浏览器版

GitHub 的 **Code → Download ZIP** 提供项目源码。使用以上 EXE 的玩家可跳过这一节。

1. 在游戏中至少保存过一次。为获得完整中文任务名和装备匹配，建议装好简体中文游戏资源。
2. 安装 [Node.js 24 或更新版本](https://nodejs.org/zh-cn/download)。打开一个新的终端，运行 `node -v` 检查版本。项目使用 Node.js 内置的 [Zstandard 解压功能](https://nodejs.org/api/zlib.html)，无需运行 `npm install`。
3. 在仓库页面选择 **Code → Download ZIP**，把压缩包完整解压。找到与本说明同一层的 **启动游戏助手.cmd**，双击运行。
4. 保持命令行窗口打开。如果浏览器没有自动打开，请访问 [http://127.0.0.1:9743/](http://127.0.0.1:9743/)。首次载入会从游戏目录建立内存索引，请稍候。
5. 游戏内保存后，助手会跟随最新写入的存档。结束使用时在命令行窗口按 **Ctrl+C** 停止服务。只关闭浏览器标签页会保留服务。

也可以在项目根目录打开 PowerShell 执行以下命令，再访问上面的本机地址。

```powershell
node server.mjs
```

不需要 Steam 密码、API Key、Codex、模组或游戏脚本扩展。请通过本机服务访问页面，直接打开 `public/index.html` 无法连接存档读取器。

## 手册里有什么

| 页面 | 使用方法 |
| --- | --- |
| 冒险总览 | 查看当前区域、出战队伍和建议先做的事。选择步骤可看详细走法。 |
| 探索路线 | 按章和区域筛选待办。进入「存档任务」查看进行中与已结案的日志。部分路线带编号方位图和任务坐标。 |
| 战斗打法 | 点击路线中的 **⚔ 备战** 查看敌人特点、开局建议、当前队伍分工和可用物品。某些战斗可通过交涉或绕行避免。 |
| 装备备忘 | 在已收集与待收集之间对照。按武器、护具、药品、卷轴、补给等分类，查看任务物品的用途。 |
| 当前队伍 | 根据职业和等级查看升级方向，从已识别的随身物品中挑选配装候选。 |
| 存档管理 | 切换存档、查看存档自带的缩略图。查看历史存档时，下一次检测到新的存档写入会恢复跟随。 |

按 **Ctrl+K** 搜索任务、物品、攻略和队员。首次游玩想少看剧透时，可以只展开当前区域的下一步。

### 如何判断进度

- 页面通常每 8 秒检查一次文件变化，切回页面或关闭详情时也会检查。后台标签页可能受浏览器限速。浏览详情时暂缓切档。
- 「最新」依据文件修改时间。复制旧档和 Steam 同步可能影响排序。只在游戏中读档、走动或换装，尚未再次保存时，手册不会得知这些变化。
- 「已完成」表示匹配到了相应任务事件或物品。「已结案」也可能代表选择了其他分支。进度百分比只统计手册收录的步骤。未识别的部分可手动补记或跳过。
- 当前收录 **38 个攻略步骤、32 项可能发生的战斗**，第一章较详细。游戏日志独立读取，覆盖范围可以超过手写攻略。未收录路线的任务可能只有原始日志。

## 自动查找与自定义路径

默认无需配置。程序会查找当前 Windows 用户的 Larian 存档、Steam 本地缓存，并通过 Steam 注册信息、`libraryfolders.vdf` 和游戏安装清单寻找不同硬盘上的游戏库。

| 内容 | 常见位置 |
| --- | --- |
| Larian 存档 | `%LOCALAPPDATA%\Larian Studios\Baldur's Gate 3\PlayerProfiles\Public\Savegames\Story` |
| Steam 本地缓存 | `<Steam>\userdata\<账号目录>\1086940\remote\_SAVE_*\Savegames\Story` |
| 游戏资料 | `<游戏库>\steamapps\common\Baldurs Gate 3\Data`，应包含 `Gustav.pak` |
| 简体中文资料 | 游戏 Data 目录下的 `Localization\Chinese\Chinese.pak` |

**只在未找到文件、需要固定角色目录或更换端口时设置。** 将以下示例保存为 UTF-8 文本，修改需要指定的路径，关闭程序再重新启动。请保留 .json 后缀，留空的选项沿用自动查找。

| 运行方式 | 配置文件名 | 存放位置 |
| --- | --- | --- |
| 单文件 EXE | `BG3-Companion.config.json` | 和 EXE 放在一起 |
| 源码版 | `config.json` | 与 server.mjs 同目录，可复制 [config.example.json](config.example.json) |

```json
{
  "port": 9743,
  "saveDir": "",
  "dataDir": "E:/SteamLibrary/steamapps/common/Baldurs Gate 3/Data",
  "steamPath": ""
}
```

- `saveDir` 指向 `Story` 文件夹或直接包含 `.lsv` 的文件夹。指定后**只扫描这个目录和它的直接子目录**，适合多用户或隔离的存档副本。不要填写单个文件名。
- `dataDir` 指向包含 `Gustav.pak`、`Shared.pak` 等文件的 `Data` 文件夹。若不确定位置，可在 Steam 中浏览游戏本地文件，再进入 Data。
- `steamPath` 指向包含 `steamapps` 和 `userdata` 的 Steam 客户端根目录。单独的游戏库通常只需设置 `dataDir`。
- `port` 控制本地读档服务的端口。桌面版默认使用 9743，在占用时依次尝试后续 9 个端口。不同端口分别保存手动记录。
- 路径请写成 `E:/Games/...` 或使用双反斜杠。相对路径从配置文件所在目录解析。配置值不会展开 `%LOCALAPPDATA%` 等变量，请填实际路径。
- 可选环境变量为 `BG3_SAVE_DIR`、`BG3_DATA_DIR`、`BG3_STEAM_PATH`、`BG3_COMPANION_PORT`，优先于配置文件。

## 隐私与兼容性

- 服务只监听 `127.0.0.1`。存档、缩略图和游戏资料按需在本机读取，助手不会向外部上传这些内容，也不会写回游戏目录。点击百科资料链接时会访问外部网站。存档截图仅在本机读取，不随安装包分发。
- 手动标记和背景偏好由当前的 WebView2 或浏览器本地存储保存，桌面版不会自动导入旧浏览器里的手动标记。清理应用数据、更换端口或浏览器可能使这些标记不可见。服务没有用户认证，请勿转发到公网或共享端口。
- 自动发现会检查本机可访问的多个 Steam 账号缓存。共享电脑建议设置 `saveDir`。不要公开个人存档、配置文件、含角色信息的截图或未经处理的日志。
- 在 Windows Steam 版和 Node.js 24 上验证。其他平台或商店版本尚未验证。读取器支持 LSPK v18 的非 solid 包，要求可读的 SaveInfo.json。游戏更新、超大条目、模组和格式差异可能导致部分解析失败。
- 缺少中文包时会尝试英文包。找不到游戏资源时部分名称会显示内部编号。**物品名称匹配主要针对简体中文**，其他语言下装备推荐和收集状态可能不完整。
- 持有人按物品和出战角色的存档坐标推断。队员位置重合、容器、同名物品可能造成误差。营地箱、留营队员、堆叠数量和实际穿戴栏未完整覆盖。待收集为精选清单，可能包含已卖出或错过的物品。
- 升级与配装采用规则推荐，邪术师、野蛮人、游荡者和圣武士的建议更详细。兼职、属性和专长需在游戏里核对。方位图标示地标顺序，无法实时避障或自动寻路。

## 常见问题

| 现象 | 处理方式 |
| --- | --- |
| 双击后找不到窗口 | 在任务栏检查旅团手记是否已运行。检查 WebView2 运行时是否已安装，并确认个人缓存目录可写。 |
| 提示配置错误 | 检查 EXE 旁的可选配置文件 BG3-Companion.config.json 是否为有效 JSON。没有自定义路径时可将文件改名后重试。 |
| 源码版找不到 node | 安装 Node.js 24+，重新打开终端确认 `node -v`。也可在项目目录执行 `node server.mjs` 查看错误。 |
| 端口已被占用 | 已启动过就直接访问原来的地址。否则关闭旧服务或在配置中换一个端口。 |
| 无存档或读到别人的进度 | 在「存档管理」检查文件时间。把 `saveDir` 指向自己存档的 Story 目录，确认有非空的 .lsv 文件。 |
| 名称显示编号或任务说明缺失 | 核对 `dataDir` 和简体中文资源是否完整，改完配置后重启服务。 |
| 进度未更新 | 在游戏里保存，等待写入结束，关闭详情并切回手册。若刚完成云同步，请核对最新文件时间。 |
| 某个新档无法解析 | 先试另一个存档。反馈时请提供脱敏后的报错、Node.js 版本、游戏版本和是否使用模组。无需附存档。 |

## 开发与贡献

### 生成 Windows 单文件版

构建使用 [Node.js 单文件应用与虚拟文件系统](https://nodejs.org/api/single-executable-applications.html)。已测试 [Node.js v26.15.0 Windows x64 官方 ZIP](https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip)。请解压官方 ZIP，保留同目录的 LICENSE。仅构建 EXE 需要这个版本。源码本身可以在 Node.js 24 运行。

在项目根目录执行以下命令，将第一行路径替换为解压后的实际位置。

```powershell
$node = 'E:/tools/node-v26.15.0-win-x64/node.exe'
& $node --test
& $node build-windows.mjs
& $node verify-windows.mjs
```

构建时使用 Windows PowerShell 5.1、自带的 .NET Framework 64 位 C# 编译器以及 [WebView2 SDK 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50)。[构建脚本](windows/Build.ps1)从 NuGet 获取指定版本并核对 SHA-256。离线构建可设置环境变量 `BG3_WEBVIEW2_PACKAGE` 指向已下载的同版本 .nupkg。Windows 图形入口为 [Launcher.cs](windows/Launcher.cs)，窗口代码见 [CompanionForm.cs](windows/CompanionForm.cs)。

`verify-windows.mjs` 检查内部读档程序、空存档、自定义路径、页面资源和重复启动。可选参数 `--local-saves` 会额外只读检查本机的真实存档。发布前请另行打开桌面版，在实际 WebView2 窗口中测试读档、背景切换和退出。

**发布时只将 dist 目录中的 BG3-Companion-v1.2.0-win-x64.exe 和 SHA256SUMS.txt 作为 Release 附件**。同目录的 BG3Reader.exe、DLL、SDK 和配置都是构建中间文件。WebView2 SDK 许可与通知文件会在首次启动时随组件释放到 `%LOCALAPPDATA%\BG3Companion\app-1.2.0-x64`。内置 Node.js 的许可和手册使用说明可在「存档管理」中打开。

### 维护源码

无需构建前端。在仓库根目录执行 `node --test` 运行测试。测试会在系统临时目录中构造示例包与虚拟 Steam 游戏库，结束后清理，无需安装游戏。

| 文件 | 内容 |
| --- | --- |
| [server.mjs](server.mjs) · [paths.mjs](paths.mjs) | 回环 HTTP 服务、配置、Steam 多库查找、存档扫描与去重 |
| [save-reader.mjs](save-reader.mjs) · [campaign.mjs](campaign.mjs) | LSPK、LSF、压缩数据、任务、地图和物品解析 |
| [public/guide.mjs](public/guide.mjs) · [public/plans.mjs](public/plans.mjs) | 区域资料、任务识别规则、路线与战斗攻略 |
| [public/pack.mjs](public/pack.mjs) | 背包分类、剧情物品提示、职业规划与配装 |
| [public/app.mjs](public/app.mjs) · [public/index.html](public/index.html) | 中文界面、搜索、路线示意图与自动刷新 |
| [test/companion.test.mjs](test/companion.test.mjs) | 无需真实存档的回归测试 |

欢迎补充支线、职业、物品和分支判断。提交时请说明对应章节及验证方式。请勿提交游戏原包、提取的文本库、玩家存档、账号信息或个人配置。

## 来源与许可

项目代码及原创说明使用 [MIT 许可证](LICENSE)。游戏名称和相关内容归各自权利人所有。本项目与 Larian Studios、Wizards of the Coast 和 Valve 无官方关联。

格式研究、攻略参考与封面说明见 [资料来源与致谢](NOTICE.md)。
