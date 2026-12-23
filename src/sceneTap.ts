// Observe the gesture before canvas drag handlers can stop propagation.
// The wrapper is stable even when the drag listeners rebind after an edit.
export function listenForSceneTap(canvas: HTMLCanvasElement, select: (event: PointerEvent) => void) {
  const wrapper = canvas.parentElement!;
  let start: PointerEvent | undefined;
  function down(event: PointerEvent) {
    start = event.target === canvas && event.isPrimary && event.button === 0 ? event : undefined;
  }
  function cancel() { start = undefined; }
  function move(event: PointerEvent) {
    if (start && event.pointerId === start.pointerId &&
      Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) >= 3) cancel();
  }
  function up(event: PointerEvent) {
    move(event);
    const tap = start && event.target === canvas && event.pointerId === start.pointerId;
    cancel();
    if (tap) select(event);
  }
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  wrapper.addEventListener('pointerdown', down, options);
  wrapper.addEventListener('pointermove', move, options);
  wrapper.addEventListener('pointerup', up, options);
  wrapper.addEventListener('pointercancel', cancel, options);
  wrapper.addEventListener('lostpointercapture', cancel, options);
  return () => controller.abort();
}
