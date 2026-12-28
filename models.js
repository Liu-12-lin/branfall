// 普通脚本：车头和车手都朝局部 -Z，轮胎与鞋底落在 y=0。
(function (T) {
  "use strict";
  const pi = Math.PI;
  function paint(color, metalness = 0.1, roughness = 0.48, glow = 0) {
    return new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive: glow,
      side: T.DoubleSide,
      flatShading: true,
    });
  }
  function put(parent, geo, mat, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function box(g, m, x, y, z, w, h, d) {
    return put(g, new T.BoxGeometry(w, h, d), m, x, y, z);
  }
  function disc(g, m, x, y, z, r, d, axis = "x", n = 24) {
    const o = put(g, new T.CylinderGeometry(r, r, d, n), m, x, y, z);
    if (axis === "x") o.rotation.z = pi / 2;
    if (axis === "z") o.rotation.x = pi / 2;
    return o;
  }
  function face(g, m, a, b, c, d) {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(d ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...b, ...c], 3),
    );
    geo.computeVertexNormals();
    return put(g, geo, m);
  }
  // 将静态零件按材质合批，螺钉、格栅等不单独占用绘制调用。
  function batch(g) {
    const sets = new Map();
    for (const o of [...g.children]) {
      if (!o.isMesh || o.material.map) continue;
      o.updateMatrix();
      const geo = o.geometry;
      geo.applyMatrix4(o.matrix);
      const p = geo.attributes.position,
        idx = geo.index;
      if (!sets.has(o.material)) sets.set(o.material, []);
      const data = sets.get(o.material);
      for (let i = 0; i < (idx ? idx.count : p.count); i++) {
        const k = idx ? idx.getX(i) : i;
        data.push(p.getX(k), p.getY(k), p.getZ(k));
      }
      g.remove(o);
      geo.dispose();
    }
    for (const [m, data] of sets) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(data, 3));
      geo.computeVertexNormals();
      put(g, geo, m);
    }
    return g;
  }
  function graphic(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  }
  function shadow(g, w, d) {
    const m = graphic(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "rgba(14,8,6,.79)");
      grad.addColorStop(0.56, "rgba(14,8,6,.53)");
      grad.addColorStop(1, "rgba(14,8,6,0)");
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
    });
    const o = put(g, new T.PlaneGeometry(w, d), m, 0, 0.014, 0);
    o.rotation.x = -pi / 2;
    o.renderOrder = -2;
  }
  window.makeCar = function makeCar() {
    const g = new T.Group();
    g.name = "Corsa 27";
    const red = paint(0xff4011, 0.24, 0.32, 0x340600),
      white = paint(0xffefca, 0.12, 0.4),
      trim = paint(0x15191d),
      rubber = paint(0x101115, 0, 0.88),
      glass = paint(0x162939, 0.34, 0.18, 0x04090f),
      steel = paint(0xbcc4c6, 0.63, 0.29),
      gun = paint(0x39414a, 0.48),
      gold = paint(0xffb648, 0.42),
      lamp = paint(0xff1922, 0.18, 0.22, 0xb50008),
      amber = paint(0xff8b0e, 0.17, 0.26, 0x9e3700),
      clear = paint(0xfff9d4, 0.1, 0.24, 0x948149);
    const sides = [-1, 1];
    shadow(g, 3.35, 6.3);
    // 截面依次为纵坐标、顶高、顶宽的一半、腰线高、腰宽的一半。
    const body = [
      [-2.14, 0.705, 0.75, 0.61, 0.84],
      [-1.86, 0.79, 0.81, 0.68, 0.9],
      [-0.85, 0.86, 0.805, 0.705, 0.89],
      [0.95, 0.88, 0.815, 0.72, 0.89],
      [1.72, 0.885, 0.835, 0.735, 0.92],
      [2.115, 0.84, 0.8, 0.73, 0.88],
    ];
    function roof(a, b) {
      const [z, y, x] = a,
        [Z, Y, X] = b;
      face(g, red, [-x, y, z], [x, y, z], [X, Y, Z], [-X, Y, Z]);
      for (const s of sides) {
        const l = s * 0.038,
          r = s * 0.225;
        face(g, white, [l, y + 0.003, z], [r, y + 0.003, z], [r, Y + 0.003, Z], [l, Y + 0.003, Z]);
      }
    }
    for (let i = 1; i < body.length; i++) {
      const a = body[i - 1],
        b = body[i];
      roof(a, b);
      for (const s of sides) {
        const edge = (p) => [s * p[2], p[1], p[0]],
          belt = (p) => [s * p[4], p[3], p[0]],
          base = (p) => [s * 0.76, 0.21, p[0]];
        face(g, red, edge(a), edge(b), belt(b), belt(a));
        face(g, red, belt(a), belt(b), base(b), base(a));
      }
    }
    box(g, trim, 0, 0.225, 0, 1.55, 0.135, 4.12);
    // 前后挡风玻璃、窗框、溜背车顶。
    const cab = [
      [-0.87, 0.858, 0.79],
      [-0.24, 1.302, 0.639],
      [-0.1, 1.341, 0.65],
      [0.69, 1.341, 0.65],
      [0.83, 1.306, 0.645],
      [1.69, 0.882, 0.797],
    ];
    for (let i = 1; i < cab.length; i++) {
      const a = cab[i - 1],
        b = cab[i];
      if (i !== 1 && i !== 5) {
        roof(a, b);
        continue;
      }
      const at = (p, f) => [p[2] * f, p[1], p[0]];
      face(g, glass, at(a, -0.94), at(a, 0.94), at(b, 0.94), at(b, -0.94));
      for (const s of sides) face(g, red, at(a, s * 0.94), at(a, s), at(b, s), at(b, s * 0.94));
    }
    const number = graphic(256, 256, (c) => {
      c.fillStyle = "#ffefcf";
      c.beginPath();
      c.arc(128, 128, 125, 0, 2 * pi);
      c.fill();
      c.textAlign = "center";
      c.fillStyle = "#171d22";
      c.font = "italic 900 157px Arial";
      c.fillText("27", 121, 183);
    });
    for (const s of sides) {
      const side = (z, y) => [s * (0.797 - (y - 0.87) * 0.324), y, z];
      const a = side(-0.87, 0.855),
        b = side(-0.24, 1.302),
        c = side(0.83, 1.306),
        d = side(1.69, 0.878);
      face(g, red, a, b, c, d);
      face(g, red, b, [s * 0.65, 1.341, -0.1], [s * 0.65, 1.341, 0.69], c);
      const win = (z, y) => {
        const p = side(z, y);
        p[0] += s * 0.009;
        return p;
      };
      face(g, glass, win(-0.754, 0.901), win(-0.211, 1.268), win(0.44, 1.268), win(0.44, 0.906));
      face(g, glass, win(0.513, 0.907), win(0.513, 1.268), win(0.772, 1.268), win(1.339, 0.914));
      box(g, trim, s * 0.79, 0.886, 0.163, 0.024, 0.023, 1.85);
      box(g, trim, s * 0.85, 0.972, -0.568, 0.159, 0.04, 0.061);
      box(g, red, s * 0.934, 0.997, -0.577, 0.129, 0.096, 0.161);
      box(g, glass, s * 0.934, 0.997, -0.493, 0.106, 0.07, 0.011);
      // 平整车门和下侧裙。
      box(g, red, s * 0.839, 0.488, 0, 0.105, 0.448, 1.72);
      box(g, trim, s * 0.855, 0.204, 0, 0.184, 0.089, 1.85);
      box(g, red, s * 0.88, 0.268, 0, 0.111, 0.061, 1.78);
      box(g, white, s * 0.893, 0.342, 0, 0.009, 0.052, 1.8);
      box(g, trim, s * 0.894, 0.659, 0.524, 0.019, 0.032, 0.165);
      box(g, trim, s * 0.893, 0.487, 0.731, 0.008, 0.426, 0.009);
      put(g, new T.PlaneGeometry(0.419, 0.419), number, s * 0.899, 0.514, -0.065).rotation.y =
        (s * pi) / 2;
      for (const z of [-1.37, 1.36]) {
        // 宽体轮眉：用拱形环片接到车肩，外沿保留铆钉。
        const arc = (i, r, x) => [
          s * x,
          0.364 + r * Math.sin((i * pi) / 12),
          z + r * Math.cos((i * pi) / 12),
        ];
        for (let i = 0; i < 12; i++) {
          const a = arc(i, 0.404, 0.999),
            b = arc(i + 1, 0.404, 0.999),
            c = arc(i + 1, 0.479, 0.985),
            d = arc(i, 0.479, 0.985);
          face(g, red, a, b, c, d);
          face(g, red, c, d, [s * 0.82, d[1] - 0.025, d[2]], [s * 0.82, c[1] - 0.025, c[2]]);
          face(g, trim, a, b, arc(i + 1, 0.399, 0.759), arc(i, 0.399, 0.759));
          if (i % 2 === 1) disc(g, steel, ...arc(i, 0.438, 0.995), 0.012, 0.011, "x", 8);
        }
        for (const t of sides) box(g, red, s * 0.933, 0.298, z + t * 0.442, 0.118, 0.143, 0.078);
        disc(g, rubber, s * 0.847, 0.364, z, 0.364, 0.287);
        disc(g, gun, s * 0.992, 0.364, z, 0.269, 0.01);
        disc(g, steel, s * 0.994, 0.364, z, 0.247, 0.011);
        disc(g, trim, s * 0.997, 0.364, z, 0.213, 0.009);
        for (let k = 0; k < 8; k++) {
          const a = (k * pi) / 4;
          box(
            g,
            gold,
            s * 1.003,
            0.364 + 0.133 * Math.cos(a),
            z + 0.133 * Math.sin(a),
            0.018,
            0.184,
            0.048,
          ).rotation.x = a;
        }
        disc(g, gun, s * 1.009, 0.364, z, 0.089, 0.021, "x", 12);
        disc(g, gold, s * 1.024, 0.364, z, 0.04, 0.014, "x", 8);
        for (let k = 0; k < 5; k++)
          disc(
            g,
            steel,
            s * 1.022,
            0.364 + 0.063 * Math.cos((k * 2 * pi) / 5),
            z + 0.063 * Math.sin((k * 2 * pi) / 5),
            0.011,
            0.01,
            "x",
            6,
          );
        box(g, rubber, s * 0.848, 0.207, z + 0.406, 0.269, 0.273, 0.024).rotation.x = 0.13;
      }
    }
    // 车尾：内凹黑色灯带、分段透镜、牌照框、扩散器与双层排气口。
    box(g, red, 0, 0.516, 2.089, 1.737, 0.636, 0.058);
    box(g, trim, 0, 0.642, 2.123, 1.674, 0.214, 0.049);
    box(g, trim, 0, 0.386, 2.122, 1.799, 0.114, 0.107);
    box(g, gun, 0, 0.249, 2.104, 1.656, 0.117, 0.077);
    for (let k = -2; k <= 2; k++) box(g, trim, k * 0.182, 0.209, 2.105, 0.026, 0.128, 0.168);
    for (const s of sides) {
      box(g, white, s * 0.1315, 0.784, 2.12, 0.187, 0.108, 0.009);
      for (let k = 0; k < 4; k++) {
        const x = s * (0.345 + k * 0.137);
        box(g, k === 3 ? amber : lamp, x, 0.654, 2.153, 0.122, 0.119, 0.03);
        box(g, k === 0 ? clear : lamp, x, 0.572, 2.151, 0.12, 0.024, 0.023);
        box(g, k === 3 ? amber : lamp, x, 0.68, 2.17, 0.107, 0.014, 0.008);
      }
      disc(g, steel, s * 0.625, 0.241, 2.128, 0.083, 0.144, "z");
      disc(g, rubber, s * 0.625, 0.241, 2.2, 0.062, 0.006, "z");
      box(g, trim, s * 0.588, 0.973, 1.937, 0.046, 0.256, 0.111).rotation.x = 0.22;
      box(g, red, s * 0.907, 1.091, 1.946, 0.033, 0.136, 0.316).rotation.x = -0.11;
    }
    box(g, red, 0, 1.095, 1.944, 1.824, 0.058, 0.265).rotation.x = -0.11;
    box(g, trim, 0, 1.129, 2.07, 1.81, 0.047, 0.027);
    for (const s of sides)
      box(g, white, s * 0.1315, 1.126, 1.944, 0.187, 0.006, 0.262).rotation.x = -0.11;
    box(g, trim, 0, 0.444, 2.16, 0.515, 0.176, 0.049);
    const plate = graphic(512, 144, (c) => {
      c.fillStyle = "#ffedba";
      c.fillRect(0, 0, 512, 144);
      c.fillStyle = "#18212a";
      c.textAlign = "center";
      c.font = "bold 112px monospace";
      c.fillText("RLY-027", 256, 111);
    });
    put(g, new T.PlaneGeometry(0.475, 0.134), plate, 0, 0.446, 2.187);
    for (let i = -1; i <= 1; i++)
      box(g, i === 0 ? white : red, i * 0.053, 0.645, 2.155, 0.035, 0.072, 0.009).rotation.z = -0.32;
    // 前脸含四盏圆灯和发动机盖散热片。
    box(g, red, 0, 0.461, -2.109, 1.67, 0.483, 0.068);
    box(g, trim, 0, 0.552, -2.144, 1.607, 0.247, 0.036);
    box(g, trim, 0, 0.214, -2.115, 1.792, 0.079, 0.166);
    box(g, trim, 0, 0.325, -2.146, 1.108, 0.116, 0.037);
    for (let i = -2; i <= 2; i++) box(g, gun, 0, 0.55 + i * 0.04, -2.165, 0.706, 0.012, 0.011);
    for (const s of sides) {
      for (const x of [0.461, 0.681]) {
        disc(g, steel, s * x, 0.55, -2.168, 0.104, 0.037, "z", 16);
        disc(g, clear, s * x, 0.55, -2.188, 0.084, 0.019, "z", 16);
      }
      box(g, amber, s * 0.704, 0.333, -2.148, 0.187, 0.062, 0.031);
      for (let k = 0; k < 5; k++)
        box(g, trim, s * 0.506, 0.85 - k * 0.005, -1.055 - k * 0.072, 0.237, 0.015, 0.033).rotation.x =
          -0.07;
    }
    // 轮毂中心帽是最宽处，包含中心帽在内的碰撞外廓为 2 × 4.4 米。
    g.scale.set(1 / 1.031, 1, 4.4 / 4.401);
    return batch(g);
  };
  window.makeDriver = function makeDriver() {
    const g = new T.Group(),
      torso = new T.Group();
    g.add(torso);
    const suit = paint(0xff4214),
      dark = paint(0x20242a),
      cream = paint(0xfff0cf),
      visor = paint(0x11263b, 0.4, 0.17),
      gold = paint(0xffb12b);
    shadow(g, 1.13, 0.86);
    const limbs = [];
    box(torso, suit, 0, 1.103, 0, 0.417, 0.535, 0.27);
    box(torso, dark, 0, 0.885, 0, 0.435, 0.108, 0.292);
    box(torso, cream, 0, 1.232, 0, 0.427, 0.092, 0.276);
    disc(torso, dark, 0, 1.393, 0, 0.151, 0.087, "y", 12);
    // 头盔采用低面数球壳，面罩向车头凸出。
    function shell(m, y, z, xr, yr, zr) {
      put(torso, new T.SphereGeometry(1, 16, 10), m, 0, y, z).scale.set(xr, yr, zr);
    }
    shell(cream, 1.592, 0, 0.215, 0.208, 0.224);
    shell(suit, 1.594, 0, 0.217, 0.079, 0.226);
    shell(visor, 1.603, -0.091, 0.203, 0.093, 0.169);
    box(torso, dark, 0, 1.469, -0.204, 0.109, 0.036, 0.024);
    for (const s of [-1, 1]) {
      disc(torso, dark, s * 0.213, 1.59, -0.017, 0.046, 0.019);
      disc(torso, gold, s * 0.226, 1.59, -0.017, 0.024, 0.01);
      box(torso, dark, s * 0.127, 1.144, -0.147, 0.06, 0.41, 0.023).rotation.z = -s * 0.086;
      box(torso, cream, s * 0.127, 1.135, 0.139, 0.042, 0.453, 0.013);
      const leg = new T.Group(),
        arm = new T.Group();
      leg.position.set(s * 0.118, 0.851, 0);
      arm.position.set(s * 0.283, 1.292, 0);
      g.add(leg);
      torso.add(arm);
      box(leg, suit, 0, -0.341, 0, 0.196, 0.707, 0.232);
      box(leg, cream, s * 0.098, -0.341, 0, 0.009, 0.692, 0.044);
      box(leg, dark, 0, -0.442, -0.093, 0.169, 0.147, 0.082);
      box(leg, dark, 0, -0.746, -0.047, 0.204, 0.177, 0.315);
      box(leg, cream, 0, -0.831, -0.047, 0.208, 0.04, 0.32);
      box(arm, suit, 0, -0.19, 0, 0.145, 0.514, 0.209);
      box(arm, cream, 0, -0.087, 0, 0.15, 0.084, 0.212);
      box(arm, dark, 0, -0.498, -0.026, 0.149, 0.189, 0.196);
      arm.rotation.z = s * 0.094;
      limbs.push({ s, leg: batch(leg), arm: batch(arm) });
    }
    batch(torso);
    // 相位按弧度输入；原地停止时回到双脚平放、手臂自然下垂的姿势。
    g.userData.walk = function (phase, amount = 1) {
      const a = T.MathUtils.clamp(amount, 0, 1),
        swing = Math.sin(phase) * a;
      torso.position.y = 0.033 * swing * swing;
      torso.rotation.y = 0.092 * swing;
      for (const { s, leg, arm } of limbs) {
        leg.rotation.x = s * 0.593 * swing;
        leg.position.y = 0.851 + torso.position.y + 0.041 * Math.abs(swing);
        arm.rotation.x = -s * 0.492 * swing + 0.087;
      }
    };
    g.userData.walk(0, 0);
    return g;
  };
})(THREE);
