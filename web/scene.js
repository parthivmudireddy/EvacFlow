import { architecture } from "./architecture.js";
import * as T from "./vendor/three.module.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
const views = new Map();
let plan = false;
const box = new T.BoxGeometry(1, 1, 1),
  head = new T.SphereGeometry(0.13, 12, 8),
  body = new T.CapsuleGeometry(0.13, 0.25, 4, 8);
const materials = new Map();
function mat(c) {
  if (!materials.has(c))
    materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  return materials.get(c);
}
function mesh(g, c, x, y, z, sx = 1, sy = 1, sz = 1) {
  let m = new T.Mesh(g, mat(c));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function create(canvas) {
  let r = new T.WebGLRenderer({ canvas, antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  let scene = new T.Scene();
  scene.background = new T.Color(0xf2e7d9);
  let camera = new T.OrthographicCamera(-16, 16, 12, -12, 0.1, 200);
  camera.position.set(...(plan ? [0, 44, 0.001] : [19, 36, 34]));
  let controls = new OrbitControls(camera, canvas);
  controls.enableRotate = !plan;
  controls.minZoom = 0.45;
  controls.maxZoom = 5;
  controls.enableDamping = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minDistance = 8;
  controls.maxDistance = 100;
  scene.add(new T.HemisphereLight(0xfffcf6, 0xb3ada4, 1.87));
  let sun = new T.DirectionalLight(0xfff3e0, 1.85);
  sun.position.set(-18, 30, -11);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    far: 90,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const ground = new T.Mesh(
    new T.PlaneGeometry(150, 150),
    new T.ShadowMaterial({ opacity: 0.2 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.37;
  ground.receiveShadow = true;
  scene.add(ground);
  let world = new T.Group();
  scene.add(world);
  let v = {
    r,
    scene,
    camera,
    controls,
    world,
    agents: new Map(),

    key: "",
  };
  views.set(canvas, v);
  let down;
  canvas.addEventListener(
    "pointerdown",
    (e) => (down = [e.clientX, e.clientY]),
  );
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
      return;
    let rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        (-(e.clientY - rect.top) / rect.height) * 2 + 1,
      ),
      camera,
    );
    let hit = ray.intersectObjects([...v.agents.values()], true)[0];
    if (hit) {
      let g = hit.object.parent;
      canvas.dispatchEvent(new CustomEvent("pick", { detail: g.userData.id }));
    }
  });
  controls.addEventListener("change", () => (v.dirty = true));
  return v;
}
function label(text, closed) {
  let c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  let g = c.getContext("2d");
  g.fillStyle = closed ? "#ac3524" : "#176451";
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = "white";
  g.font = "bold 30px sans-serif";
  g.textAlign = "center";
  g.fillText(closed ? text + " ×" : text, 64, 42);
  let tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  let s = new T.Sprite(new T.SpriteMaterial({ map: tex }));
  s.scale.set(1.65, 0.825, 1);
  return s;
}
const pos = (p) => [p[0] - 11.5, p[1] - 7.5];
export function draw(canvas, f, heat, selected, trail, signals = true) {
  let v = views.get(canvas) || create(canvas);
  v.dirty = true;
  let jump =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    (v.tick !== undefined && Math.abs(f.tick - v.tick) !== 1);
  v.tick = f.tick;
  let key = JSON.stringify([
    f.walls,
    f.fixtures,
    f.exits,
    f.blocked,
    f.hazards,
  ]);
  if (key !== v.key) {
    for (let o of v.world.children)
      if (o.isSprite) {
        o.material.map.dispose();
        o.material.dispose();
      }
    v.world.clear();
    v.agents.clear();

    v.key = key;
    v.model?.dispose();
    v.model = architecture(f);
    v.world.add(v.model);
    for (let [list, color] of [
      [f.exits, 0x31c58c],
      [f.blocked, 0xe34c49],
      [f.hazards, 0xe6a14b],
    ])
      for (let p of list) {
        let [x, z] = pos(p);
        v.world.add(mesh(box, color, x, 0.04, z, 0.98, 0.12, 0.98));
      }
    f.exits.forEach((p, i) => {
      let [x, z] = pos(p),
        s = label(
          "E" + (i + 1),
          f.blocked.some((q) => String(q) === String(p)),
        );
      s.position.set(x + (x < 0 ? -1.15 : 1.15), 1.6, z);
      v.world.add(s);
      for (const dz of [-0.43, 0.43])
        v.world.add(mesh(box, 0x777c72, x, 0.78, z + dz, 0.16, 1.56, 0.12));
      v.world.add(mesh(box, 0x777c72, x, 1.55, z, 0.16, 0.13, 0.98));
    });
  }
  v.model.overlay(f, heat);
  if (!v.trail) {
    v.trail = new T.Line(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({ color: 0xe44a00, depthTest: false }),
    );
    v.trail.renderOrder = 9;
    v.scene.add(v.trail);
  }
  v.trail.visible = trail.length > 1;
  if (v.trail.visible) {
    v.trail.geometry.dispose();
    v.trail.geometry = new T.BufferGeometry().setFromPoints(
      trail.map((p) => {
        const [x, z] = pos(p);
        return new T.Vector3(x, 0.17, z);
      }),
    );
  }
  v.selected = selected;
  if (v.ring) v.ring.visible = false;
  let ids = new Set(f.people.map((a) => a.id));
  for (let [id, a] of v.agents)
    if (!ids.has(id)) {
      v.world.remove(a);
      v.agents.delete(id);
    }
  for (let a of f.people) {
    let [x, z] = pos(a.pos),
      g = v.agents.get(a.id);
    if (!g) {
      g = new T.Group();
      g.add(
        mesh(body, 0x274873, 0, 0.53, 0, 1.25, 0.91, 0.82),
        mesh(head, 0x2a2626, 0, 0.89, 0),
        mesh(box, 0x272925, -0.08, 0.18, 0, 0.1, 0.36, 0.13),
        mesh(box, 0x272925, 0.08, 0.18, 0, 0.1, 0.36, 0.13),
      );
      for (const side of [-1, 1])
        g.add(mesh(body, 0x1d384a, side * 0.174, 0.55, 0, 0.36, 0.73, 0.37));
      g.rotation.y = a.id * 2.4;
      g.position.set(x, 0, z);
      v.world.add(g);
      v.agents.set(a.id, g);
    }
    let focus = a.id === selected;
    const kind = a.decision.split(" ")[0];
    const color = signals ? ({Waiting:0xc58a26, Contested:0xc53b43, Unreachable:0x8c45a6, Moved:0x176b75}[kind] ?? 0x274873) : 0x274873;
    g.children[0].material = mat(focus ? 0xff6000 : color);
    g.children[1].material = mat(focus ? 0xff6000 : 0x2a2626);
    if (!v.ring) {
      v.ring = new T.Mesh(
        new T.RingGeometry(0.3, 0.43, 32),
        new T.MeshBasicMaterial({ color: 0xff5900, depthTest: false }),
      );
      v.ring.rotation.x = -Math.PI / 2;
      v.ring.visible = false;
      v.ring.renderOrder = 10;
      v.scene.add(v.ring);
    }
    g.userData.id = a.id;
    g.userData.cell = a.pos;
    g.userData.target = new T.Vector3(x, 0, z);
    if (jump) g.position.copy(g.userData.target);
  }
}
export function resetCamera() {
  setPlan(plan);
}
export function setPlan(p) {
  plan = p;
  for (let v of views.values()) {
    v.camera.position.set(...(p ? [0, 44, 0.001] : [19, 36, 34]));
    v.camera.zoom = 1;
    v.w = 0;
    v.controls.target.set(0, 0, 0);
    v.controls.enableRotate = !p;
    v.controls.update();
  }
}

function animate() {
  requestAnimationFrame(animate);
  for (let [c, v] of views) {
    let w = c.clientWidth,
      h = c.clientHeight;
    if (!w || !h) continue;
    if (v.w !== w || v.h !== h) {
      v.w = w;
      v.h = h;
      v.r.setSize(w, h, false);
      const span = Math.max(plan ? 15 : 16, ((plan ? 10 : 11) * w) / h);
      Object.assign(v.camera, {
        left: -span,
        right: span,
        top: (span * h) / w,
        bottom: (-span * h) / w,
      });
      v.camera.updateProjectionMatrix();
      v.dirty = true;
    }
    if (!v.dirty) continue;
    v.dirty = false;
    for (let a of v.agents.values()) {
      const goal = a.userData.target;
      if (a.position.distanceTo(goal) > 0.02) {
        a.rotation.y = Math.atan2(goal.x - a.position.x, goal.z - a.position.z);
        const stride =
          Math.sin(Math.min(1, a.position.distanceTo(goal)) * Math.PI) * 0.62;
        a.children[2].rotation.x = a.children[5].rotation.x = stride;
        a.children[3].rotation.x = a.children[4].rotation.x = -stride;
        a.position.lerp(goal, 0.38);
        v.dirty = true;
      } else {
        a.position.copy(goal);
        for (let i = 2; i < 6; i++) a.children[i].rotation.x = 0;
      }
      if (a.userData.id === v.selected) {
        v.ring.visible = true;
        v.ring.position.copy(a.position);
        v.ring.position.y = 0.15;
      }
    }
    v.r.render(v.scene, v.camera);
  }
}
animate();
