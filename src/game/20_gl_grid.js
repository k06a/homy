// ---------- the ground of a far tile on the card (GridMesh: a part of a QMesh, 20_gl.js) ----------
// Contract: new GridMesh(buf) takes the vertices the mesher of a far tile made (GRID_N + 1 squared, 16 bytes each) and counts them in Mem.gpu;
// draw() draws them with the program in use, read() gives them back (a saved view keeps them), free() lets them go.
// The ground of a far tile as one sloped surface: a grid of 33×33 shared vertices (16 bytes each), two triangles a cell, one
// index list for all tiles. Every cell has a vertex of its own as the last of both its triangles (the provoking vertex),
// which carries the colour of the cell: the cells stay flat patches of one colour, lit by the slope of each triangle.
const GridIdx = (() => {
  const n = GRID_N, V = n + 1, a = new Uint16Array(n * n * 6);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const o = (k * n + i) * 6, va = k * V + i, vb = va + 1, vc = va + V, vd = vc + 1;
    a[o] = vb; a[o + 1] = va; a[o + 2] = vd; a[o + 3] = va; a[o + 4] = vc; a[o + 5] = vd;   // both end on d: the cell's own vertex
  }
  const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); return b;
})();
class GridMesh {
  constructor(buf) {
    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, GridIdx); gl.bindVertexArray(null); this.bytes = buf.byteLength; Mem.gpu += this.bytes;
    if (typeof Wgpu !== 'undefined') Wgpu.took(this, buf); this._wver = 1;
  }
  read(off, len) { return cardBytes(this.vbo, off, len); }
  draw() {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawGrid(this); return; }
    gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, GRID_N * GRID_N * 6, gl.UNSIGNED_SHORT, 0);
  }
  free() {
    if (this._wb) { Wgpu.gone(this._wb); this._wb = null; }
    if (!this.vao) return; gl.deleteVertexArray(this.vao); gl.deleteBuffer(this.vbo); this.vao = this.vbo = null; Mem.gpu -= this.bytes; this.bytes = 0;
  }
}
