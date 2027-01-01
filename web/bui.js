export const BUI_MAGIC = 0x42554931; // "BUI1"
export function decodeBuiSnapshot(u32, f32) {
  if (!u32 || u32.length < 4 || (u32[0] >>> 0) !== BUI_MAGIC || (u32[1] >>> 0) !== 1) return null;
  const themeId = u32[2] >>> 0;
  const count = u32[3] >>> 0;
  if (u32.length < 4 + count * 10) return null;
  const cmds = [];
  for (let i = 0; i < count; i++) {
    const o = 4 + i * 10;
    cmds.push({
      op: u32[o] >>> 0,
      x: f32[o + 1], y: f32[o + 2], w: f32[o + 3], h: f32[o + 4],
      color: u32[o + 5] >>> 0,
      accent: u32[o + 6] >>> 0,
      val: f32[o + 7],
      auxA: u32[o + 8] >>> 0,
      auxB: u32[o + 9] >>> 0,
    });
  }
  return { themeId, cmds };
}
