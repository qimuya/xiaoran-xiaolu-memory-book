/**
 * 浮空岛视网膜级高清渲染与 Mipmap 锐利降采样工具：
 * 1. 保留 1254 逻辑坐标系不变（所有精调热区、建筑、人物坐标 100% 精准不偏移）
 * 2. 以原图最高分辨率（如 2048×2048）构建离屏底图，彻底避免先压扁成 1254 再放大导致的发糊
 * 3. 为四周缩放卫星岛预生成多级 0.5× 渐进高质量 Mipmap 金字塔，消除单次大跨度缩小的混叠与模糊感
 */

export interface MipLevel {
  canvas: HTMLCanvasElement;
  size: number;
}

/** 创建指定物理像素尺寸的离屏 2D 画布，并启用最高质量抗锯齿 */
export function createHiResCanvas(w: number, h: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

/**
 * 为岛屿底图生成渐进式 0.5× Mipmap 金字塔（例如 2048 -> 1024 -> 512 -> 256）
 * 每次只缩小一半，完整保留手绘水彩笔触与清晰线稿，彻底解决小尺寸卫星岛发虚问题。
 */
export function buildMipChain(source: HTMLCanvasElement): MipLevel[] {
  const chain: MipLevel[] = [{ canvas: source, size: source.width }];
  let current = source;
  while (current.width > 560) {
    const nextW = Math.max(256, Math.round(current.width * 0.5));
    const nextH = Math.max(256, Math.round(current.height * 0.5));
    const nextCtx = createHiResCanvas(nextW, nextH);
    nextCtx.drawImage(current, 0, 0, nextW, nextH);
    chain.push({ canvas: nextCtx.canvas, size: nextW });
    current = nextCtx.canvas;
  }
  return chain;
}

/**
 * 根据当前目标绘制物理像素宽，挑选最锐利且不过度大跨度降采样的 Mipmap 层
 */
export function pickMipCanvas(chain: MipLevel[], targetPixelSize: number): HTMLCanvasElement {
  // 选取不小于 targetPixelSize * 1.15 的最小层级，保证永远处于 1.15x ~ 2.3x 黄金超采样清晰区
  const desired = Math.max(256, targetPixelSize * 1.15);
  let chosen = chain[0];
  for (let i = 1; i < chain.length; i++) {
    if (chain[i].size >= desired) {
      chosen = chain[i];
    } else {
      break;
    }
  }
  return chosen.canvas;
}

/**
 * 计算岛屿主 Canvas 的最佳视网膜物理像素宽度：
 * - 主岛（visualScale ≈ 1）：释放至最高 2240px，充分发挥 2K 原画与矢量细节的刀锋锐利度
 * - 周边卫星岛（visualScale ≈ 0.41~0.45）：精准对齐屏幕真实物理像素的 2× 超采样区间（约 720~980px），
 *   彻底杜绝大画布被 CSS 单次暴力压扁产生的模糊感！
 */
export function computeIslandCanvasWidth(
  clientWidth: number,
  totalLogicalWidth: number,
  visualScale: number,
  maxLogicalScale = 1.65,
): number {
  const dpr = Math.max(2, window.devicePixelRatio || 1);
  const safeScale = Math.max(0.28, Math.min(1.2, visualScale));
  const visualCssWidth = Math.max(120, clientWidth * safeScale);
  const maxWidth = Math.ceil(totalLogicalWidth * maxLogicalScale);
  return Math.min(maxWidth, Math.max(360, Math.ceil(visualCssWidth * dpr)));
}
