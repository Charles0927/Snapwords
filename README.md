# 拾词 SnapWord · 零 API 高精度离线拍词学英语（CapWords 风格）

纯静态网页 + PWA 应用，**无需任何 API Key、无需后端服务器、照片绝不上传云端**，直接部署到 GitHub Pages 即可在中国大陆及全球打开使用。

## 核心亮点
- **高精度本地三模型融合识图**：内置 Meta `PE-Core-T16-384` + `MobileNetV2` + `COCO-SSD` + `U²-Net-P` 抠图引擎，5016 词条多模板特征融合，实测 70 张真实照片 Top-1 准确率 **80.0%**（日常实拍 25 图 **Top-1 92%、Top-3 100%**），单图识别仅约 **2.5 秒**。
- **CapWords 风格交互体验**：自动去背景生成白边透明贴纸、单图框选补充多物体、一键导出高清贴纸 PNG / 手帐海报、贴纸墙、14 天打卡热力图、3D 翻面闪卡 / 听音辨词 / 拼写 / 连连看复习、情景口语练习，完整支持深色模式与手机端触控。
- **隐私与离线友好**：首次打开自动缓存模型后断网也能用，支持添加到手机主屏幕作为独立 App 运行。

## 3 步部署到 GitHub Pages（无需命令行）
1. 打开 [github.com/new](https://github.com/new)，新建一个 **Public** 仓库（例如 `snapword`）。
2. 进入仓库点击 **uploading an existing file**（或 **Add file -> Upload files**），把本文件夹里除 `README.md` 外的全部文件拖进去上传，点 **Commit changes**。
   > 所有文件均小于 16 MB，符合 GitHub 网页直接拖拽上传限制（25 MB）。
3. 进入仓库 **Settings -> Pages**：
   - **Source** 选 **Deploy from a branch**
   - **Branch** 选 **`main`**、目录选 **`/ (root)`**，点 **Save**
   - 等 1~2 分钟刷新页面，顶部会出现 `https://你的用户名.github.io/snapword/` 即可直接分享给任何人使用！

## 本地预览
```bash
node local-server.cjs
```
浏览器打开 `http://127.0.0.1:40719/` 即可。
