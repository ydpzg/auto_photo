export function decontaminateMatteEdges(layer: ImageData, source: ImageData) {
  const { width, height, data } = layer;
  const sourcePixels = source.data;
  const edgeColors: number[][] = [[], [], []];
  const radius = 3;

  for (let y = radius; y < height - radius; y += 1) {
    for (let x = radius; x < width - radius; x += 1) {
      const index = (y * width + x) * 4;
      const alpha = data[index + 3] / 255;
      if (alpha < 0.16 || alpha > 0.94) continue;

      edgeColors[0].length = 0;
      edgeColors[1].length = 0;
      edgeColors[2].length = 0;
      for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
        for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
          if (offsetX === 0 && offsetY === 0) continue;
          const nearby = ((y + offsetY) * width + x + offsetX) * 4;
          if (data[nearby + 3] > 12) continue;
          edgeColors[0].push(sourcePixels[nearby]);
          edgeColors[1].push(sourcePixels[nearby + 1]);
          edgeColors[2].push(sourcePixels[nearby + 2]);
        }
      }
      if (edgeColors[0].length < 3) continue;

      const background: number[] = [];
      for (const channel of edgeColors) {
        channel.sort((a, b) => a - b);
        background.push(channel[Math.floor(channel.length / 2)]);
      }

      const blend = Math.min(0.95, (1 - alpha) * 1.25);
      for (let channel = 0; channel < 3; channel += 1) {
        const original = sourcePixels[index + channel];
        const foreground = Math.max(0, Math.min(255, (original - (1 - alpha) * background[channel]) / alpha));
        data[index + channel] = Math.round(original + (foreground - original) * blend);
      }
    }
  }
}
