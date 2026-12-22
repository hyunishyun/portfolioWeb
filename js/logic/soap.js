export const makePane = (cols, rows) => ({ cols, rows, cells: new Uint8Array(cols * rows) });

// x and y are 0..1 across the pane; radius is a share of the pane width.
export function wipe(pane, x, y, radius) {
  const cells = pane.cells.slice();
  const aspect = pane.rows / pane.cols;
  for (let r = 0; r < pane.rows; r++) {
    for (let c = 0; c < pane.cols; c++) {
      const dx = (c + 0.5) / pane.cols - x;
      const dy = ((r + 0.5) / pane.rows - y) * aspect;
      if (Math.hypot(dx, dy) <= radius) cells[r * pane.cols + c] = 1;
    }
  }
  return { ...pane, cells };
}

export const cleaned = (pane) => pane.cells.reduce((a, b) => a + b, 0) / pane.cells.length;
