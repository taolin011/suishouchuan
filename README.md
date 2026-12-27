# 随手传

在一台电脑上开房间，同一 Wi-Fi 下的电脑、手机和平板就能用浏览器互传文字、图片、视频和其他文件。只有房主需要下载软件。传输和预览都在局域网内完成，无需 GitHub 账号或公网服务器。

## 下载开房

从 [Releases](https://github.com/taolin011/suishouchuan/releases/latest) 下载对应版本。**先完整解压**，保留 runtime、public 和 vendor 目录。

| 房主电脑 | 下载 | 启动 |
| --- | --- | --- |
| Apple 芯片 Mac（M 系列） | [Mac ARM64](https://github.com/taolin011/suishouchuan/releases/latest/download/Suishouchuan-darwin-arm64.zip) | 双击 Start.command |
| Intel Mac | [Mac x64](https://github.com/taolin011/suishouchuan/releases/latest/download/Suishouchuan-darwin-x64.zip) | 双击 Start.command |
| Windows 64 位（Intel / AMD） | [Windows x64](https://github.com/taolin011/suishouchuan/releases/latest/download/Suishouchuan-win-x64.zip) | 双击 Start.cmd，保持终端打开 |

压缩包已带 Node.js。启动脚本没有签名，操作系统可能提示确认。也可以按下方说明从源码运行。

1. 房主在本机打开 [房主页面](http://127.0.0.1:7788)，查看黄色区域里的房间地址与密码。
2. 其他设备连接同一 Wi-Fi，在浏览器中输入**房间地址**或扫码，输入密码加入。其他设备无需下载安装。127.0.0.1 始终指向当前设备，只供房主本机使用。
3. 文字可以粘贴后编辑，按发送或 ⌘ / Ctrl + Enter。图片、视频和文件粘贴、拖放或选择后立即上传，每个文件上限 10 GiB。支持批量发送、查看进度、取消和重试。
4. 点击记录可预览。支持复制文字、下载原文件、复制单条内容链接、按类型筛选和搜索。链接需要进房权限，房间地址改变后请重新复制。预览能力取决于浏览器对文件格式和编码的支持。
5. 结束时，在房主页面选择「房间设置 → 关闭房间」。Mac 版双击启动后在后台运行，关闭网页或终端不会关闭房间，不会设置开机自启。Windows 版也可关闭运行窗口结束服务。

## 隐私与存储

- 请只在可信的私人网络使用。传输使用 HTTP，没有 TLS 加密。密码用于限制访问。不要将端口转发到公网，不要在公共 Wi-Fi 上传输敏感内容。
- 这是由房主电脑托管的局域网共享空间。主机必须在线、保持唤醒。房间只监听本机和选定网卡的私有 IPv4 地址，访客需来自同一子网。主机本地用户可直接查看并管理房间。
- 加入的设备可查看、下载全部历史记录，也可以发送和删除当前会话创建的记录。房主能删除任意记录、清空历史或换密码让访客重新登录。每次启动都会生成随机新密码。
- **关闭房间或换密码不会清空历史。** 更换共享对象前如有需要先清空记录。删除操作只移除房间里的副本，不影响原件或已下载的内容。
- 数据默认保存在 Mac 的 `~/Library/Application Support/Suishouchuan`、Windows 的 `%LOCALAPPDATA%\Suishouchuan`，或 Linux 的 `~/.local/share/Suishouchuan`。文件以随机 ID 存储，名称和文字保存在对应的 JSON 中。请使用页面下载以保留文件名。
- 文件不经过 GitHub。GitHub 仅用于分发程序。

## 从源码运行

安装 Node.js 20 或更高版本。无需 npm install。

```sh
git clone https://github.com/taolin011/suishouchuan.git
cd suishouchuan
node server.mjs
```

打开 http://127.0.0.1:7788 。终端运行时可用 Ctrl + C 停止。运行 `node --test test.mjs` 可在临时数据目录中执行集成测试。无 Wi-Fi 时自动跳过访客测试。

### 连不上时

- 检查两台设备是否在同一内网，确认地址包含 http:// 和端口号。访客网络、路由器客户端隔离、防火墙或 VPN 可能阻止设备互访。
- 如果需要允许入站连接，仅在自己信任的私人网络上允许。主机切换网络或重新分配地址后，请查看房主页面的新地址。
- 默认检测常见 Wi-Fi 网卡名，Mac 默认 en0。如果识别不正确，可指定网卡。示例为 `ROOM_WIFI=en1 node server.mjs`，Windows PowerShell 可先执行 `$env:ROOM_WIFI="Wi-Fi"` 再执行 `node server.mjs`。仅支持私有 IPv4 网段。
- 源码运行可通过 ROOM_PORT 设置未占用的端口，通过 ROOM_DATA 指定专用数据目录。不要让多个实例共用同一个数据目录。

### 打包

macOS 或 Linux 下执行 `./build.sh` 即可从 Node.js 官方下载并校验运行时，生成三个 ZIP 包到 dist 目录。可单独指定 `./build.sh win-x64` 等平台。发布版本标签会触发相同的构建和测试。

图标来自 Lucide，二维码使用 qrcode-generator 2.0.4。对应许可位于 vendor 目录，便携版运行时的许可位于 runtime 目录。
