<p align="center">
  <img src="docs/images/cover.png" width="100%" alt="随手传 · 同一 Wi-Fi 下，用浏览器互传文件">
</p>

<p align="center">
  <strong>一台电脑开房间，其他设备用浏览器加入。</strong><br>
  在 Mac 上粘贴文字，到 Windows 上一键复制。手机发出视频，电脑直接下载原片。
</p>

<p align="center">
  <a href="https://github.com/taolin011/suishouchuan/releases/latest/download/Suishouchuan-darwin-arm64.zip"><img width="28%" src="docs/images/mac-arm.png" alt="下载 macOS 版，适用于 Apple 芯片"></a>
  &nbsp;
  <a href="https://github.com/taolin011/suishouchuan/releases/latest/download/Suishouchuan-darwin-x64.zip"><img width="28%" src="docs/images/mac-intel.png" alt="下载 macOS 版，适用于 Intel 芯片"></a>
  &nbsp;
  <a href="https://github.com/taolin011/suishouchuan/releases/latest/download/Suishouchuan-win-x64.zip"><img width="28%" src="docs/images/windows.png" alt="下载 Windows 版，适用于 x64"></a>
</p>

<p align="center">
  <a href="#快速上手">快速上手</a>　·　<a href="#常见问题">常见问题</a>　·　<a href="#从源码运行">从源码运行</a>　·　<a href="https://github.com/taolin011/suishouchuan/releases">全部版本</a>
</p>

![随手传电脑端。三台设备在同一房间共享原图、字幕和视频，右侧可复制文字、下载文件或复制链接。](docs/images/desktop.jpg)

## 快速上手

**只有开房间的电脑需要下载。** 免安装包已包含运行环境，加入房间的设备无需注册账号或安装应用。

