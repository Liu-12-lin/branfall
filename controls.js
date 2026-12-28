// 键盘和各触点统一为两根轴与动作，独立记录手指，允许转向同时加速。
function bindControls(action) {
  const held = new Set(),
    fingers = new Map();
  const stick = document.querySelector("#stick");
  let x = 0,
    y = 0,
    id = null;
  const keys = { KeyE: "enter", KeyR: "reset", Escape: "pause", Space: "jump", Enter: "confirm" };
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (keys[e.code] || e.code.startsWith("Arrow")) e.preventDefault();
    held.add(e.code);
    if (!e.repeat && keys[e.code]) action(keys[e.code]);
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  function move(e) {
    if (e.pointerId !== id) return;
    const r = stick.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const max = r.width * 0.32,
      length = Math.max(max, Math.hypot(dx, dy));
    x = dx / length;
    y = -dy / length;
    stick.firstElementChild.style.transform = `translate(${max * x}px,${-max * y}px)`;
  }
  function release() {
    x = y = 0;
    id = null;
    stick.firstElementChild.style.transform = "";
  }
  stick.onpointerdown = (e) => {
    id = e.pointerId;
    stick.setPointerCapture(id);
    move(e);
  };
  stick.onpointermove = move;
  stick.onlostpointercapture = (e) => {
    if (e.pointerId === id) release();
  };
  document.querySelectorAll("[data-action]").forEach((el) => {
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, el.dataset.action);
      action(el.dataset.action);
    };
    el.onlostpointercapture = (e) => fingers.delete(e.pointerId);
  });
  const down = (...codes) =>
    codes.some((code) => held.has(code) || Array.from(fingers.values()).includes(code));
  return {
    get steer() {
      return x || Number(down("KeyD", "ArrowRight")) - Number(down("KeyA", "ArrowLeft"));
    },
    get gas() {
      return y || Number(down("KeyW", "ArrowUp")) - Number(down("KeyS", "ArrowDown"));
    },
    get boost() {
      return down("ShiftLeft", "ShiftRight", "boost");
    },
    get brake() {
      return down("Space", "jump");
    },
    clear() {
      held.clear();
      fingers.clear();
      release();
    },
  };
}
