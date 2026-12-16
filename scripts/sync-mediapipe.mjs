import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const source = join(process.cwd(), "node_modules/@mediapipe/tasks-vision/wasm");
const target = join(process.cwd(), "public/mediapipe");
await mkdir(target, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  await copyFile(join(source, file), join(target, file));
}
console.log("MediaPipe runtime synced to public/mediapipe");
