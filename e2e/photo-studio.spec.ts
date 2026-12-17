import { expect, test } from "@playwright/test";
import sharp from "sharp";

const tinyPng = {
  name: "portrait.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/7WQAAAAASUVORK5CYII=",
    "base64"
  )
};

test("mobile homepage immediately shows requirement input and screenshot upload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("listitem").filter({ hasText: "确认报名要求" })).toHaveAttribute("aria-current", "step");
  const requirement = page.getByLabel("把报名要求粘贴在这里");
  const screenshot = page.getByRole("button", { name: /上传报名要求截图/ });
  await expect(requirement).toBeVisible();
  await expect(screenshot).toBeVisible();
  await expect(requirement).toBeInViewport();
  await expect(screenshot).toBeInViewport();
  await expect(page.getByRole("button", { name: "识别截图并继续" })).toBeDisabled();
});

test("homepage catalog card selects the matching spec", async ({ page }) => {
  await page.goto("/");
  const catalogCard = page.getByRole("button", { name: /选择一寸/ }).first();
  await catalogCard.click();
  await expect(page.getByText("已选择常见规格", { exact: true })).toBeVisible();
  await expect(page.getByText("已选择常见规格，请以报名系统原文为准。")).toBeVisible();
  await expect(page.getByText("白底 · 295×413px · ≤100KB", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "我已知晓，继续" })).toBeVisible();
});

test("portrait dropzone supports keyboard file selection and opens cropper", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /选择一寸/ }).first().click();
  await page.getByRole("button", { name: "我已知晓，继续" }).click();
  const dropzone = page.getByRole("button", { name: /选择一张正脸照/ });
  await dropzone.focus();
  const chooserPromise = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  const chooser = await chooserPromise;
  await chooser.setFiles(tinyPng);
  await expect(page.locator(".cropper-stage")).toBeVisible();
  await expect(page.getByRole("slider", { name: "缩放照片" })).toBeVisible();
});

test("dropping a screenshot onto the requirement box opens screenshot recognition", async ({ page }) => {
  await page.goto("/");
  const dropzone = page.locator(".requirement-drop-target");
  await dropzone.evaluate((element, fileData) => {
    const file = new File([Uint8Array.from(atob(fileData), (char) => char.charCodeAt(0))], "requirements.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/7WQAAAAASUVORK5CYII=");
  await expect(page.getByRole("button", { name: /上传报名要求截图/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /上传报名要求截图/ }).getByAltText("上传报名要求截图预览")).toBeVisible();
  await expect(page.getByRole("button", { name: "识别截图并继续" })).toBeVisible();
});

test("when text and screenshot are both provided, the user chooses which one to recognize", async ({ page }) => {
  await page.route("**/api/ocr", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "OCR 暂时不可用" }) }));
  await page.goto("/");
  await page.getByLabel("把报名要求粘贴在这里").fill("文字要求");
  const screenshotDropzone = page.getByRole("button", { name: /上传报名要求截图/ });
  await screenshotDropzone.locator('input[type="file"]').setInputFiles(tinyPng);
  await page.getByRole("button", { name: "识别上传的截图" }).click();
  await expect(page.locator(".studio-error")).toContainText("OCR 暂时不可用");
  await expect(page.getByLabel("把报名要求粘贴在这里")).toHaveValue("文字要求");
});

test("screenshot OCR failure offers a working paste-text fallback", async ({ page }) => {
  await page.route("**/api/ocr", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "OCR 暂时不可用" }) }));
  await page.goto("/");
  const screenshotDropzone = page.getByRole("button", { name: /上传报名要求截图/ });
  await screenshotDropzone.locator('input[type="file"]').setInputFiles(tinyPng);
  await page.getByRole("button", { name: "识别截图并继续" }).click();
  await expect(page.locator(".studio-error")).toContainText("OCR 暂时不可用");
  await page.getByRole("button", { name: "改为粘贴文字" }).click();
  await page.getByLabel("把报名要求粘贴在这里").fill("白底一寸，295×413像素");
});

test("editing requirement text clears the previously parsed spec", async ({ page }) => {
  await page.goto("/");
  const requirement = page.getByLabel("把报名要求粘贴在这里");
  await requirement.fill("一寸白底，295×413像素，小于100KB");
  await page.getByRole("button", { name: "识别要求并继续" }).click();
  await expect(page.getByText("已读懂报名要求")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "报名要求不对？返回修改" }).click();
  await requirement.fill("改成蓝底二寸");
  await expect(page.getByText("已读懂报名要求")).toHaveCount(0);
});

test("photo can be generated and downloaded with background removal disabled", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /选择一寸/ }).first().click();
  await page.getByRole("button", { name: "我已知晓，继续" }).click();
  await page.getByRole("button", { name: /选择一张正脸照/ }).evaluate((element, fileData) => {
    const input = element.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([Uint8Array.from(atob(fileData), (char) => char.charCodeAt(0))], "portrait.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/7WQAAAAASUVORK5CYII=");
  await expect(page.locator(".cropper-stage")).toBeVisible();
  await page.getByText("智能换底色设置").click();
  await page.getByRole("checkbox", { name: /智能换底色/ }).uncheck();
  const generate = page.getByRole("button", { name: "生成报名照" });
  await expect(generate).toBeEnabled({ timeout: 10_000 });
  await generate.click();
  await expect(page.getByRole("heading", { name: "照片已生成，请核对" })).toBeVisible({ timeout: 20_000 });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "限时免费 · 下载照片" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^报名照_\d+x\d+\.jpg$/);
  const metadata = await sharp(await download.path()).metadata();
  expect(metadata.format).toBe("jpeg");
  expect(metadata.width).toBe(295);
  expect(metadata.height).toBe(413);
});