1. **开房间**　解压上方下载的 ZIP，保留整个文件夹。Mac 双击 `Start.command`，Windows 双击 `Start.cmd` 并保持终端打开。浏览器会自动打开[房主页面](http://127.0.0.1:7788)。
2. **加入房间**　另一台电脑连接同一 Wi-Fi，在浏览器中输入黄色区域显示的**房间地址**和密码。手机也可以直接扫码，再输入密码。
3. **双向收发**　在任意设备粘贴文字并发送，或直接选择、拖入文件。上传完成后，其他设备的共享记录会自动更新。

![手机端操作演示。输入房间密码，选择文件发送，点开共享记录即可预览和下载。](docs/images/mobile.jpg)

## 拿来传什么

| 想做的事 | 在房间里这样操作 |
| --- | --- |
| 把链接或字幕复制到另一台电脑 | 粘贴后按 <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>Enter</kbd> 发送，到另一端点「复制文字」。 |
| 把手机里的素材交给电脑 | 手机上点「选择文件」，电脑端点开记录预览图片、音频或视频，再下载原文件。 |
| 一次传一批文件 | 把多个文件拖进网页。单个文件最大 **10 GiB**，可以查看进度、取消或重试。 |
| 找回之前传的内容 | 搜索文件名或文字，也可以按类型筛选。点链接图标复制单条记录的地址，对方加入房间后就能查看。 |

## 房间与隐私

随手传把共享副本保存在开房间的电脑上。文件在局域网内传输，不经过 GitHub 或云盘。传输时请让主机保持联网、唤醒。

> [!IMPORTANT]
> 只在可信的私人网络使用。房间密码控制谁能加入，HTTP 传输本身没有加密。请勿将端口映射到公网。
>
> 新加入的设备能看到全部历史记录。**换密码或关房间都会保留记录**，换一批人共享前请先在「房间设置」中清空记录。

## 常见问题

<details>
<summary><strong>另一台电脑为什么打不开房间？</strong></summary>

- `127.0.0.1` 指向当前设备，只供房主本机使用。其他设备要打开房主页面显示的完整地址，包括 `http://` 和端口号。截图中的地址与密码仅作演示。
- 检查设备是否在同一子网。访客 Wi-Fi、路由器的设备隔离、VPN 或防火墙可能阻止互访。只在可信的私人网络上允许应用接收入站连接。
- 主机切换网络或地址变化后，请重新复制房间地址和内容链接。网卡识别有误时，可按下方源码说明手动指定。

</details>

<details>
<summary><strong>该下载哪个版本？启动时出现系统提示怎么办？</strong></summary>

Mac 点击苹果菜单 →「关于本机」。M 系列选 Apple 芯片版，Intel 处理器选 Intel 版。Windows 的 Intel 或 AMD 64 位电脑选 x64 版。

启动脚本未经签名，操作系统可能提示确认。请核对下载来源，也可以从源码运行。

</details>

<details>
<summary><strong>如何关房间、换密码或删除记录？</strong></summary>

- 在房主页面打开「房间设置」。换密码会让其他设备退出，重新启动服务会生成新密码。
- Mac 版在后台运行，关掉网页或终端仍会保持在线。请点「关闭房间」停止服务。Windows 版也可关闭运行窗口。
- 房主能删除任意记录，访客只能删除当前会话里自己发送的内容。删除只影响主机上的共享副本，原件和已经下载的文件不受影响。

</details>

<details>
<summary><strong>文件放在哪里？为什么有的视频不能预览？</strong></summary>

建议在共享记录中点击「下载」保留原文件名。预览取决于浏览器支持的格式和编码，无法播放时可以下载后用本地播放器打开。

主机以随机 ID 保存文件，原文件名和文字记录存放在对应的 JSON 中。主机上的本地用户可通过房主页面管理房间。

| 系统 | 默认数据目录 |
| --- | --- |
| macOS | `~/Library/Application Support/Suishouchuan` |
| Windows | `%LOCALAPPDATA%\Suishouchuan` |
| Linux | `$XDG_DATA_HOME/Suishouchuan`，默认是 `~/.local/share/Suishouchuan` |

</details>

## 从源码运行

使用 **Node.js 20 或以上版本**，无需执行 `npm install`。

```sh
git clone https://github.com/taolin011/suishouchuan.git
cd suishouchuan
node server.mjs
```

打开 [http://127.0.0.1:7788](http://127.0.0.1:7788)，在终端按 <kbd>Ctrl</kbd> + <kbd>C</kbd> 停止。

<details>
<summary><strong>网卡、端口与数据目录</strong></summary>

服务只监听本机回环地址和选定网卡的私有 IPv4 地址。默认尝试识别常见 Wi-Fi 网卡，Mac 默认使用 `en0`。

| 环境变量 | 用途 |
| --- | --- |
| `ROOM_WIFI` | 指定网络接口名称，如 `en1` 或 `Wi-Fi`。 |
| `ROOM_PORT` | 指定端口，默认 `7788`。 |
| `ROOM_DATA` | 指定专用数据目录。多个实例请使用不同目录。 |

macOS 或 Linux 可执行 `ROOM_WIFI=en1 node server.mjs`。Windows PowerShell 可先执行 `$env:ROOM_WIFI="Wi-Fi"`，再执行 `node server.mjs`。

</details>

<details>
<summary><strong>测试与打包</strong></summary>

- `node --test test.mjs` 在临时目录运行集成测试。无可用 Wi-Fi 时跳过访客测试。
- 在 macOS 或 Linux 上执行 `./build.sh`，脚本会下载并校验 Node.js 官方运行时，在 `dist/` 生成三个 ZIP 包。执行 `./build.sh win-x64` 可单独构建 Windows 版。
- 发布版本标签会触发 [GitHub Actions](https://github.com/taolin011/suishouchuan/actions/workflows/release.yml) 测试和打包。

</details>

---

图标使用 [Lucide](vendor/lucide-LICENSE)，二维码使用 [qrcode-generator](vendor/qrcode-LICENSE)。便携版运行时的许可位于 `runtime/`。
