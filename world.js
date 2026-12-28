// 海岸公路：所有尺寸使用世界单位，路面标高为 0，碰撞体从地表向上延伸。
function buildWorld(scene) {
  "use strict";
  const T = THREE,
    pi = Math.PI,
    tau = pi * 2;
  let seed = 72435;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (a, b) => a + (b - a) * rand(),
    pick = (a) => a[Math.floor(rand() * a.length)];
  const boxes = [],
    solid = (x, z, w, d, h) => boxes.push({ x, z, w, d, h });
  const root = new T.Group();
  root.name = "Costa • 海岸公路";
  const shapes = {
    box: new T.BoxGeometry(),
    cone: new T.ConeGeometry(0.5, 1, 7),
    hill: new T.CylinderGeometry(0.12, 0.5, 1, 8),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 6),
    rock: new T.IcosahedronGeometry(0.5, 0),
    disc: new T.CircleGeometry(0.5, 10).rotateX(-pi / 2),
  };
  // 双面折线棕榈叶、三角帆与桨叶，避免为每片叶子创建场景节点。
  function surface(vertices, indices) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }
  shapes.leaf = surface(
    [
      0, 0, 0, 0.32, 0.24, -0.115, 0.36, 0.3, 0, 0.32, 0.24, 0.115, 0.72, 0.2, -0.09, 0.73, 0.26, 0,
      0.72, 0.2, 0.09, 1, -0.08, 0,
    ],
    [0, 1, 2, 0, 2, 3, 1, 4, 2, 4, 5, 2, 2, 5, 3, 5, 6, 3, 4, 7, 5, 5, 7, 6],
  );
  shapes.sail = surface([0, 0, 0, 0, 1, 0, 1, 0, 0], [0, 1, 2]);
  shapes.blade = surface([0, 0, 0, -0.07, 0.32, 0, 0.015, 1, 0, 0.04, 0.28, 0], [0, 1, 2, 0, 2, 3]);
  const batches = new Map(),
    obj = new T.Object3D();
  function add(type, x, y, z, w, h, d, color, ry = 0, rz = 0, rx = 0) {
    // 大量细节按空间分批，摄像机背后的街区可整批剔除。
    const key =
      (type === "box" || type === "leaf") && Math.max(w, h, d) < 80
        ? type + ":" + Math.floor((x + 60) / 300) + ":" + Math.floor((z + 150) / 300)
        : type;
    if (!batches.has(key)) batches.set(key, { type, items: [] });
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz, "YXZ");
    obj.updateMatrix();
    batches.get(key).items.push([obj.matrix.clone(), color]);
  }
  const box = (...a) => add("box", ...a);
  const flat = (x, z, w, d, top, c) => box(x, top - 0.05, z, w, 0.1, d, c);
  const disc = (x, z, w, d, c, y = -0.026) => add("disc", x, y, z, w, 1, d, c);
  const rock = (...a) => add("rock", ...a);
  const cream = 0xfff3d7,
    white = 0xfffefa,
    asphalt = 0x485565,
    walk = 0xead6b7,
    grass = 0xa1cd65;
  // 浅滩与海面，近岸以白沫和青色碎浪分层。
  flat(443, 0, 936, 1900, -0.04, grass);
  flat(-17, 0, 16, 1900, -0.03, 0xffdf9c);
  flat(-38, 0, 27, 1900, -0.23, 0x46ddd0);
  flat(-80, 0, 59, 1900, -0.26, 0x18c7c9);
  flat(-680, 0, 1145, 2400, -0.3, 0x109fc2);
  for (let i = 0; i < 810; i++) {
    const x = -25 - rand() ** 2 * 410,
      z = range(-890, 890);
    disc(
      x,
      z,
      range(0.25, 1.5),
      range(2, 14),
      pick([0x91efe3, 0x5de0de, 0xbafff1]),
      x > -52 ? -0.19 : x > -110 ? -0.22 : -0.26,
    );
  }
  for (let z = -890; z < 890; z += 6) disc(-25.5, z, range(1.2, 3), range(6, 11), 0xe1fff0, -0.16);
  const roadsX = [0, 240, 480, 720],
    roadsZ = [-720, -480, -240, 0, 240, 480, 720];
  // 道路局部坐标：u 为横向偏移，v 为沿道路里程。路口单独铺色，实线与中心虚线在斑马线前终止。
  function street(axis, center, lo, hi) {
    function strip(u, v, w, l, top, c) {
      if (axis) flat(center + u, v, w, l, top, c);
      else flat(v, center + u, l, w, top, c);
    }
    const mid = (lo + hi) / 2,
      len = hi - lo;
    strip(0, mid, 16, len, 0, asphalt);
    for (const s of [-1, 1]) {
      strip(s * 9.6, mid, 3.2, len, 0.014, walk);
      strip(s * 8.12, mid, 0.28, len, 0.033, cream);
      strip(s * 7.22, mid, 0.15, len, 0.014, white);
      strip(s * 7.71, mid, 0.43, len, 0.008, 0x637180);
      for (let v = lo + 4; v < hi; v += 8) strip(s * 9.63, v, 2.83, 0.045, 0.022, 0xc7b59e);
    }
    for (let v = lo + 9; v < hi - 7; v += 10) strip(0, v, 0.18, 4.8, 0.017, 0xffdc85);
    for (const s of [-1, 1]) {
      const edge = s === 1 ? lo : hi;
      for (let j = -6; j <= 6; j++) strip(j * 1.07, edge + s * 2, 0.56, 2.45, 0.018, 0xeeeae0);
      strip(-s * 3.65, edge + s * 4.3, 7, 0.24, 0.018, white);
    }
  }
  for (const x of roadsX) {
    let last = -850;
    for (const z of roadsZ) {
      street(true, x, last, z - 11.2);
      last = z + 11.2;
      flat(x, z, 22.4, 22.4, -0.003, asphalt);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) flat(x + a * 9.6, z + b * 9.6, 3.2, 3.2, 0.014, walk);
      if (x === 0) {
        flat(-9.6, z, 3.2, 16, 0.014, walk);
        flat(-7.22, z, 0.15, 22.4, 0.014, white);
      }
    }
    street(true, x, last, 850);
  }
  for (const z of roadsZ)
    for (const x of roadsX) street(false, z, x + 11.2, x === 720 ? 850 : x + 228.8);
  // 背景山脊：低矮山麓与高峰错开，轮廓不重复。
  function mountain(x, z, h) {
    const w = h * range(1.65, 2.6);
    add(
      "hill",
      x,
      h * 0.46 - 6,
      z,
      w,
      h,
      w * 0.93,
      pick([0x769fa7, 0x7693a0, 0x849aa6, 0x74a8aa]),
      rand(),
    );
    add(
      "cone",
      x - 24,
      h * 0.24 - 4,
      z + 20,
      w * 0.94,
      h * 0.55,
      w * 0.92,
      pick([0x5c997e, 0x72a687, 0x8fb48d]),
      rand(),
    );
  }
  for (let z = -1060; z < 1080; z += 98) mountain(range(1010, 1110), z, range(72, 194));
  for (const s of [-1, 1])
    for (let x = -240; x < 1080; x += 90) mountain(x, s * range(987, 1080), range(68, 175));
  for (let z = -740; z < 850; z += 260) mountain(-range(350, 530), z, range(45, 108));
  // 简化投影贴地绘制，不依赖实时阴影贴图。
  function palm(x, z, h) {
    const angle = rand() * tau,
      dx = Math.cos(angle) * h * 0.105,
      dz = -Math.sin(angle) * h * 0.105;
    disc(x, z, 3.2, 2.6, x < 0 ? 0xe6bf7d : 0x7cab50);
    add("pole", x + dx * 0.5, h * 0.5, z + dz * 0.5, 0.42, h * 1.01, 0.42, 0xb47847, angle, -0.105);
    add("hill", x + dx * 0.1, h * 0.1, z + dz * 0.1, 0.72, h * 0.22, 0.72, 0x976039, angle, -0.105);
    for (let i = 0; i < 10; i++) {
      const l = h * range(0.42, 0.6);
      add(
        "leaf",
        x + dx,
        h,
        z + dz,
        l,
        l,
        l,
        pick([0x179665, 0x35ae53, 0x72c944, 0x37b76a]),
        angle + i * 2.4,
        i % 2 ? 0.26 : -0.38,
      );
    }
    rock(x + dx, h - 0.14, z + dz, 0.93, 0.8, 0.93, 0x856131);
    solid(x, z, 1, 1, h);
  }
  function pine(x, z, h) {
    disc(x, z, 3.8, 3.6, 0x80af4f);
    add("pole", x, 0.98, z, 0.44, 2, 0.44, 0x825135);
    add("hill", x, h * 0.48, z, h * 0.22, h * 0.75, h * 0.22, pick([0x22745a, 0x286c4b, 0x36844d]));
    add("cone", x, h * 0.78, z, h * 0.16, h * 0.46, h * 0.16, 0x39945b);
    solid(x, z, 1.35, 1.35, h);
  }
  for (let z = -781; z <= 781; z += 25) palm(-12.65, z, range(6, 9.5));
  for (let z = -750; z < 780; z += 41) {
    const x = range(-21, -17.6);
    add("pole", x, 1.19, z, 0.095, 2.4, 0.095, cream);
    add("cone", x, 2.29, z, 4.3, 1.02, 4.3, pick([0xff6950, 0xffb831, 0x21b3b8]));
    disc(x, z, 4, 3.8, 0xe9c183);
    solid(x, z, 0.45, 0.45, 2.7);
  }
  for (let z = -780; z < 850; z += 91) {
    const x = -range(54, 235),
      scale = range(0.7, 1.75),
      yaw = range(-0.65, 0.65);
    disc(x, z, 5 * scale, 12 * scale, 0x97f0e3, -0.185);
    add("hill", x, 0.28 * scale, z, 4.2 * scale, 1.27 * scale, 10 * scale, cream, yaw, pi);
    add("pole", x, 5 * scale, z, 0.13, 10 * scale, 0.13, white);
    add("sail", x, 1.5 * scale, z, 4 * scale, 8.4 * scale, 1, white, yaw + pi / 2);
    add(
      "sail",
      x,
      1.5 * scale,
      z,
      3.6 * scale,
      6.7 * scale,
      1,
      pick([0xff8150, 0xffcc42, 0x1a72b7]),
      yaw - pi / 2,
    );
  }
  // 酒店正面沿街，窗带、挑檐、阳台与条纹遮阳篷共用盒子实例。
  const colors = [0xffaa86, 0xffd072, 0xffecbb, 0x79d7ce, 0xf99179, 0xfaf4de, 0xf4c1ad];
  function hotel(x, z, w, d, n, paint, front, detail) {
    const h = 3.6 * n + 0.6,
      roof = pick([0xdf6740, 0xe4814b, 0xfff3df]),
      glass = pick([0x216480, 0x267f93, 0x305875]);
    box(x, h / 2, z, w, h, d, paint);
    solid(x, z, w, d, h + 0.5);
    flat(x + 0.7, z + 0.7, w + 2.5, d + 2.5, -0.018, 0x84b452);
    box(x, h, z, w + 0.65, 0.48, d + 0.65, cream);
    box(x, h + 0.47, z, w - 0.38, 0.52, d - 0.44, roof);
    box(x + w * 0.2, h + 1, z - d * 0.16, w * 0.32, 1.15, d * 0.36, cream);
    for (let j = 0; j < n; j++) {
      const y = 1.9 + 3.6 * j;
      for (const side of [-1, 1]) {
        box(x, y, z + side * (d / 2 + 0.04), w * 0.8, 1.72, 0.12, glass);
        box(x + side * (w / 2 + 0.04), y, z, 0.12, 1.72, d * 0.83, glass);
      }
      if (detail) {
        const fx = x + front * (w / 2 + 0.18);
        for (let k = -2; k <= 2; k++) box(fx, y, z + k * d * 0.16, 0.36, 2.08, 0.42, cream);
        if (j > 0) {
          box(fx + front * 0.4, y - 1.17, z, 1.53, 0.26, d * 0.91, cream);
          box(fx + front * 1.09, y - 0.73, z, 0.12, 0.65, d * 0.9, 0x69bcc5);
          box(fx + front * 1.09, y - 0.36, z, 0.16, 0.083, d * 0.9, cream);
        }
      }
    }
    if (detail) {
      const c = pick([0xff5945, 0x149fa8, 0xffa216]);
      for (let i = -7; i <= 7; i++)
        box(
          x + front * (w / 2 + 1),
          3.13,
          z + i * d * 0.06,
          2.35,
          0.21,
          d * 0.06,
          i % 2 ? cream : c,
          0,
          -front * 0.2,
        );
      for (const k of [-0.32, 0.32]) {
        const fx = x + front * (w / 2 + 2.7),
          fz = z + d * k;
        box(fx, 0.38, fz, 1.15, 0.8, 3.9, cream);
        rock(fx, 1.02, fz, 1.65, 1.51, 4.8, 0x499f46);
        for (let j = -1; j <= 1; j++) rock(fx + front * 0.4, 1.33, fz + j, 1, 0.69, 1.35, 0xff5376);
        solid(fx, fz, 1.15, 3.9, 1.5);
      }
    }
  }
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 6; j++) {
      const x = i * 240,
        z = -720 + j * 240;
      const town = (i + j) % 3 !== 2 || i === 0;
      if (town) {
        for (let k = 0; k < 6; k++) {
          const coast = i === 0,
            zz = z + 31 + 35 * k;
          if (coast || rand() < 0.58)
            hotel(
              x + 30,
              zz,
              range(16, 22),
              range(18, 26),
              coast ? [3, 5, 3, 2, 4, 3][k] : pick([2, 3, 4]),
              coast ? colors[(k + j) % colors.length] : pick(colors),
              -1,
              coast,
            );
          if (rand() < 0.55) hotel(x + 210, zz, 20, 23, pick([2, 3, 4]), pick(colors), 1, false);
        }
        for (const side of [30, 210])
          for (const a of [72, 119, 166])
            if (rand() < 0.72) hotel(x + a, z + side, 29, 21, pick([2, 3, 5]), pick(colors), 1, false);
      }
      for (let k = 0; k < 10; k++) {
        const zz = z + 17 + k * 22;
        if (i === 0) palm(x + 13.2, zz, range(6.1, 9));
        else if (rand() < 0.65) pine(x + 14, zz, range(6, 12));
        if (rand() < 0.55) pine(x + 226, zz, range(7, 14));
        if (rand() < 0.45) pine(x + 17 + 22 * k, z + 14, range(7, 12));
      }
      for (let k = 0; k < 36; k++) {
        const a = x + range(52, 188),
          b = z + range(53, 187),
          r = range(2, 5.3);
        if (k % 3 === 0) pine(a, b, range(8, 17));
        else {
          rock(a, r * 0.48, b, r * 2, r * 1.4, r * 1.8, pick([0x6bb547, 0x599f48, 0x7ec548, 0x4eaa68]));
          solid(a, b, r * 1.42, r * 1.38, r);
        }
      }
    }
  // 郊外风场，塔筒不进入可通行道路。
  for (let z = -735; z <= 760; z += 114) {
    const x = range(819, 866),
      h = range(46, 72),
      phase = rand() * tau;
    add("pole", x, h / 2, z, 2.2, h, 2.2, cream);
    rock(x - 1, h, z, 5, 4, 4, white);
    for (let j = 0; j < 3; j++)
      add("blade", x - 2.5, h, z, h * 0.42, h * 0.42, 1, white, -pi / 2, phase + (j * tau) / 3);
  }
  const matte = new T.MeshLambertMaterial({ flatShading: true });
  const sheet = new T.MeshLambertMaterial({ side: T.DoubleSide, flatShading: true });
  const tint = new T.Color();
  for (const [key, { type, items }] of batches) {
    const mesh = new T.InstancedMesh(
      shapes[type],
      ["leaf", "sail", "blade"].includes(type) ? sheet : matte,
      items.length,
    );
    mesh.name = key;
    items.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tint.setHex(c));
    });
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
  scene.add(root);
  return boxes;
}
