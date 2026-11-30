# 抓紧CET-6

一个在本机运行的英语六级真题训练工具。阅读可以按篇计时，听力可以对照原文逐句练，复盘时遇到的词可以直接收进生词本。

**阅读和生词训练下载仓库即可使用。** 听力录音和题解 PDF 单独提供，约 1.27 GiB。[下载听力补充包（Google 网盘）](https://drive.google.com/drive/folders/1lBMQ9E80uzju9htQV3w4hH-xk1SN20JT?usp=drive_link)

## 快速开始

1. 安装 Python 3，准备一个现代浏览器（如 Edge 或 Chrome）。
2. 在 GitHub 页面选择 **Code → Download ZIP** 并解压，也可以克隆本仓库。
3. Windows 双击项目文件夹里的 **启动.cmd**。macOS 或 Linux 在含有 `server.py` 的目录打开终端，运行 `python3 server.py`。程序只使用 Python 标准库。
4. 浏览器会打开 [本机训练首页](http://127.0.0.1:8767/)。练习期间保持服务窗口开启。

## 可以练什么

| 模块 | 用法 |
| --- | --- |
| 阅读 | 选单篇、双篇、整套或专项训练。套卷和篇目显示已做进度；计时结束仍可作答。交卷后查看用时、原文依据和选项解析。 |
| 听力精听 | 选择套卷和片段，对照播放进度看原文。点击已定位的句子即可跳播，支持变速、单句循环和收藏难句。 |
| 听力实测 | 按原速做一段或整套，交卷后查看成绩、解析和错题。 |
| 生词本 | 复盘时选中单词或短语，保存中文释义、原句和出处。自测时先看英文，再揭示中文；支持美式英语朗读，语音取决于设备。 |

## 安装听力补充包

1. 从 [Google 网盘](https://drive.google.com/drive/folders/1lBMQ9E80uzju9htQV3w4hH-xk1SN20JT?usp=drive_link) 下载素材。如果下载的是压缩包，先解压。
2. 把素材文件夹命名为 **ZhuaJin-CET-6-audio**，放在**程序文件夹旁边**。如果从 GitHub 下载 ZIP，程序文件夹保留默认的 `ZhuaJin-CET-6-main` 名称也可以。
3. 打开或刷新「听力」页。也可以只安装需要的年份，保留对应文件名和目录结构即可。

```text
工作目录/
├── ZhuaJin-CET-6/
│   ├── 启动.cmd
│   ├── server.py
│   └── media-manifest.json
└── ZhuaJin-CET-6-audio/
    ├── audio/             # 59 个音频（50 个 MP3、9 个 M4A）
    └── listening-papers/  # 16 份题解 PDF
```

如果仍提示「缺少本卷录音」，先检查解压后是否多套了一层同名文件夹。完整文件名、大小和 SHA-256 可在[素材清单](media-manifest.json)中核对。

## 学习记录与备份

草稿、成绩、错题和收藏保存在当前浏览器。请使用同一个浏览器和本机地址继续练习。换电脑或清理浏览器数据前，分别在「记录」和「听力记录」导出备份。阅读记录和生词本会一起备份，也可以单独导出 AI 复盘报告供自己分析。

## 参与开发

| 功能 | 主要文件 |
| --- | --- |
| 阅读训练、复盘、生词 | `app.js`、`interactions.js`、`vocabulary.js` |
| 阅读题库与资料索引 | `bank.js`、`archive.js` |
| 听力训练与数据 | `listening*.js`，其中 `listening-collection.js` 保存套卷、题目和时间标记 |
| 本地服务与音频分段读取 | `server.py` |

欢迎提交 Issue 或 Pull Request。反馈题目或听力定位问题时，请附上年份、月份、套卷、题号或音频时间点，方便复现。仓库保留真题来源信息；英汉词典的 ECDICT 来源及许可说明保存在 `glosses.js` 中。

更多操作细节见[使用说明](使用说明.md)。
