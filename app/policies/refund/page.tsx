import type { Metadata } from "next";
export const metadata: Metadata = { title: "退款说明", description: "一寸通处理失败和数字商品退款规则。" };
export default function RefundPage() {
  return <main className="policy-page"><p className="section-kicker">生效日期：2026-12-15</p><h1>退款说明</h1><p className="policy-lead">1元金额很小，但规则必须说清楚。</p><div className="policy-content"><h2>自动全额退款</h2><p>因系统原因无法生成符合已确认参数的文件，或支付成功但任务无法完成，将自动全额退款。</p><h2>可申请退款</h2><p>同一订单重复支付、支付成功但未解锁、明显服务故障，可凭订单号联系客服申请。</p><h2>不支持无理由退款</h2><p>数字文件一经成功下载，因用户事后改变规格、报名系统临时变更或未核对原文导致的尺寸不符，原则上不支持无理由退款。请在下载前核对结果页显示的像素、KB和底色。</p><h2>处理时间</h2><p>退款按原支付渠道退回，到账时间以微信支付或支付宝规则为准。</p></div></main>;
}
