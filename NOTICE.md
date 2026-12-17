# 资料来源与致谢

这份仓库包含本地读取器、手写的中文路线与战斗提示、物品规则、前端界面及封面。仓库没有附带游戏安装包、解包后的游戏资源库、第三方可执行程序或任何玩家的存档。

## 存档和安装文件

Windows 桌面版内置 [Node.js](https://nodejs.org/) 读档程序及 [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) 的 WinForms 组件和加载器。Node.js 声明可在「存档管理」打开，WebView2 SDK 的 LICENSE 和 NOTICE 随桌面组件一同释放。系统提供的 WebView2 Runtime 独立安装。实景背景使用玩家本机存档自带的图像，没有随仓库或 EXE 分发。

格式研究参考了 [Norbyte 的 LSLib](https://github.com/Norbyte/lslib) 和 [DanFinchUK 的 BG3 存档格式笔记](https://github.com/DanFinchUK/bg3-savefile-parser/blob/master/FORMAT.md)。本项目使用 JavaScript 在本地读取所需字段，运行时不需要安装上述项目。

游戏内的任务日志、物品显示名、目标标记和缩略图由使用者自己的游戏安装和存档提供。安装包中的资源与本项目分开保存，使用者无需上传这些文件。

## 攻略参考

感谢 [BG3 Wiki](https://bg3.wiki/) 社区贡献者。以下是编写和复核路线、技能与物品说明时使用的主要参考。更多条目链接可在各步骤的资料入口查看。

- 地标与路线包括[幽暗地域](https://bg3.wiki/wiki/Underdark)、[复仇之炉](https://bg3.wiki/wiki/Grymforge)、[瑰晨修道院](https://bg3.wiki/wiki/Rosymorn_Monastery)、[吉斯洋基养育间任务](https://bg3.wiki/wiki/Find_the_Githyanki_Cr%C3%A8che)、[月出之塔](https://bg3.wiki/wiki/Moonrise_Towers)与[营救高公爵](https://bg3.wiki/wiki/Rescue_the_Grand_Duke)。
- 战斗与装备包括[精金熔炉](https://bg3.wiki/wiki/The_Adamantine_Forge)、[熔炉守卫](https://bg3.wiki/wiki/Grym)、[惧魔](https://bg3.wiki/wiki/Gremishka)、[悼霜](https://bg3.wiki/wiki/Mourning_Frost)与[蜘蛛里拉琴](https://bg3.wiki/wiki/Spider%27s_Lyre)。
- 角色规划参考[邪术师](https://bg3.wiki/wiki/Warlock)、[野蛮人](https://bg3.wiki/wiki/Barbarian)、[游荡者](https://bg3.wiki/wiki/Rogue)和[古贤之誓](https://bg3.wiki/wiki/Oath_of_the_Ancients)。

## 美术与标识

[封面](public/assets/abbey.jpg) 为本项目使用 AI 生成的奇幻山间修道院插画。页面图标使用内嵌 SVG。游戏名称和商标仅用于说明兼容对象。外部链接指向的内容、游戏素材和第三方标识不包含在本项目的代码许可中。
