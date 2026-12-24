# 南京大学苏州校区 3D

一个可在浏览器中探索的 3D 校园，使用 `three.js` 构建。可以步行、骑行或操控无人机飞行，跟随三个初始任务，激活传送点并拍照。界面提供中英文两种语言。

非官方项目，与南京大学无关。

## 修改代码
编辑源代码模块，而不是 `app.js`。然后运行：

```
npm install
npm run build
```

将新的 `app.js` 和 `index.html` 与你的更改一起提交。

提交前请运行：

```
npm run format
npx playwright install chromium   # 仅首次需要
npm test
```

测试会在 Chromium 中打开真实页面。GitHub 会对每个 pull request 运行同样的检查，并确认 `app.js` 与源代码一致。

要在本地运行，请在此文件夹中启动一个 Web 服务器，例如 `npx serve` 或 `python3 -m http.server`。直接从磁盘打开 `index.html` 无法运行。

| 文件 | 内容 |
| --- | --- |
| `main.js` | 游戏循环、相机、控制、设置、拍照模式 |
| `quests.js` | 三个任务、它们的人物和道具 |
| `map.js`、`nav.js` | 校园地图、传送点、路线指引 |
| `core.js`、`data.js` | 校园规划数据和共享函数 |
| `terrain.js`、`buildings.js`、`places.js`、`nature.js`、`sky.js` | 世界 |
| `people.js`、`student.js` | 学生、交通、动画 |
| `i18n.js` | 中文和英文文本 |

## 致谢

见 `CREDITS.txt`。请将该文件保留在仓库中：学生模型的许可证要求包含其声明。


# Nanjing University Suzhou Campus in 3D

An explorable 3D campus for the browser, built with `three.js`. Walk, cycle or fly a drone, follow three starting quests, activate teleport points and take photos. Interface in Chinese and English.

Unofficial project, not affiliated with Nanjing University.

## Change the code

Edit the source modules, not `app.js`. Then run:

```
npm install
npm run build
```

Commit the new `app.js` and `index.html` together with your changes.

Before you commit, run:

```
npm run format
npx playwright install chromium   # first time only
npm test
```

The tests open the real page in Chromium. GitHub runs the same checks on every pull request, and also checks that `app.js` matches the source.

To run it locally, start a web server in this folder, for example `npx serve` or `python3 -m http.server`. Opening `index.html` directly from disk does not work.

| File | Contents |
| --- | --- |
| `main.js` | Game loop, camera, controls, settings, photo mode |
| `quests.js` | The three quests, their people and props |
| `map.js`, `nav.js` | Campus map, teleport points, route guidance |
| `core.js`, `data.js` | Campus plan data and shared functions |
| `terrain.js`, `buildings.js`, `places.js`, `nature.js`, `sky.js` | The world |
| `people.js`, `student.js` | Students, traffic, animation |
| `i18n.js` | Chinese and English text |

## Credits

See `CREDITS.txt`. Keep that file in the repository: the licence of the student models requires its notice.
