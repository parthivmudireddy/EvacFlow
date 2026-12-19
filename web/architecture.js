import * as T from "./vendor/three.module.js";
const cube = new T.BoxGeometry(),
  round = new T.CylinderGeometry(1, 1, 1, 20),
  leaf = new T.SphereGeometry(1, 8, 6);
const stone = 0xf1ede5,
  cap = 0xfffdf6,
  oak = 0xb58c65,
  ash = 0xd9b68e,
  iron = 0x394147,
  walnut = 0x724f37;
// Batch static parts by geometry and material so the furnishing count does not
// translate into one WebGL draw call per chair leg.
export function architecture(frame) {
  const group = new T.Group(),
    batches = new Map(),
    resources = [];
  const temp = new T.Object3D();
  function add(c, x, y, z, w, h, d, geo = cube, turn = 0, lean = 0) {
    const key = geo.id + ":" + c;
    if (!batches.has(key)) batches.set(key, { geo, c, matrices: [] });
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(0, turn, lean, "YXZ");
    temp.updateMatrix();
    batches.get(key).matrices.push(temp.matrix.clone());
  }
  const occupied = new Set();
  for (const {
    pos: [x, z],
    size: [w, d],
  } of frame.fixtures)
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++) occupied.add([x + i, z + j].join());
  const walls = frame.walls.filter((p) => !occupied.has(p.join()));
  const solid = new Set(walls.map(String));
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  ctx.scale(64, 64);
  // Deterministic wood grain and contact shadows. No simulation data is sampled here.
  let seed = 33;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let z = 0; z < 16; z += 0.25)
    for (let x = -(Math.round(z * 4) % 3); x < 24; x += 3) {
      ctx.fillStyle = "hsl(32 40% " + (69 + random() * 7) + "%)";
      ctx.fillRect(x, z, 3, 0.25);
      ctx.fillStyle = "#62371735";
      ctx.fillRect(x, z, 3, 0.013);
      ctx.fillRect(x, z, 0.012, 0.25);
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = random() < 0.5 ? "#6b46220f" : "#ffffff25";
        ctx.fillRect(x + random(), z + random() * 0.24, random() * 2, 0.012);
      }
    }
  ctx.shadowBlur = 23;
  ctx.shadowColor = "#311700aa";
  ctx.fillStyle = "#41261188";
  for (const [x, z] of frame.walls)
    ctx.fillRect(x + 0.13, z + 0.13, 0.74, 0.74);
  ctx.shadowBlur = 0;
  const floorTex = new T.CanvasTexture(canvas);
  floorTex.colorSpace = T.SRGBColorSpace;
  floorTex.anisotropy = 4;
  const floorGeo = new T.PlaneGeometry(24, 16);
  function plane(material, height) {
    const m = new T.Mesh(floorGeo, material);
    m.rotation.x = -Math.PI / 2;
    m.position.y = height;
    m.receiveShadow = true;
    group.add(m);
    resources.push(material);
    return m;
  }
  plane(new T.MeshStandardMaterial({ map: floorTex }), 0);
  resources.push(floorTex, floorGeo);
  const heatCanvas = document.createElement("canvas");
  heatCanvas.width = 24;
  heatCanvas.height = 16;
  const heatCtx = heatCanvas.getContext("2d"),
    heatTex = new T.CanvasTexture(heatCanvas);
  heatTex.colorSpace = T.SRGBColorSpace;
  heatTex.magFilter = T.LinearFilter;
  resources.push(heatTex);
  const heat = plane(
    new T.MeshBasicMaterial({
      map: heatTex,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
    0.024,
  );
  group.overlay = (f, on) => {
    heat.visible = on;
    if (!on) return;
    heatCtx.clearRect(0, 0, 24, 16);
    for (const {
      pos: [x, z],
      count,
    } of f.density) {
      heatCtx.fillStyle = [
        "#386bd8",
        "#36a5dd",
        "#2accc4",
        "#75d581",
        "#d6df50",
        "#ffd340",
        "#ff8b29",
        "#f24926",
        "#be163e",
      ][count - 1];
      heatCtx.fillRect(x, z, 1, 1);
    }
    heatTex.needsUpdate = true;
  };
  add(walnut, 0, -0.14, 0, 24, 0.27, 16);
  add(0x97897a, 0, -0.31, 0, 23.8, 0.1, 15.8);
  for (const [i, j] of walls) {
    const x = i - 11.5,
      z = j - 7.5;
    const horizontal =
      j === 0 ||
      j === 15 ||
      (i !== 0 &&
        i !== 23 &&
        (solid.has([i + 1, j].join()) || solid.has([i - 1, j].join())) &&
        i !== 7 &&
        i !== 16);
    const front = j === 15 || i === 23;
    const h = front ? 0.46 : 1.85;
    const wall = (c, y, height, thick) =>
      add(
        c,
        x,
        y,
        z,
        horizontal ? 1.001 : thick,
        height,
        horizontal ? thick : 1.001,
      );
    const glass =
      !front &&
      ((j === 0 && i % 8 !== 0 && i !== 23) ||
        (i === 0 && j % 4 !== 0) ||
        (horizontal && j === 6));
    if (glass) {
      wall(stone, 0.23, 0.46, 0.36);
      wall("glass", 1.07, 1.22, 0.055);
      wall(cap, 1.77, 0.19, 0.37);
      add(oak, x, 0.45, z, horizontal ? 1 : 0.44, 0.055, horizontal ? 0.44 : 1);
      add(
        0x8b7865,
        x + (horizontal ? -0.48 : 0),
        1.07,
        z + (horizontal ? 0 : -0.48),
        0.052,
        1.25,
        0.052,
      );
    } else {
      wall(stone, h / 2, h, 0.38);
      wall(cap, h + 0.016, 0.032, 0.395);
      wall(oak, 0.065, 0.13, 0.4);
    }
    // Close the visual seam where two perpendicular strips share a corner.
    for (const side of [-1, 1]) {
      if (
        horizontal &&
        solid.has([i, j + side].join()) &&
        (!solid.has([i - 1, j + side].join()) ||
          !solid.has([i + 1, j + side].join()))
      )
        add(stone, x, h / 2, z + side * 0.342, 0.38, h, 0.317);
      if (
        !horizontal &&
        solid.has([i + side, j].join()) &&
        !solid.has([i + side, j + 1].join())
      )
        add(stone, x, h / 2, z, 0.998, h, 0.38);
    }
    if ((j === 0 || j === 15) && (i === 0 || i === 23))
      add(stone, x, h / 2, z, 0.4, h, 0.4);
  }
  for (const {
    kind,
    pos: [i, j],
    size: [w, d],
  } of frame.fixtures) {
    const x = i + w / 2 - 12,
      z = j + d / 2 - 8;
    const part = (c, a, b, e, l, h, r, geo) =>
      add(c, x + a, b, z + e, l, h, r, geo);
    function chair(a, b, s) {
      part(iron, a, 0.14, b, 0.04, 0.28, 0.04);
      part(iron, a, 0.045, b, 0.18, 0.05, 0.18, round);
      part(0x706b60, a, 0.29, b, 0.45, 0.09, 0.36);
      part(0x58554e, a, 0.49, b + 0.18 * s, 0.44, 0.41, 0.065);
    }
    if (kind === "plant") {
      part(0xe6d9c2, 0, 0.23, 0, 0.27, 0.46, 0.27, round);
      part(walnut, 0, 0.47, 0, 0.24, 0.025, 0.24, round);
      for (let k = 0; k < 12; k++) {
        const a = k * 2.4;
        add(
          [0x4b6646, 0x789052, 0x385437][k % 3],
          x + 0.16 * Math.cos(a),
          0.68 + 0.035 * k,
          z - 0.16 * Math.sin(a),
          0.105,
          0.35,
          0.12,
          leaf,
          a,
          -0.95 + k * 0.055,
        );
      }
    } else if (kind === "storage") {
      part(walnut, 0, 0.45, 0, 3.98, 0.9, 0.75);
      for (let k = 0; k < 8; k++)
        part(oak, k * 0.5 - 1.75, 0.44, -0.39, 0.488, 0.86, 0.05);
      part(ash, 0, 0.92, 0, 4, 0.055, 0.83);
    } else if (kind === "lounge") {
      part(0x9f917e, 0, 0.03, 0, 3.95, 0.05, 2.95);
      for (const s of [-1, 1]) {
        part(0xc79a70, 0, 0.23, s * 1, 2.9, 0.35, 0.79);
        part(0xd2af8a, 0, 0.56, s * 1.32, 2.9, 0.5, 0.18);
        for (let k = -1; k <= 1; k++)
          part(0xe4c29d, k * 0.91, 0.44, s * 0.91, 0.89, 0.105, 0.61);
      }
      for (const s of [-1, 1]) {
        part(iron, s * 0.59, 0.22, 0, 0.19, 0.36, 0.19, round);
        part(ash, s * 0.59, 0.41, 0, 0.45, 0.07, 0.45, round);
      }
    } else {
      const desk = kind === "desk",
        depth = desk ? 0.96 : 1.34;
      part(desk ? ash : oak, 0, 0.53, 0, w - 0.12, 0.09, depth);
      for (const s of [-1, 1]) {
        part(walnut, s * (w / 2 - 0.32), 0.25, 0, 0.11, 0.5, depth - 0.16);
        for (let k = -1; k <= 1; k++) {
          const a = k * (desk ? 0.92 : 1.18);
          chair(a, s * (desk ? 0.74 : 1), s);
          if (desk) {
            part(iron, a, 0.68, s * 0.08, 0.07, 0.23, 0.06);
            part(0x28373e, a, 0.86, s * 0.08, 0.55, 0.33, 0.056);
            part(0x59686a, a, 0.59, s * 0.32, 0.38, 0.026, 0.14);
          }
        }
      }
    }
  }
  for (const { geo, c, matrices } of batches.values()) {
    const glass = c === "glass";
    const m = new T.MeshStandardMaterial(
      glass
        ? {
            color: 0x92b7bd,
            transparent: true,
            opacity: 0.26,
            depthWrite: false,
          }
        : { color: c },
    );
    const obj = new T.InstancedMesh(geo, m, matrices.length);
    matrices.forEach((matrix, i) => obj.setMatrixAt(i, matrix));
    obj.castShadow = !glass;
    obj.receiveShadow = true;
    group.add(obj);
    resources.push(m, obj);
  }
  group.dispose = () => resources.forEach((r) => r.dispose());
  return group;
}
