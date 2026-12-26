// A page of a test that plays the game and looks at no picture: undrawn(page), asked before the page opens (it holds over reloads).
// The whole frame runs as in the game (the world, the net, the hands, what is loaded and meshed, the camera, every state of the graphics
// card), only the draw calls do nothing. A cloud machine draws by its processor, seconds a frame: two pages at once ticked once in seconds
// and waits for the other device ran out (lockfix: 641 s with them, 107 s without). DRAW=1 draws again, to look at what a test does.
export const undrawn = page => process.env.DRAW ? 0 : page.evaluateOnNewDocument(() => {
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) if (C.prototype[k]) C.prototype[k] = () => {};
  window.UNDRAWN = 1;
});
