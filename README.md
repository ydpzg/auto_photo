# 一寸通 · 报名照处理网页 MVP

按报名系统要求，快速完成报名照的裁切、换底色、压缩和下载。当前版本是可本地运行的 MVP，不是可以直接公开收款的正式商业版本。

## 线上页面

- [首页：在线制作报名照](https://auto-photo.vercel.app/)
- [使用数据与反馈后台](https://auto-photo.vercel.app/admin/insights)
- [一寸照片制作指南](https://auto-photo.vercel.app/guides/one-inch-photo)
- [295×413 像素照片指南](https://auto-photo.vercel.app/guides/295x413-photo)
- [照片压缩到 100KB 指南](https://auto-photo.vercel.app/guides/photo-under-100kb)
- [白底证件照指南](https://auto-photo.vercel.app/guides/white-background-id-photo)
- [隐私政策](https://auto-photo.vercel.app/policies/privacy)
- [用户协议](https://auto-photo.vercel.app/policies/terms)
- [退款说明](https://auto-photo.vercel.app/policies/refund)

## 当前状态

已完成：

- Next.js 15 + React 19 + TypeScript 网页
- 粘贴要求、语音输入、截图 OCR 入口、手动选择规格
- 本地人像分割和换底色，照片默认不上传服务器
- 按像素尺寸导出 JPG，并自动压缩到目标 KB
- 结果预览、测试支付解锁、下载
- Supabase 数据表 Schema；未配置时使用进程内存存储
- SEO：Metadata、canonical、OpenGraph、JSON-LD、sitemap、robots、规格教程页
- 隐私政策、用户协议、退款说明
- 首次上传人像前的敏感个人信息授权确认

尚未完成，不能直接作为正式收款环境：

- 真实微信支付下单、回调验签和退款接口；目前只有测试解锁
- 正式客服邮箱、正式域名和 ICP 备案
- IP 限流、任务签名/归属校验、定时清理任务
- 正式环境的水印方案、监控和异常告警
- 服务端图片水印；当前预览水印是浏览器端覆盖层，1 元 MVP 可接受，正式版建议服务端生成预览图

## 本地运行

```bash
cd /Users/duke/projects/auto_photo
pnpm install
cp .env.example .env.local
pnpm dev
```

打开 <http://localhost:3000>。

首次安装会执行 `postinstall`，把 MediaPipe WASM 文件同步到 `public/mediapipe/`。人像分割模型在：

```text
public/models/selfie_segmenter.tflite
```

## 环境变量

最小本地演示只需：

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
PAYMENT_MODE=demo
```

生产环境变量说明：

```env
# 正式站点地址，SEO canonical、OpenGraph、sitemap 使用
NEXT_PUBLIC_SITE_URL=https://你的域名

# Supabase；不填时本地使用进程内存，重启后数据丢失
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# 文本规格提取，可选；不配置时使用规则解析
LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=
LLM_VISION_MODEL=

# 截图 OCR，可选；不配置时提示用户粘贴文字
TENCENTCLOUD_SECRET_ID=
TENCENTCLOUD_SECRET_KEY=
TENCENTCLOUD_REGION=ap-guangzhou

# demo=测试解锁；wechat=真实微信支付
PAYMENT_MODE=demo
WECHAT_PAY_APP_ID=
WECHAT_PAY_MCH_ID=
WECHAT_PAY_NOTIFY_URL=
WECHAT_PAY_PRIVATE_KEY=
WECHAT_PAY_SERIAL_NO=
```

安全提醒：

- `SUPABASE_SERVICE_ROLE_KEY`、腾讯云密钥、微信支付私钥只能放在服务端环境变量，不能写进 `NEXT_PUBLIC_*`。
- `.env.local` 不应提交到 Git。
- 上线前把 `NEXT_PUBLIC_SITE_URL` 和页面里的 `support@example.com` 替换为真实值。

## Supabase 初始化

1. 新建 Supabase 项目。
2. 在 SQL Editor 执行 `supabase/schema.sql`。
3. 把 Project URL、anon key 和 service role key 写入环境变量。
4. 确认 `tasks`、`orders`、`feedback` 三张表均开启 RLS。
5. 服务端通过 service role 访问；不要为匿名用户开放这些表的读写策略。

当前 `tasks.expires_at` 字段已经保留 24 小时过期时间，但还没有自动清理任务。正式版建议配置定时任务删除过期记录。

### 使用统计与反馈后台

现有 Supabase 项目如尚未启用统计，请先在 SQL Editor 执行 `supabase/migrations/20261216_analytics_feedback.sql`。IP 与地区会写入现有事件表的 JSON 属性，无需额外改表。只有用户分别同意 IP/地区统计及可能的境外处理后，才记录 Vercel 提供的访问 IP、粗略地区、匿名访客 ID 和使用事件；拒绝后仍可使用照片功能。统计设置可随时撤回，30 天后自动清理。报表位于 `/admin/insights`。

在 Vercel 环境变量设置 `ADMIN_DASHBOARD_PASSWORD` 为高强度随机密码，以及 `CRON_SECRET` 用于定时清理旧统计数据，然后重新部署。登录地址为 `/admin/insights`，面板提供近 30 天匿名访客数、流程漏斗、访客地区、最近访问 IP、每个匿名访客任务量及反馈列表。匿名访客 ID 代表浏览器，不代表真实身份；IP 地区只是粗略估算。

## Vercel 最快内测部署

适合先验证产品，不适合中国大陆正式收费上线。

1. 将 `auto_photo` 推到 GitHub 私有仓库。
2. 在 Vercel 导入仓库，Framework Preset 选择 Next.js。
3. 配置 `.env.example` 中需要的变量。
4. 先保持 `PAYMENT_MODE=demo`，部署后验证生成和下载。
5. 绑定一个测试域名，检查手机端、桌面端、`/sitemap.xml`、`/robots.txt` 和分享预览。

费用最低的组合通常是：

- Vercel Hobby/免费额度：先用
- Supabase Free：先验证数据流
- 域名：约几十元/年，具体以注册商为准
- OCR/LLM：按量计费，低流量阶段成本通常很低

免费层有休眠、额度和网络访问限制，不能据此承诺商业 SLA。

## 国内正式部署建议

面向中国大陆用户正式收费时，优先考虑国内云和境内数据库：

- 腾讯云 / 阿里云的云服务器或 Serverless
- 国内 PostgreSQL 或 Supabase 的合规替代方案
- 国内对象存储/CDN（仅在确实需要保存文件时使用）
- 国内可用的 OCR 和大模型服务
- 域名完成 ICP 备案
- 由具备相应资质的经营主体签约微信支付商户号
- 配置 HTTPS、隐私政策、用户协议、退款规则和客服渠道
- 做好个人信息保护影响评估、数据最小化和删除机制

因为本版本默认在浏览器本地处理人脸，服务器不保存原图，这是降低成本和控制风险的核心设计。不要把“换底色”改成默认上传服务器，除非有明确的业务必要性和合规措施。

## 微信支付接入顺序

当前代码只会创建订单；`PAYMENT_MODE=wechat` 时还需要补齐支付下单和回调：

1. 申请微信支付商户号并完成主体认证。
2. 配置 AppID、商户号、API v3 私钥、证书序列号和回调地址。
3. 在服务端实现统一下单，返回小程序/网页可调用的支付参数。
4. 实现支付回调验签、幂等更新订单、异常重试。
5. 下载接口必须校验订单已支付，并且只能下载该订单对应任务。
6. 实现退款、重复支付处理和支付失败补偿。
7. 在正式环境禁用 `/api/orders/[id]/mock-pay`。

不要把“前端点击成功”当作支付成功；必须以微信支付服务端回调或主动查单结果为准。

## 两天上线排期

### 第 1 天：可验证产品

- 上午：替换站点信息、客服邮箱、Supabase，跑通线上数据库
- 下午：手机端验收、抠图失败回退、KB 压缩边界、下载命名
- 晚上：补正式域名、隐私政策中的实际第三方清单和客服入口

### 第 2 天：可收款闭环

- 上午：接入微信支付统一下单、回调和订单状态机
- 下午：接入任务归属校验、限流、过期清理、异常告警
- 晚上：用真实小额订单做端到端验收，再切换正式支付

如果第 2 天支付资质或备案还没下来，应该先保持内测/测试支付，不要用个人收款码硬接。

## 常用命令

```bash
pnpm dev
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

## 目录

```text
app/                    页面、SEO、API Routes
components/PhotoStudio  前端主流程
components/PhotoCropper 图片裁切
lib/parser.ts           报名要求规则解析
lib/store.ts            Supabase / 内存存储
lib/tencent.ts          腾讯云 OCR
supabase/schema.sql     数据库初始化
public/models/          本地人像分割模型
public/mediapipe/       MediaPipe WASM
```

## 产品边界

本工具只保证“按用户确认的参数生成图片”，不保证报名系统审核通过。报名系统可能还有时间、服装、五官遮挡、清晰度和人工审核等要求，结果页应始终提示用户核对官方原文。
