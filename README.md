# 小冉 & 小芦 情侣记录网页

一个私密的情侣电子纪念册。项目使用 Vite + React + TypeScript + Supabase。整站需要登录，并且只有 `couple_members` 表里属于 `xiaoran-xiaolu` 的两个账号才能进入。日记、纪念日、心愿和设置仍保存在浏览器 `localStorage`；云端照片、一起做过的事、身体小日历保存在 Supabase 中。所有图片都保存在 Supabase Storage 的 private bucket 中，并通过 signed URL 显示。

## 本地运行

建议使用 Node.js 20.19+ 或 22.12+。

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
```

构建产物会生成在 `dist/`。

## 项目结构

```text
src/
  App.tsx
  components/
    AuthPanel.tsx
    PhotoUploadModal.tsx
    Hero.tsx
    AnniversariesSection.tsx
    PhotoWall.tsx
    ActivitiesSection.tsx
    PeriodSection.tsx
    DiarySection.tsx
    WishlistSection.tsx
    SettingsPanel.tsx
    MusicPlayer.tsx
  hooks/
    useAuth.ts
    useCoupleMember.ts
    useRealtimePhotos.ts
    useActivities.ts
    usePeriodRecords.ts
  lib/
    supabase.ts
  services/
    photoService.ts
    activityService.ts
    periodService.ts
supabase/
  setup.sql
  rls-fix.sql
```

## Supabase 配置步骤

### 1. 环境变量

在项目根目录创建或更新 `.env.local`：

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

前端只使用 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_PUBLISHABLE_KEY`。不要把 `service_role` key、secret key 或任何后端私钥放进前端。

### 2. 注册两个账号

在网页或 Supabase Dashboard 中先注册小冉和小芦两个账号。邮箱登录需要在 Supabase Dashboard -> Authentication 中启用 Email 登录；如果正在本地测试，可以临时关闭邮箱确认，或注册后完成邮箱确认。

### 3. 执行私密访问 SQL

打开 Supabase Dashboard -> SQL Editor，执行：

```text
supabase/setup.sql
```

这份 SQL 会创建或更新：

- `couple_members` 表
- `is_couple_member(target_couple_id text)` 函数
- `photos` 表
- `activities` 表
- `period_records` 表
- `photos` 表成员级 RLS 策略
- `activities` 和 `period_records` 的成员级 RLS 策略
- `love-photos` private Storage bucket
- Storage 成员级 RLS 策略
- `photos`、`activities`、`period_records` Realtime publication

### 4. 添加小冉和小芦为成员

进入 Supabase Dashboard：

```text
Authentication -> Users
```

复制小冉和小芦两个账号的 `User UID`，然后在 SQL Editor 执行：

```sql
insert into public.couple_members (couple_id, user_id, display_name, role)
values
  ('xiaoran-xiaolu', 'PASTE_XIAORAN_USER_ID_HERE', '小冉', 'owner'),
  ('xiaoran-xiaolu', 'PASTE_XIAOLU_USER_ID_HERE', '小芦', 'owner')
on conflict (couple_id, user_id) do update
set
  display_name = excluded.display_name,
  role = excluded.role;
```

把两个占位 user id 换成 Dashboard 里复制的真实 UUID。

### 5. 确认 Storage 是 Private

进入：

```text
Storage -> love-photos -> Settings
```

确认 bucket 是 `Private`。`supabase/setup.sql` 会尝试自动把 `love-photos` 设置为 private；仍建议你在 Dashboard 里确认一次。

## 私密访问逻辑

- 未登录用户只能看到登录页，不能看到首页、照片墙、日记、心愿或本地示例照片。
- 登录后，前端会查询 `couple_members`，确认当前 `user.id` 是否属于 `couple_id = 'xiaoran-xiaolu'`。
- 非成员账号会看到“这里是小冉和小芦的专属小世界，当前账号没有访问权限。”，只能退出登录。
- `photos` 表的 SELECT / INSERT / UPDATE / DELETE 都由 RLS 限制为情侣成员。
- `love-photos` Storage bucket 是 private，图片不再使用 public URL。
- 读取照片时，前端会用 `storage_path` 调用 `createSignedUrl(storage_path, 3600)`，每次刷新重新生成临时链接。

## 云端照片墙逻辑

- 上传路径统一为：

```text
xiaoran-xiaolu/{user_id}/{timestamp}-{random}.jpg
```

