# 云存档与大秘境排行榜接入

整个接入约 3 分钟完成。没有 Supabase 也不影响游戏：客户端会自动退回本机云存档和离线分享码。

## 1. 建立 Supabase 数据表

1. 登录 Supabase，创建一个免费项目。
2. 打开项目左侧 **SQL Editor**，新建查询。
3. 复制并运行项目内的 `supabase/schema.sql`。
4. 在 **Project Settings → API** 复制 **Project URL** 和 **anon public key**。

脚本已经开启 RLS，普通客户端不能直接读写表，只能调用 3 个受控 RPC：存档上传、存档拉取、排行榜查询。

## 2. 配置 GitHub Pages

在 GitHub 仓库打开 **Settings → Secrets and variables → Actions → New repository secret**，新增：

- `VITE_SUPABASE_URL`：Supabase Project URL
- `VITE_SUPABASE_ANON_KEY`：Supabase anon public key

重新运行 Actions 的部署任务即可。工作流会在生产构建时把两个变量注入 Vite。

## 3. 游戏内配置（可选）

如果不想写入 GitHub Secrets，打开游戏顶部的「☁ 云存档 / 排行」→「云端同步」→ 展开「自定义 Supabase 连接」，填入 URL 和 anon key，保存后即可绑定存档。

玩家只需要记住三项：玩家昵称、存档 ID、专属口令，不需要邮箱注册。口令只以 SHA-256 摘要传输和保存；忘记口令无法找回旧存档，请妥善保管。

## 4. 验证

绑定后点击「立即上传到云端」，再点击「从云端拉取」确认返回成功。不同设备可以在「极速分享码」生成或粘贴 `FHD1:...` 短码，完全离线导入。
