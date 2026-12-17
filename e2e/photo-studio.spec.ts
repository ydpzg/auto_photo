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

test("mobile homepage gives first-time users one clear start action and preparation hint", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const startButton = page.locator(".hero-actions .button");
  await expect(startButton).toHaveText(/开始制作/);
  await expect(page.getByText("把报名页面的要求和一张正脸照准备好，按提示操作，就能做好可下载的报名照。")).toBeVisible();
  await expect(page.getByRole("link", { name: "没有报名要求？直接选常见规格" })).toBeVisible();
});

test("homepage catalog card selects the matching spec", async ({ page }) => {
  await page.goto("/");
  const catalogCard = page.getByRole("button", { name: /选择一寸/ }).first();
  await catalogCard.click();
  await expect(page.locator("#manual-spec")).toHaveValue("one-inch");
  await expect(page.getByText("已选择常见规格，请以报名系统原文为准。")).toBeVisible();
  await expect(page.getByText("白底 · 295×413px · ≤100KB", { exact: true })).toBeVisible();
});

test("portrait dropzone supports keyboard file selection and opens cropper", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "我已知晓并同意，继续上传" }).click();
  const dropzone = page.getByRole("button", { name: /上传一张正脸照/ });
  await dropzone.focus();
  const chooserPromise = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  const chooser = await chooserPromise;
  await chooser.setFiles(tinyPng);
  await expect(page.locator(".cropper-stage")).toBeVisible();
  await expect(page.getByRole("slider", { name: "缩放照片" })).toBeVisible();
});

test("dragging an image onto the screenshot dropzone previews it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /截图/ }).click();
  const dropzone = page.getByRole("button", { name: /上传报名页面截图/ });
  await dropzone.evaluate((element, fileData) => {
    const file = new File([Uint8Array.from(atob(fileData), (char) => char.charCodeAt(0))], "requirements.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/7WQAAAAASUVORK5CYII=");
  await expect(dropzone.getByAltText("上传报名页面截图预览")).toBeVisible();
  await expect(page.getByRole("button", { name: "识别截图里的要求" })).toBeVisible();
});

test("editing requirement text clears the previously parsed spec", async ({ page }) => {
  await page.goto("/");
  const requirement = page.getByLabel("报名系统怎么说，原样贴进来");
  await requirement.fill("一寸白底，295×413像素，小于100KB");
  await page.getByRole("button", { name: "识别要求" }).click();
  await expect(page.getByText("已识别规格")).toBeVisible();
  await requirement.fill("改成蓝底二寸");
  await expect(page.getByText("已识别规格")).toHaveCount(0);
});

test("photo can be generated and downloaded with background removal disabled", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /选择一寸/ }).first().click();
  await page.getByRole("button", { name: "我已知晓并同意，继续上传" }).click();
  await page.getByRole("button", { name: /上传一张正脸照/ }).evaluate((element, fileData) => {
    const input = element.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([Uint8Array.from(atob(fileData), (char) => char.charCodeAt(0))], "portrait.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/7WQAAAAASUVORK5CYII=");
  await expect(page.locator(".cropper-stage")).toBeVisible();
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
