import { createHash, createHmac } from "node:crypto";

function sha256Hex(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string) {
  return createHmac("sha256", key).update(value).digest();
}

export async function tencentApi<T>(
  service: string,
  host: string,
  action: string,
  version: string,
  payload: Record<string, unknown>
): Promise<T> {
  const secretId = process.env.TENCENTCLOUD_SECRET_ID;
  const secretKey = process.env.TENCENTCLOUD_SECRET_KEY;
  if (!secretId || !secretKey) throw new Error("腾讯云 API 未配置");
  const region = process.env.TENCENTCLOUD_REGION || "ap-guangzhou";
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const body = JSON.stringify(payload);
  const contentType = "application/json; charset=utf-8";
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\n`;
  const signedHeaders = "content-type;host";
  const canonicalRequest = ["POST", "/", "", canonicalHeaders, signedHeaders, sha256Hex(body)].join("\n");
  const credentialScope = `${date}/${service}/tc3_request`;
  const stringToSign = [
    "TC3-HMAC-SHA256",
    String(timestamp),
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join("\n");
  const secretDate = hmac(`TC3${secretKey}`, date);
  const secretService = hmac(secretDate, service);
  const secretSigning = hmac(secretService, "tc3_request");
  const signature = createHmac("sha256", secretSigning).update(stringToSign).digest("hex");
  const authorization = `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const response = await fetch(`https://${host}`, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": contentType,
      Host: host,
      "X-TC-Action": action,
      "X-TC-Version": version,
      "X-TC-Timestamp": String(timestamp),
      "X-TC-Region": region
    },
    body,
    signal: AbortSignal.timeout(15000)
  });
  const data = (await response.json()) as { Response?: T & { Error?: { Message?: string } } };
  if (!response.ok || data.Response?.Error) {
    throw new Error(data.Response?.Error?.Message || `腾讯云请求失败：${response.status}`);
  }
  return data.Response as T;
}

export async function recognizeText(imageBase64: string): Promise<string> {
  const response = await tencentApi<{
    TextDetections?: Array<{ DetectedText?: string }>;
  }>("ocr", "ocr.tencentcloudapi.com", "GeneralAccurateOCR", "2018-11-19", {
    ImageBase64: imageBase64
  });
  return (response.TextDetections ?? [])
    .map((item) => item.DetectedText ?? "")
    .filter(Boolean)
    .join("\n");
}
