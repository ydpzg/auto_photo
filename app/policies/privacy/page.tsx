import type { Metadata } from "next";
export const metadata: Metadata = { title: "隐私政策", description: "一寸通如何处理照片、报名要求和订单数据。" };
export default function PrivacyPage() {
  return <main className="policy-page"><p className="section-kicker">生效日期：2026-12-15</p><h1>隐私政策</h1><p className="policy-lead">我们把报名照视为敏感个人信息，只做完成图片处理所必需的事情。</p><div className="policy-content"><h2>1. 照片处理</h2><p>默认情况下，人脸照片在你的浏览器中完成裁切、抠图、换底和压缩，不上传至一寸通服务器。如浏览器不支持相关能力，功能会明确提示或退回保留原背景。</p><h2>2. 报名要求</h2><p>你粘贴或语音输入的要求文字会发送至服务器完成规格提取。截图识别会将截图发送至腾讯云 OCR。请勿上传包含无关个人信息或人脸的截图。</p><h2>3. 保存期限</h2><p>任务、规格和订单元数据默认保存不超过24小时；支付订单可能依据法律法规保留必要时长。服务器不保存人脸原图和处理结果。</p><h2>4. 第三方服务</h2><p>可能使用的受托方包括：Supabase（订单与任务数据库）、腾讯云（OCR）、境内备案大模型服务（文字规格提取）、微信支付（正式支付）。上线时应在页面列明实际服务商。</p><h2>5. 你的权利</h2><p>你可以要求查询、删除相关订单数据，或通过客服邮箱提出隐私问题。未成年人应在监护人同意后使用。</p></div></main>;
}