- 上传前会在前端把图片压缩到最大宽度 1600px，并以 JPEG 质量 0.82 上传。
- Storage 上传成功后，再向 `photos` 表写入标题、日期、描述、标签、上传者和 `storage_path`。
- 如果表记录插入失败，前端会尽量删除刚上传的 Storage 文件，避免孤儿文件。
- 删除照片时会删除 `photos` 表记录，并删除对应 Storage 文件。
- Realtime 会监听 INSERT / UPDATE / DELETE，让两个已登录成员实时看到照片变化。
- 照片支持编辑标题、日期、描述和标签，更新受 `photos` 表 RLS 控制。

## 我们一起做过的事

新增模块使用 Supabase `activities` 表保存，字段包括标题、分类、状态、进度、日期、描述、封面图路径和创建者。

- 表名：`public.activities`
- Storage 路径：

```text
activities/xiaoran-xiaolu/{user_id}/{timestamp}-{random}.jpg
```

- 封面图仍保存在 `love-photos` private bucket。
- 前端读取封面时会通过 `createSignedUrl` 生成临时链接。
- 成员可以新增、编辑、删除活动记录。
- Realtime 会同步新增、更新和删除。

测试方式：

1. 执行最新版 `supabase/setup.sql`。
2. 用小冉或小芦账号登录。
3. 在“我们一起做过的事”中新增一条记录，可选上传封面。
4. 修改进度或状态，确认卡片更新。
5. 另一个账号打开页面，应能实时看到活动变化。

## 小冉的身体小日历

新增模块使用 Supabase `period_records` 表保存。它只做日常记录和温馨提醒，不做医学诊断。

权限规则：

- `owner_user_id = auth.uid()` 的用户可以查看、创建、编辑、删除自己的记录。
- `visibility = 'private'` 的记录仅 owner 可见。
- `visibility = 'shared'` 的记录对 `couple_members` 成员可见。
- 非成员不能读取或修改。
- 其他用户不能修改小冉的记录。

前端入口：

- 在页面底部“管理设置”里填写“小冉账号邮箱”。
- 填写后，只有该邮箱登录时显示新增、编辑、删除入口。
- 如果暂时不填写，小冉和小芦成员账号都可以创建自己的记录；RLS 仍会保证只能修改自己的记录。

测试 private/shared：

1. 用小冉账号登录，新增一条 `private` 记录。
2. 用小芦账号登录，确认看不到该记录。
3. 小冉把记录改成 `shared`。
4. 小芦刷新或重新进入页面，应能看到该 shared 记录。
5. 小芦不能编辑或删除小冉的记录。

本模块当前使用本地规则给出温馨建议，没有接入大模型，也不会把经期数据发送给第三方 API。

## 测试“只有小冉和小芦能访问”

1. 执行 `supabase/setup.sql`。
2. 注册小冉和小芦两个账号。
3. 在 `Authentication -> Users` 复制两个 User UID。
4. 把两个 User UID 插入 `couple_members`。
5. 确认 `Storage -> love-photos` 是 Private。
6. 打开网页，不登录时应只能看到登录页。
7. 登录第三个账号，应只能看到无权限提示。
8. 登录小冉或小芦账号，应能进入完整纪念册。
9. 小冉上传照片，小芦页面应能实时看到新照片。
10. 第三个账号即使知道接口，也会被 Supabase RLS 拒绝读取和写入照片。
11. 新增活动记录和身体小日历后，第三个账号仍会被 RLS 拒绝访问。

## localStorage 数据

纪念日、日记、心愿、设置和本地示例照片数据仍保存在浏览器 `localStorage`。这些模块支持新增、编辑和删除，设置面板提供 JSON 导入/导出。私密门禁只是控制页面展示和云端数据权限，不会清空本地数据。

## 背景音乐

项目不会自动播放音乐。把音乐文件放进 `public/music/`，例如：

```text
public/music/us.mp3
```

然后在页面底部“管理设置”中把音乐链接填成：

```text
/music/us.mp3
```

## 部署到 Netlify 或 Vercel

构建命令：

```bash
npm run build
```

输出目录：

```text
dist
```

部署平台需要配置环境变量：

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

不要配置或泄露 Supabase `service_role` key。

本次新增功能不强制增加 Netlify 环境变量。若以后接入大模型温馨建议，API key 只能放在 Netlify Functions 的环境变量里，例如 `OPENAI_API_KEY`，不能写入前端代码，也不能以 `VITE_` 开头暴露给浏览器。

Netlify 已有 `netlify.toml`：

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

提交到 GitHub 后，Netlify 会按 GitHub main 分支自动重新部署。手动触发路径：

```text
Netlify -> Deploys -> Trigger deploy -> Deploy site
```
