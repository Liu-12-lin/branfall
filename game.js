"use strict";
const $ = (id) => document.getElementById(id);
try {
  launch();
} catch (e) {
  $("error").hidden = false;
  console.error(e);
}
function launch() {
  const T = THREE,
    renderer = new T.WebGLRenderer({ canvas: $("scene"), antialias: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.1, 1600);
  scene.background = new T.Color(0xbbe8f5);
  scene.fog = new T.FogExp2(0xc0e5f3, 0.0038);
  const sun = new T.DirectionalLight(0xffefda, 2.05);
  sun.position.set(-70, 100, 45);
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xbec8dc, 1.77));
  // 天空跟随镜头，仅以方向计算颜色，不会抵达天幕边缘。
  const sky = new T.Mesh(
    new T.SphereGeometry(1250, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;void main(){float h=normalize(v).y;
    gl_FragColor=vec4(mix(vec3(.62,.86,.97),vec3(.035,.40,.89),smoothstep(-.07,.48,h)),1.);
    #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky);
  const walls = buildWorld(scene),
    car = makeCar(),
    person = makeDriver();
  scene.add(car, person);
  const route = [
    [2, 22],
    [2, -205],
    [48, -238],
    [234, -238],
    [242, -155],
    [242, 15],
    [242, 200],
    [185, 242],
    [20, 242],
    [2, 162],
    [2, 22],
  ];
  // 发光门的平面垂直于当前路段。宽容判定让玩家可以从两侧接近。
  const gate = new T.Group(),
    mint = new T.MeshBasicMaterial({ color: 0x41ffde });
  for (const x of [-8, 8, 0]) {
    const beam = new T.Mesh(new T.BoxGeometry(x ? 0.28 : 16.3, x ? 6 : 0.34, 0.35), mint);
    beam.position.set(x, x ? 3 : 6, 0);
    gate.add(beam);
  }
  const marker = new T.Mesh(new T.ConeGeometry(1.25, 1.6, 4), mint);
  marker.rotation.z = Math.PI;
  marker.position.y = 8;
  gate.add(marker);
  scene.add(gate);
  const coins = [],
    ring = new T.TorusGeometry(0.66, 0.145, 8, 20),
    gold = new T.MeshBasicMaterial({ color: 0xffc52a });
  function addCoin(x, z, side) {
    const m = new T.Mesh(ring, gold);
    m.position.set(x, 1.25, z);
    m.rotation.y = side ? Math.PI / 2 : 0;
    scene.add(m);
    coins.push(m);
  }
  for (let x = 0; x <= 720; x += 240)
    for (let z = -720; z <= 720; z += 240) {
      if (z < 720) for (const offset of [45, 60, 75, 165, 180, 195]) addCoin(x + 2, z + offset, false);
      if (x < 720) for (const offset of [55, 70, 85, 175, 190, 205]) addCoin(x + offset, z + 2, true);
    }
  let mode = "home",
    previous,
    driving,
    speed,
    vy,
    yaw,
    travelYaw,
    phase,
    elapsed,
    points,
    collected,
    checkpoint,
    raceStart,
    notice,
    until,
    best = 0,
    armed = true;
  const input = bindControls(action),
    player = () => (driving ? car : person);
  const fmt = (t) =>
    `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}.${Math.floor(t * 10) % 10}`;
  try {
    best = Number(localStorage.getItem("sunnyBayBest")) || 0;
  } catch {}
  // 只在点击音量按钮后初始化引擎声。
  let audio,
    osc,
    gain,
    enabled = false;
  $("audio").onclick = () => {
    if (!audio) {
      audio = new AudioContext();
      osc = audio.createOscillator();
      gain = audio.createGain();
      osc.type = "triangle";
      gain.gain.value = 0;
      osc.connect(gain).connect(audio.destination);
      osc.start();
    }
    audio.resume();
    enabled = !enabled;
    $("soundPath").setAttribute("d", enabled ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "m16 10 5 5m0-5-5 5");
    sound();
  };
  function sound() {
    if (audio) {
      gain.gain.setTargetAtTime(
        enabled && driving && mode === "play" ? 0.07 : 0,
        audio.currentTime,
        0.04,
      );
      osc.frequency.setTargetAtTime(54 + Math.abs(speed) * 2.5, audio.currentTime, 0.06);
    }
  }
  function show(next) {
    input.clear();
    mode = next;
    sound();
    $("home").hidden = mode !== "home";
    $("hud").hidden = mode !== "play";
    $("modal").hidden = ["play", "home"].includes(mode);
    $("title").textContent = { pause: "游戏暂停", guide: "操作说明", finish: "冲线成功！" }[mode] || "";
    $("summary").hidden = mode !== "finish";
    $("instructions").hidden = mode !== "guide";
    $("resume").textContent = mode === "guide" ? "返回" : mode === "finish" ? "继续探索" : "继续游戏";
    for (const key of ["help", "restart", "menu"]) $(key).hidden = mode === "guide";
    resize();
  }
  function changeMode(inCar) {
    driving = inCar;
    person.visible = !inCar;
    speed = vy = 0;
    travelYaw = yaw = player().rotation.y;
    $("switch").textContent = inCar ? "下车" : "上车";
    $("jump").textContent = inCar ? "手刹" : "跳跃";
    $("boost").textContent = inCar ? "加速" : "奔跑";
  }
  function reset(next = "play") {
    car.position.set(2, 0, 90);
    car.rotation.y = 0;
    phase = elapsed = points = collected = checkpoint = until = 0;
    armed = true;
    changeMode(true);
    coins.forEach((m) => (m.visible = true));
    setGate();
    show(next);
    if (next === "play") message("穿过青色拱门开始计时赛", 3);
  }
  function setGate() {
    const [x, z] = route[checkpoint];
    gate.position.set(x, 0, z);
    gate.rotation.y = [2, 3, 7, 8].includes(checkpoint) ? Math.PI / 2 : 0;
  }
  function message(text, duration = 2) {
    notice = text;
    until = elapsed + duration;
  }
  function resume() {
    show(mode === "guide" ? previous : "play");
  }
  function guide() {
    previous = mode;
    show("guide");
  }
  $("start").onclick = $("restart").onclick = () => reset();
  $("pause").onclick = () => show("pause");
  $("resume").onclick = resume;
  $("guide").onclick = $("help").onclick = guide;
  $("menu").onclick = () => reset("home");
  addEventListener("blur", () => {
    if (mode === "play") show("pause");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "play") show("pause");
  });
  function action(key) {
    if (mode !== "play") {
      if (mode === "home") {
        if (key === "confirm") reset();
      } else if (key === "pause" || key === "confirm") resume();
      return;
    }
    if (key === "pause") show("pause");
    if (key === "jump" && !driving && person.position.y === 0) vy = 8;
    if (key === "enter") {
      if (driving) {
        for (const a of [yaw + Math.PI / 2, yaw - Math.PI / 2, yaw, yaw + Math.PI]) {
          const x = car.position.x - 3.3 * Math.sin(a),
            z = car.position.z - 3.3 * Math.cos(a);
          if (!blocked(x, z, 0.42, 0)) {
            person.position.set(x, 0, z);
            person.rotation.y = yaw;
            changeMode(false);
            message("步行探索 · 靠近赛车可上车");
            return;
          }
        }
        message("空间不足，请移动车辆");
      } else if (person.position.distanceTo(car.position) < 5) {
        changeMode(true);
        message("已上车");
      } else message("请先靠近蓝色标记的赛车");
    }
    if (key === "reset") {
      const p = car.position;
      p.x = Math.min(720, Math.round(p.x / 240) * 240) + 2;
      p.z = T.MathUtils.clamp(p.z, -720, 720);
      car.rotation.y = 0;
      changeMode(true);
      checkpoint = 0;
      setGate();
      message("已回到公路 · 计时赛重置");
    }
  }
  // 圆形碰撞体与静态包围盒检测；按轴尝试滑动，避免贴墙后卡死。
  function blocked(x, z, r, y) {
    if (x - r < -23 || x + r > 780 || Math.abs(z) + r > 780) return true;
    if (!driving && Math.hypot(car.position.x - x, car.position.z - z) < 2.05) return true;
    return walls.some(
      (b) => y < b.h && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r,
    );
  }
  function move(dt) {
    const obj = player(),
      p = obj.position,
      gas = input.gas,
      turn = input.steer;
    if (driving) {
      const target = gas * (gas < 0 ? 13 : input.boost ? 62 : 41);
      const accel = input.brake ? 32 : gas * speed < 0 ? 35 : gas ? 19 : 10;
      speed += T.MathUtils.clamp((input.brake ? 0 : target) - speed, -dt * accel, dt * accel);
      yaw -= turn * dt * (input.brake ? 2.6 : 1.53) * T.MathUtils.clamp(speed / 6, -1, 1);
      travelYaw = T.MathUtils.damp(travelYaw, yaw, input.brake ? 3.3 : 12, dt);
    } else {
      travelYaw = yaw -= turn * dt * 2.7;
      speed = gas * (input.boost ? 10 : 4.8);
      vy -= 20 * dt;
      p.y = Math.max(0, p.y + vy * dt);
      if (!p.y) vy = 0;
      phase += Math.abs(speed) * dt * 1.7;
      person.userData.walk(phase, Math.min(1, Math.abs(speed) / 4));
    }
    obj.rotation.y = yaw;
    const x = p.x - Math.sin(travelYaw) * speed * dt,
      z = p.z - Math.cos(travelYaw) * speed * dt,
      r = driving ? 1.72 : 0.42;
    let hit = false;
    if (!blocked(x, p.z, r, p.y)) p.x = x;
    else hit = true;
    if (!blocked(p.x, z, r, p.y)) p.z = z;
    else hit = true;
    if (hit && driving) speed *= 0.82;
    for (const coin of coins) {
      if (coin.visible && p.distanceToSquared(coin.position) < (driving ? 7 : 4)) {
        coin.visible = false;
        points += 100;
        collected++;
        message("金币 +100", 0.75);
      }
    }
    if (driving && p.distanceTo(gate.position) > 10) armed = true;
    if (driving && armed && p.distanceTo(gate.position) < 8.1) {
      if (!checkpoint) {
        raceStart = elapsed;
        message("计时开始！");
      } else points += 250;
      if (++checkpoint === route.length) {
        const result = elapsed - raceStart;
        best = best ? Math.min(result, best) : result;
        try {
          localStorage.setItem("sunnyBayBest", String(best));
        } catch {}
        $("summary").textContent = `用时 ${fmt(result)}　最佳 ${fmt(best)}　得分 ${points}`;
        checkpoint = 0;
        armed = false;
        show("finish");
      } else if (checkpoint > 1) message("检查点 +250", 1);
      setGate();
    }
  }
  const ctx = $("map").getContext("2d");
  function drawHud() {
    const p = player().position,
      dx = gate.position.x - p.x,
      dz = gate.position.z - p.z,
      dist = Math.hypot(dx, dz);
    $("time").textContent = fmt(checkpoint ? elapsed - raceStart : elapsed);
    $("score").textContent = points + " 分";
    $("count").textContent = "● " + collected + "/" + coins.length;
    const a = Math.atan2(dx, -dz) + yaw;
    $("mission").textContent =
      `${checkpoint ? "计时赛 " + checkpoint + "/10" : "计时起点"} · ${Math.round(dist)} m  ${"↑↗→↘↓↙←↖"[((Math.round((a * 4) / Math.PI) % 8) + 8) % 8]}`;
    $("tip").textContent =
      elapsed < until ? notice : !driving && p.distanceTo(car.position) < 5 ? "靠近赛车 · 上车" : "";
    $("speed").innerHTML = driving
      ? `${Math.round(Math.abs(speed) * 3.6)} <small>KM/H</small>`
      : "<small>步行探索</small>";
    // 北朝上的局部地图，超出范围的目标钉在边缘。
    ctx.fillStyle = "#132f3d";
    ctx.fillRect(0, 0, 320, 320);
    ctx.save();
    ctx.translate(160, 160);
    const X = (x) => (x - p.x) * 0.62,
      Z = (z) => (z - p.z) * 0.62;
    ctx.fillStyle = "#287994";
    ctx.fillRect(X(-25) - 1000, -160, 1000, 320);
    ctx.fillStyle = "#82909a";
    for (let i = -720; i <= 720; i += 240) {
      if (i >= 0) ctx.fillRect(X(i) - 5, -160, 10, 320);
      ctx.fillRect(-160, Z(i) - 5, 320, 10);
    }
    ctx.fillStyle = "#ffce35";
    for (const c of coins) if (c.visible) ctx.fillRect(X(c.position.x) - 3, Z(c.position.z) - 3, 6, 6);
    function pin(obj, color) {
      const x = X(obj.position.x),
        z = Z(obj.position.z),
        k = Math.max(1, Math.hypot(x, z) / 143);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x / k, z / k, 10, 0, 7);
      ctx.fill();
    }
    pin(gate, "#43ffce");
    if (!driving) pin(car, "#419fff");
    ctx.rotate(-yaw);
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, 12);
    ctx.lineTo(0, 7);
    ctx.lineTo(-12, 12);
    ctx.fill();
    ctx.restore();
  }
  function resize() {
    camera.clearViewOffset();
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, 1900 / innerWidth));
    renderer.setSize(innerWidth, innerHeight, false);
    if (mode === "home") {
      const portrait = camera.aspect < 0.8,
        k = Math.max(1, 1.7 / camera.aspect);
      camera.fov = portrait ? 56 : 42;
      camera.updateProjectionMatrix();
      const zoom = portrait ? k ** 0.62 : k;
      camera.position.set(2 - 4.6 * zoom, 2.15 + 0.38 * k, 90 + 5.5 * zoom);
      camera.lookAt(2, portrait ? 3.05 : 1.55, 90);
      if (!portrait)
        camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.205, 0, innerWidth, innerHeight);
    } else {
      camera.fov = 60;
      camera.updateProjectionMatrix();
    }
  }
  addEventListener("resize", resize);
  reset("home");
  let last = performance.now();
  function loop(now) {
    let dt = Math.min(0.15, (now - last) / 1000);
    last = now;
    if (mode === "play") {
      // 分步积分，避免低帧率下高速穿墙；暂停时不积累模拟时间。
      while (dt > 0 && mode === "play") {
        const step = Math.min(dt, 1 / 90);
        elapsed += step;
        move(step);
        dt -= step;
      }
      const p = player().position;
      // 背靠建筑时缩短跟车距离，避免镜头穿到墙后。
      let d = driving ? 8.5 : 5;
      for (let s = 0.6; s < d; s += 0.45) {
        const x = p.x + s * Math.sin(yaw),
          z = p.z + s * Math.cos(yaw);
        if (
          walls.some(
            (b) =>
              b.h > p.y + 1 && Math.abs(x - b.x) < b.w / 2 + 0.2 && Math.abs(z - b.z) < b.d / 2 + 0.2,
          )
        ) {
          d = Math.max(0.4, s - 0.45);
          break;
        }
      }
      camera.position.set(p.x + d * Math.sin(yaw), p.y + (driving ? 4 : 2.9), p.z + d * Math.cos(yaw));
      camera.lookAt(p.x - 4 * Math.sin(yaw), p.y + 1.05, p.z - 4 * Math.cos(yaw));
      marker.position.y = 8 + Math.sin(elapsed * 3) * 0.4;
      drawHud();
      sound();
    }
    if (mode === "play" || mode === "home") {
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
