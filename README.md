# 极速旷野 · Coastline Rush

在晴湾海岸自由驾驶，或停下车，步行探索街区。约 0.8 × 1.56 公里的可探索区域，270 枚金币，一条带 10 个计分检查点的计时路线。HTML、CSS、原生 JavaScript 和 Three.js 实现，无须构建、账号或 API 密钥。

## 快速运行

1. 将整个压缩包解压到同一目录，保留 vendor 子目录。不要在压缩包内直接打开文件。
2. 用支持 WebGL 的新版 Edge、Chrome、Firefox 或 Safari 打开 index.html，点“开始游戏”。本地已包含 Three.js，无须联网。音效默认关闭，在主菜单右上角打开。
3. 也可以在该目录打开终端，使用已安装的 Python 3 启动静态服务器：Windows 用 `py -m http.server 8000`，macOS / Linux 用 `python3 -m http.server 8000`。访问 `http://localhost:8000/`，按 Ctrl+C 停止。手机推荐使用下方的 Pages 链接；局域网测试时仅在可信网络下用手机访问 `http://电脑局域网IP:8000/`，并确保防火墙允许访问。

## 怎么玩

- 开局沿公路前进，穿过青色门后开始计时。按箭头和距离依次通过 10 个检查点，每个 250 分，最后一个回到起点。冲线后可继续自由探索；离开起点再折返可再次发车。最佳时间保存在当前浏览器本地存储中，若浏览器禁止存储，关闭页面后可能丢失。
- 不参加计时赛也可以随意探索。车和人均可收集金色圆环，每枚 100 分。计时赛外显示本局探索时间。暂停菜单可重新开始，清空本局进度但保留最佳时间。
- 小地图固定上北，白箭头为朝向，青点为下一目标，黄点为金币，蓝点为停放的赛车。超出小地图范围的目标会标在边缘。

| 动作 | 键盘 | 手机（推荐横屏） |
| --- | --- | --- |
| 前进、倒车或后退 | W / S 或 ↑ / ↓ | 摇杆上下 |
| 左右转向 | A / D 或 ← / → | 摇杆左右，驾驶时斜推边走边转 |
| 加速 / 奔跑 | 按住 Shift 并前进 | 推杆同时按住加速 / 奔跑 |
| 手刹漂移 / 跳跃 | 空格 | 手刹 / 跳跃 |
| 下车、距车不足 5 米上车 | E | 下车 / 上车 |
| 回到公路（取消当前计时挑战） | R | 右上角 ↻ |
| 暂停、继续 | Esc | 右上角 Ⅱ、继续游戏 |

## 发布到 GitHub Pages

1. 登录 GitHub，点击 **New repository**，例如命名为 `coastline-rush`。选择 **Public**，点击 **Create repository**。公开仓库的项目源码也会公开。
2. 打开仓库的 **uploading an existing file** 或 **Add file → Upload files**，从解压目录拖入所有文件和 vendor 文件夹，点击 **Commit changes**。不要只上传 ZIP。确认默认分支为 `main`，且仓库根目录直接显示 `index.html`，不是多套了一层目录。
3. 进入仓库 **Settings → Pages → Build and deployment**，在 **Source** 选择 **Deploy from a branch**，选择 **main** 和 **/(root)**，点击 **Save**。
4. 等待 **Actions** 中 Pages 部署成功，在 **Settings → Pages → Visit site** 打开实际网址。示例：`https://你的用户名.github.io/coastline-rush/`。分享这个网址即可，无需他人安装软件。
5. 后续更新直接向相同分支提交修改。若打开为 404，请确认部署状态、根目录及文件名大小写；若画面不显示，请检查浏览器硬件加速与 WebGL 支持，确认 vendor/three.min.js 一同上传，然后强制刷新。

参考：[GitHub Pages 发布源配置](https://docs.github.com/zh/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 代码导览

- `index.html` / `style.css`：主菜单、操作说明、计时界面、触屏布局和暂停菜单。
- `world.js`：固定种子生成海岸、道路、街区和碰撞盒，重复模型使用 InstancedMesh 渲染。
- `models.js`：程序化拉力赛车及车手模型，静态零件合批、步行动画。
- `controls.js`：统一键盘与多点触控，输出转向、油门及动作。
- `game.js`：主循环、碰撞、相机、计分、小地图和游戏状态。修改 `route` 可调整路线，修改 `move` 可调整速度与跳跃。
- `vendor/three.min.js`：Three.js 0.160.1，MIT 许可证见 `vendor/LICENSE.txt`。使用传统脚本以便直接双击离线运行，此版本控制台的旧构建格式提示不影响游戏运行。
