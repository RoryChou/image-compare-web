# 双图实时对比网页

一个纯静态网页，可直接部署到 Vercel 免费版。

## 功能

- 自定义上传左右两张图片
- 左右画布同步缩放、联动拖拽
- 支持鼠标滚轮缩放、拖拽平移
- 支持移动端单指拖动、双指缩放
- 可交换左右图、重置到适配窗口

## 本地预览

直接在本目录启动一个静态服务即可，例如：

```bash
python3 -m http.server 4173
```

然后访问 `http://127.0.0.1:4173/`。

## 部署到 Vercel

1. 把仓库推到 GitHub / GitLab / Bitbucket。
2. 登录 Vercel 并导入仓库。
3. 在 `Root Directory` 里选择 `image-compare-web`。
4. Framework Preset 选 `Other`。
5. 直接点击 Deploy。

部署完成后，Vercel 会给你一个可公网访问的免费域名。
