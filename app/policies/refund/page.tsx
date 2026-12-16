import type { Metadata } from "next";
export const metadata: Metadata = { title: "退款说明", description: "一寸通处理失败和数字商品退款规则。" };
export default function RefundPage() {
  return <main className="policy-page"><p className="section-kicker">生效日期：2026-12-16</p><h1>退款说明</h1><p className="policy-lead">当前为限时免费体验，不收取服务费用。</p><div className="policy-content"><h2>免费体验期间</h2><p>当前功能无需支付即可使用和下载，因此没有订单退款事项。若遇到生成或下载故障，请通过页面客服渠道反馈。</p><h2>后续收费说明</h2><p>如后续开始收费，我们会在收费前更新本说明及服务页面，并明确展示价格和退款规则。</p><h2>使用提醒</h2><p>请在下载前核对结果页显示的像素、文件大小和底色。报名系统可能还有其他要求，本工具不承诺报名审核必定通过。</p></div></main>;
}
