const ACTION_KEYS = new Map([
  ["KeyW", "thrust"], ["ArrowUp", "thrust"],
  ["KeyS", "brake"], ["ArrowDown", "brake"],
  ["KeyA", "left"], ["ArrowLeft", "left"],
  ["KeyD", "right"], ["ArrowRight", "right"],
  ["ShiftLeft", "boost"], ["ShiftRight", "boost"],
]);

export class FlightInput {
  constructor(canvas, onAction, onPointer) {
    this.canvas = canvas;
    this.onAction = onAction;
    this.onPointer = onPointer;
    this.down = new Set();
    this.listen();
  }

  listen() {
    window.addEventListener("keydown", (event) => {
      const action = ACTION_KEYS.get(event.code);
      if (action || ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
      if (!this.down.has(event.code)) this.keyAction(event.code);
      this.down.add(event.code);
    });
    window.addEventListener("keyup", (event) => this.down.delete(event.code));
    window.addEventListener("blur", () => this.down.clear());
    this.canvas.addEventListener("pointerdown", (event) => {
      const box = this.canvas.getBoundingClientRect();
      this.onPointer({
        x: (event.clientX - box.left) * (this.canvas.width / box.width),
        y: (event.clientY - box.top) * (this.canvas.height / box.height),
        button: event.button,
      });
      this.canvas.setPointerCapture(event.pointerId);
    });
  }

  keyAction(code) {
    const actions = {
      KeyE: "scan", KeyF: "land", KeyM: "chart", Tab: "chart",
      KeyP: "pause", KeyN: "mute", KeyR: "restart", Escape: "escape",
      Enter: "start", Space: "start",
    };
    if (actions[code]) this.onAction(actions[code]);
  }

  controls() {
    const controls = {};
    for (const [code, action] of ACTION_KEYS) controls[action] = controls[action] || this.down.has(code);
    return controls;
  }
}
