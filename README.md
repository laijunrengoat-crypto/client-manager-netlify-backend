# 短视频代运营客户管理 - Netlify 后台版

这个版本不需要 Supabase。网页会通过 Netlify Functions 保存数据，数据存在 Netlify Blobs。

## 部署方式

这个版本不能只靠 Netlify Drop 拖拽静态文件部署，因为它包含后台函数。

推荐步骤：

1. 用 VS Code 打开本文件夹。
2. 把这个文件夹上传到 GitHub。
3. 在 Netlify 里选择 Add new site -> Import an existing project。
4. 选择这个 GitHub 仓库。
5. Build command 留空。
6. Publish directory 填 `.`。
7. 部署完成后，打开 Netlify 给的网址。

## 使用方式

打开线上网址后，顶部状态显示“云端模式”就可以直接新增客户。多台设备打开同一个 Netlify 网址，会看到同一份客户数据。

如果是在本地直接双击 `index.html`，顶部会显示“本地模式”，数据只保存在当前浏览器。
