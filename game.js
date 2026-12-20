/* 江苏航空职业技术学院 · 3D 校园漫游模拟器 v5
   Three.js r128 · 单文件逻辑 · 双击 index.html 即可游玩
   v5：低多边形明亮画风 / 天穹星空日月 / 任务打卡系统 / 小地图+大地图 / 新生手册 / 自动巡游 / 音效 / 慢跑学生 */
(function () {
'use strict';

window.addEventListener('error', function (e) {
  var d = document.getElementById('err');
  if (d) {
    d.style.display = 'block';
    var msg = (e.message || (e.error && e.error.message) || 'error') + ' @' + (e.filename || '') + ':' + e.lineno;
    if (e.error && e.error.stack) msg += '\n' + e.error.stack.split('\n').slice(0, 4).join('\n');
    d.textContent += msg + '\n';
  }
});

// ============================== 工具 ==============================
var lerp = function (a, b, t) { return a + (b - a) * t; };
var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
var rnd = function (a, b) { return a + Math.random() * (b - a); };
var dist2 = function (x1, z1, x2, z2) { var dx = x1 - x2, dz = z1 - z2; return Math.sqrt(dx * dx + dz * dz); };

// ============================== 渲染器 / 场景 ==============================
var scene = new THREE.Scene();
var renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;   // 性能：阴影贴图按需刷新（每 N 帧一次）
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);

var camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1600);
camera.rotation.order = 'YXZ';
scene.add(camera);

window.addEventListener('resize', function () {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================== 全局时钟 ==============================
var clock = { minute: 600, day: 1, speed: 4 };
var DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
var dtGame = 0;

// ============================== 程序纹理 ==============================
function ctex(w, h, draw, rx, ry) {
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx || 1, ry || 1);
  t.anisotropy = 4;
  return t;
}
function noise(ctx, w, h, n, alpha, dark) {
  for (var i = 0; i < n; i++) {
    var v = Math.random();
    ctx.fillStyle = dark ? 'rgba(0,0,0,' + (alpha * v) + ')' : 'rgba(255,255,255,' + (alpha * v) + ')';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
function facadeTex() {
  return ctex(128, 128, function (ctx, w, h) {
    // 砖红墙面 + 砖缝
    ctx.fillStyle = '#b9563a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,235,215,0.16)';
    for (var by = 0; by < h; by += 8) ctx.fillRect(0, by, w, 1);
    noise(ctx, w, h, 260, 0.07, true);
    // 米白壁柱
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, 14, h); ctx.fillRect(w - 14, 0, 14, h);
    // 窗：米白窗套 + 青蓝玻璃
    var gx = 24, gw = w - 48, gy = 14, gh = h - 40;
    ctx.fillStyle = '#f5eee0'; ctx.fillRect(gx - 5, gy - 5, gw + 10, gh + 10);
    var grad = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
    grad.addColorStop(0, '#5fb2d4'); grad.addColorStop(0.5, '#2f7596'); grad.addColorStop(0.52, '#8fd0e8'); grad.addColorStop(1, '#2a6a8a');
    ctx.fillStyle = grad; ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = '#f5eee0'; ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, gw, gh);
    ctx.beginPath();
    ctx.moveTo(gx + gw / 2, gy); ctx.lineTo(gx + gw / 2, gy + gh);
    ctx.moveTo(gx, gy + gh * 0.5); ctx.lineTo(gx + gw, gy + gh * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#f5eee0'; ctx.fillRect(18, gy + gh + 4, w - 36, 6);
  });
}
function roofTex() {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#3f444c'; ctx.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, y + 3, w, 2);
      for (var x = 0; x < w; x += 16) ctx.fillStyle = 'rgba(0,0,0,0.22)', ctx.fillRect(x, y, 2, 16);
    }
    noise(ctx, w, h, 400, 0.08, true);
  }, 4, 4);
}
function paveTex() {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#dcccaa'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 420, 0.05, true);
    ctx.strokeStyle = 'rgba(150,130,95,0.55)'; ctx.lineWidth = 2;
    for (var i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, i * 32); ctx.lineTo(w, i * 32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, h); ctx.stroke();
    }
  }, 24, 24);
}
function roadTex() {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#63666d'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 900, 0.12, true);
    noise(ctx, w, h, 300, 0.05, false);
  }, 8, 40);
}
function snowTex() {
  return ctex(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#e9eef5'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 1400, 0.05, true);
    noise(ctx, w, h, 900, 0.5, false);
    for (var i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(180,200,225,0.12)';
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, rnd(6, 22), rnd(4, 12), 0, 0, 7); ctx.fill();
    }
  }, 30, 30);
}
function grassTex() {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#74c25c'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 700, 0.08, true);
    noise(ctx, w, h, 500, 0.07, false);
  }, 46, 46);
}
function trackTex() {
  return ctex(64, 256, function (ctx, w, h) {
    ctx.fillStyle = '#c0493d'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 500, 0.1, true);
    ctx.fillStyle = '#f2f2f2';
    for (var i = 0; i < 6; i++) ctx.fillRect(4 + i * 10, 0, 2, h);
  }, 1, 6);
}
function waterTex() {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#3f83b4'; ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < 40; i++) {
      ctx.strokeStyle = 'rgba(190,230,250,' + rnd(0.08, 0.28) + ')';
      ctx.lineWidth = rnd(1, 2.4);
      var y = Math.random() * h;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (var x = 0; x < w; x += 8) ctx.lineTo(x, y + Math.sin(x / 10 + i) * 2);
      ctx.stroke();
    }
  }, 4, 4);
}
function bookshelfTex() {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#5a4632'; ctx.fillRect(0, 0, w, h);
    var cols = ['#a33', '#3a6', '#36a', '#da3', '#a6a', '#d80', '#4aa', '#c55'];
    for (var s = 0; s < 4; s++) {
      var y = s * 32;
      ctx.fillStyle = '#3e2f20'; ctx.fillRect(0, y + 26, w, 6);
      for (var x = 2; x < w - 4; x += 7) {
        ctx.fillStyle = cols[(Math.random() * cols.length) | 0];
        ctx.fillRect(x, y + 2 + Math.random() * 4, 5, 24 - Math.random() * 4);
      }
    }
  }, 3, 1);
}
function blackboardTex() {
  return ctex(512, 128, function (ctx, w, h) {
    ctx.fillStyle = '#20402e'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 8; ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(230,240,230,0.85)';
    ctx.font = '20px "Microsoft YaHei",sans-serif';
    ctx.fillText('飞机机电设备维修 · 第3章 液压系统', 24, 40);
    ctx.font = '16px "Microsoft YaHei",sans-serif';
    ctx.fillText('P = F / A      Q = A · v      帕斯卡原理', 24, 76);
    ctx.strokeStyle = 'rgba(230,240,230,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(300, 90); ctx.lineTo(470, 90); ctx.lineTo(470, 50); ctx.stroke();
  });
}

// ============================== 材质 ==============================
function mat(color, opt) { opt = opt || {}; return new THREE.MeshLambertMaterial({ color: color, emissive: opt.emissive || 0x000000, transparent: !!opt.transparent, opacity: opt.opacity === undefined ? 1 : opt.opacity, depthWrite: opt.depthWrite !== false, map: opt.map || null }); }
var facadeT = facadeTex();
var MAT = {
  snow: mat(0xffffff, { map: snowTex() }), grass: mat(0xffffff, { map: grassTex() }),
  road: mat(0xffffff, { map: roadTex() }), path: mat(0xffffff, { map: paveTex() }),
  wall: mat(0xb9563a), wallLight: mat(0xf0e7d4), trim: mat(0xe6dcc6),
  roof: mat(0xffffff, { map: roofTex() }), roofSolid: mat(0x3a4048),
  glass: mat(0x2f7896), glassLit: mat(0xffcc7a, { emissive: 0xff9f3a }),
  tree: mat(0x4fae4f), tree2: mat(0x66c257), tree3: mat(0x3f9a4a), treeSnow: mat(0xf0f4f8), trunk: mat(0x7a5636),
  water: mat(0xffffff, { map: waterTex() }),
  snowRoof: mat(0xeef2f7), white: mat(0xf5f3ee), blue: mat(0x2e5ca0), gray: mat(0x8b8f96), red: mat(0xc23a2e),
  track: mat(0xffffff, { map: trackTex() }),
  skin: mat(0xe8bfa0), pants: mat(0x2e3138), hair: mat(0x1b1c20),
  male: mat(0x3b5a8a), female: mat(0xc48398),
  glow: mat(0xffc98a, { emissive: 0xffa040 }),
  bulb: new THREE.MeshBasicMaterial({ color: 0x6a5a38 }),
  black: mat(0x2b2e33), seat: mat(0x6a5a48), counter: mat(0xc4bcaa),
  bedFrame: mat(0x8a6a4a), blanket: mat(0x9fb7d9), blanketP: mat(0xd9a7b8), pillow: mat(0xf0f0f0),
  batavia: mat(0x1a2e4a), flag: mat(0xd03a3a),
  bookshelf: mat(0xffffff, { map: bookshelfTex() }), blackboard: mat(0xffffff, { map: blackboardTex() }),
  benchWood: mat(0x9a7248), metal: mat(0x3c4148), bush: mat(0x58b04a), flower: mat(0xe8577a),
  curb: mat(0xcdc6b4), bag: mat(0x2c2f3a)
};

// ============================== 光照与昼夜 ==============================
var sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -300; sun.shadow.camera.right = 300;
sun.shadow.camera.top = 300; sun.shadow.camera.bottom = -300;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 900;
sun.shadow.bias = -0.0006;
scene.add(sun); scene.add(sun.target);
var moon = new THREE.DirectionalLight(0x8fa8e0, 0);
scene.add(moon); scene.add(moon.target);
var ambient = new THREE.AmbientLight(0x8899bb, 0.4); scene.add(ambient);
var hemi = new THREE.HemisphereLight(0xbfd4ee, 0x8f9fb0, 0.35); scene.add(hemi);

var SKY_KEYS = [
  [0, 0x101a30], [5.3, 0x2c3a5c], [6.4, 0x8a94b4], [7.5, 0xaebfda], [12, 0xbfd2e8],
  [16.5, 0xc8bbaa], [17.6, 0xd88e68], [18.6, 0x5c4a62], [19.5, 0x182338], [24, 0x101a30]
];
var ZENITH_KEYS = [
  [0, 0x04070f], [4.8, 0x081226], [5.8, 0x16244d], [6.8, 0x2f4d86], [8.0, 0x3a6bb4], [12, 0x3d76c8],
  [16.2, 0x4470b6], [17.4, 0x3c4d8c], [18.4, 0x232a58], [19.4, 0x0b1226], [24, 0x04070f]
];
function colorAt(keys, h) {
  for (var i = 0; i < keys.length - 1; i++) {
    var a = keys[i], b = keys[i + 1];
    if (h >= a[0] && h <= b[0]) {
      var t = (h - a[0]) / (b[0] - a[0]);
      return new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), t);
    }
  }
  return new THREE.Color(keys[keys.length - 1][1]);
}
scene.fog = new THREE.Fog(0x8a9ab8, 110, 560);

// —— 光晕贴图（径向渐变） ——
function radialTex(inner, mid, outer) {
  return ctex(128, 128, function (ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, outer || 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}
var glowTexWarm = radialTex('rgba(255,255,255,1)', 'rgba(255,214,140,0.5)');
var flakeTex = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)');

// —— 天空穹顶（渐变 shader） ——
var skyUni = { top: { value: new THREE.Color(0x3d76c8) }, bot: { value: new THREE.Color(0xbfd2e8) } };
var skyDome = new THREE.Mesh(new THREE.SphereGeometry(740, 24, 14), new THREE.ShaderMaterial({
  uniforms: skyUni, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h = normalize(vP).y; float k = pow(clamp(h * 1.25 + 0.06, 0.0, 1.0), 0.62); gl_FragColor = vec4(mix(bot, top, k), 1.0); }'
}));
skyDome.frustumCulled = false; skyDome.renderOrder = -10; scene.add(skyDome);

// —— 星空 ——
var starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
var starGeo = new THREE.BufferGeometry();
(function () {
  var p = [];
  for (var i = 0; i < 560; i++) {
    var th = Math.random() * Math.PI * 2, y = 0.05 + Math.random() * 0.95, r = Math.sqrt(1 - y * y);
    p.push(Math.cos(th) * r * 700, y * 700, Math.sin(th) * r * 700);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
})();
var stars = new THREE.Points(starGeo, starMat); stars.frustumCulled = false; stars.renderOrder = -9; scene.add(stars);

// —— 太阳 / 月亮 ——
var sunDisc = new THREE.Mesh(new THREE.CircleGeometry(17, 24), new THREE.MeshBasicMaterial({ color: 0xfff3d4, fog: false, depthWrite: false, transparent: true }));
sunDisc.renderOrder = -8; scene.add(sunDisc);
var sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexWarm, color: 0xffb45c, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
sunHalo.renderOrder = -8; scene.add(sunHalo);
var moonDisc = new THREE.Mesh(new THREE.CircleGeometry(13, 24), new THREE.MeshBasicMaterial({ color: 0xedf2ff, fog: false, depthWrite: false, transparent: true }));
moonDisc.renderOrder = -8; scene.add(moonDisc);
var moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexWarm, color: 0x9fb8ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
moonHalo.scale.set(120, 120, 1); moonHalo.renderOrder = -8; scene.add(moonHalo);

// —— 路灯 / 门厅暖光晕（夜间点亮） ——
var lampGlowMat = new THREE.SpriteMaterial({ map: glowTexWarm, color: 0xffbe6a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
function addLampGlow(x, y, z, s) {
  var sp = new THREE.Sprite(lampGlowMat);
  sp.position.set(x, y, z); sp.scale.set(s, s, 1); scene.add(sp);
}

// —— 低多边形云朵 ——
var clouds = [];
(function () {
  var cm = new THREE.MeshBasicMaterial({ color: 0xf7fbff });
  for (var i = 0; i < 7; i++) {
    var g = new THREE.Group();
    var n = 3 + (i % 3);
    for (var k = 0; k < n; k++) {
      var s = rnd(9, 16);
      var m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), cm);
      m.position.set((k - n / 2) * s * 1.25 + rnd(-3, 3), rnd(-2, 2), rnd(-5, 5));
      m.scale.set(1.25, 0.58, 1.0);
      g.add(m);
    }
    g.position.set(rnd(-380, 380), rnd(95, 135), rnd(-260, 380));
    scene.add(g); clouds.push(g);
  }
})();
function updateClouds(dt) {
  for (var i = 0; i < clouds.length; i++) {
    clouds[i].position.x += dt * (1.6 + i * 0.25);
    if (clouds[i].position.x > 460) clouds[i].position.x = -460;
  }
}

var _v3 = new THREE.Vector3();
function updateDayNight() {
  var h = clock.minute / 60;
  var hor = colorAt(SKY_KEYS, h), zen = colorAt(ZENITH_KEYS, h);
  skyUni.top.value.copy(zen); skyUni.bot.value.copy(hor);
  scene.background = hor;
  scene.fog.color.copy(hor).lerp(new THREE.Color(0x8a9ab8), 0.35);
  var dayAmt = clamp((h - 5.6) / 1.4, 0, 1) * clamp((19.4 - h) / 1.4, 0, 1);
  var dayP = clamp((h - 6) / 12, 0, 1);
  var elev = Math.sin(dayP * Math.PI);
  var ang = lerp(20, 160, dayP) * Math.PI / 180;
  var er = elev * Math.PI / 2;
  var R = 420;
  sun.position.set(Math.cos(ang) * Math.cos(er) * R, Math.sin(er) * R, Math.sin(ang) * Math.cos(er) * R);
  moon.position.set(-sun.position.x, sun.position.y > 0 ? -Math.abs(sun.position.y) - 30 : 250, -sun.position.z);
  sun.intensity = dayAmt * lerp(0.55, 0.76, elev);
  sun.color.setHex(lerp(0xff7a3c, 0xfff2e0, clamp(elev * 1.6, 0, 1)) | 0);
  moon.intensity = (1 - dayAmt) * 0.3;
  ambient.intensity = lerp(0.22, 0.30, dayAmt);
  hemi.intensity = lerp(0.14, 0.22, dayAmt);
  hemi.color.copy(hor).lerp(new THREE.Color(0x6a7a9a), 0.4);
  var night = 1 - dayAmt;
  // 灯光开启程度：日落后渐亮，清晨渐灭
  var lampN = clamp(Math.max(clamp((h - 17.1) / 1.0, 0, 1), clamp((6.6 - h) / 1.1, 0, 1)), 0, 1);
  var lit = Math.max(night, lampN);
  MAT.bulb.color.setRGB(lerp(0.35, 1.0, night), lerp(0.30, 0.82, night), lerp(0.22, 0.5, night));
  MAT.glow.emissive.setRGB(lerp(0.1, 1.0, lit), lerp(0.08, 0.62, lit), lerp(0.06, 0.3, lit));
  MAT.glassLit.emissive.setRGB(lerp(0.05, 0.9, lit), lerp(0.04, 0.55, lit), lerp(0.03, 0.25, lit));
  lampGlowMat.opacity = lampN * 0.9;
  clouds.forEach(function (c) { c.visible = dayAmt > 0.15; });

  // 天穹、星空、日月跟随相机
  var cp = camera.position;
  skyDome.position.set(cp.x, 0, cp.z);
  stars.position.set(cp.x, 0, cp.z);
  starMat.opacity = clamp(night * 1.4 - 0.15, 0, 0.95);
  stars.visible = starMat.opacity > 0.02;
  _v3.copy(sun.position).normalize();
  var sunUp = _v3.y > -0.08;
  sunDisc.visible = sunHalo.visible = sunUp;
  if (sunUp) {
    sunDisc.position.set(cp.x + _v3.x * 700, cp.y + _v3.y * 700, cp.z + _v3.z * 700);
    sunDisc.lookAt(cp);
    sunDisc.material.opacity = clamp((_v3.y + 0.08) * 6, 0, 1) * lerp(0.5, 1.0, clamp(elev * 2, 0, 1));
    sunHalo.position.copy(sunDisc.position); sunHalo.position.y += 2;
    var hs = lerp(330, 170, clamp(elev * 1.6, 0, 1));
    sunHalo.scale.set(hs, hs, 1);
    sunHalo.material.opacity = clamp((_v3.y + 0.08) * 5, 0, 1) * lerp(0.95, 0.55, clamp(elev * 1.6, 0, 1));
    sunHalo.material.color.setHex(lerp(0xff8a3c, 0xffcf86, clamp(elev * 1.5, 0, 1)) | 0);
  }
  _v3.copy(moon.position).normalize();
  var moonUp = _v3.y > 0.02 && night > 0.15;
  moonDisc.visible = moonHalo.visible = moonUp;
  if (moonUp) {
    moonDisc.position.set(cp.x + _v3.x * 690, cp.y + _v3.y * 690, cp.z + _v3.z * 690);
    moonDisc.lookAt(cp);
    moonDisc.material.opacity = clamp(night * 1.6 - 0.2, 0, 1);
    moonHalo.position.copy(moonDisc.position);
    moonHalo.material.opacity = clamp(night * 1.4 - 0.1, 0, 1) * 0.4;
  }
}

// ============================== 几何工具 ==============================
function add(parent, geo, matName, x, y, z, ry, shadow) {
  var m = new THREE.Mesh(geo, MAT[matName] || matName);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}
function box(parent, w, h, d, matName, x, y, z, ry) { return add(parent, new THREE.BoxGeometry(w, h, d), matName, x, y, z, ry); }
function cyl(parent, rt, rb, h, matName, x, y, z, seg) { return add(parent, new THREE.CylinderGeometry(rt, rb, h, seg || 12), matName, x, y, z); }
function sph(parent, r, matName, x, y, z) { return add(parent, new THREE.SphereGeometry(r, 10, 8), matName, x, y, z); }
// 带正脊的中式大挑檐屋顶：四坡坡面 + 正脊 + 翘角 + 檐口板 + 雪层
function hipRoof(parent, w, d, rise, y, ov) {
  ov = ov || 2.8;
  var hw = w / 2 + ov, hd = d / 2 + ov;
  var rl = Math.max(0.6, w - d) + 1.4;
  if (rl > hw * 2 - 1.5) rl = Math.max(0.6, hw * 2 - 1.5);
  var rx = rl / 2;
  var FL = [-hw, 0, hd], FR = [hw, 0, hd], BR = [hw, 0, -hd], BL = [-hw, 0, -hd];
  var RL = [-rx, rise, 0], RR = [rx, rise, 0];
  var pos = [];
  function tri(a, b, c) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
  tri(FL, FR, RR); tri(FL, RR, RL);   // 前坡
  tri(BR, BL, RL); tri(BR, RL, RR);   // 后坡
  tri(BL, FL, RL);                     // 左坡
  tri(FR, BR, RR);                     // 右坡
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  var uv = [];
  for (var i = 0; i < pos.length; i += 3) uv.push(pos[i] / 9, (pos[i + 2] + pos[i + 1] * 1.6) / 9);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  var roof = new THREE.Mesh(geo, MAT.roof);
  roof.position.y = y; roof.castShadow = true; roof.receiveShadow = true;
  parent.add(roof);
  // 檐口板 + 檐下枋
  box(parent, w + ov * 2 + 0.7, 0.34, d + ov * 2 + 0.7, 'roofSolid', 0, y - 0.04, 0);
  box(parent, w + 1.3, 0.42, d + 1.3, 'trim', 0, y - 0.46, 0);
  // 正脊 + 脊端鸱吻
  box(parent, rl + 1.5, 0.5, 0.62, 'roofSolid', 0, y + rise + 0.1, 0);
  box(parent, 0.75, 0.95, 0.75, 'roofSolid', -(rl / 2 + 0.95), y + rise + 0.32, 0);
  box(parent, 0.75, 0.95, 0.75, 'roofSolid', (rl / 2 + 0.95), y + rise + 0.32, 0);
  // 四角翘角
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (s) {
    var cg = new THREE.Group();
    cg.position.set(s[0] * (hw - 0.25), y + 0.1, s[1] * (hd - 0.25));
    cg.rotation.y = -Math.atan2(s[1], s[0]);
    parent.add(cg);
    var cb = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.5), MAT.roofSolid);
    cb.position.set(0.7, 0.38, 0); cb.rotation.z = 0.62; cb.castShadow = true;
    cg.add(cb);
  });
  // 屋顶积雪（可随雪景开关）
  var sgeo = geo.clone();
  sgeo.scale(0.965, 1.03, 0.965);
  sgeo.translate(0, 0.17, 0);
  var snow = new THREE.Mesh(sgeo, MAT.snowRoof);
  snow.position.y = y; snow.receiveShadow = true;
  var sg = new THREE.Group(); parent.add(sg); sg.add(snow);
  var sr = new THREE.Mesh(new THREE.BoxGeometry(rl + 1.5, 0.2, 0.72), MAT.snowRoof);
  sr.position.set(0, y + rise + 0.44, 0); sg.add(sr);
  window.__snowCaps.push(sg);
  return roof;
}
var world = new THREE.Group(); scene.add(world);
window.__snowCaps = window.__snowCaps || [];

// ============================== 地面 / 道路 / 湖 ==============================
(function () {
  var ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), MAT.grass);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  world.add(ground); window.__ground = ground;

  box(world, 14, 0.12, 520, 'road', 0, 0.06, -10);
  box(world, 420, 0.12, 12, 'road', 0, 0.06, -60);
  box(world, 420, 0.12, 12, 'road', 0, 0.06, 90);
  box(world, 130, 0.1, 130, 'path', 0, 0.05, -80);
  box(world, 90, 0.1, 60, 'path', 0, 0.05, -180);
  [[-90, 0, 6, 120], [90, 40, 6, 80], [-150, 60, 6, 60], [60, 150, 6, 80], [100, -40, 6, 70]].forEach(function (p) {
    box(world, p[2], 0.1, p[3], 'path', p[0], 0.05, p[1]);
  });
  [-7.3, 7.3].forEach(function (x) { box(world, 0.3, 0.22, 520, 'curb', x, 0.11, 0); });
  for (var z = -240; z < 250; z += 8) box(world, 0.25, 0.02, 3, 'curb', 0, 0.13, z);
  [-200, -40].forEach(function (zc) {
    for (var i = -5; i <= 5; i++) box(world, 0.7, 0.03, 3.2, 'white', i * 1.2, 0.14, zc);
  });
  // 瑞湖 + 湖岸
  box(world, 92, 1, 112, 'water', 60, -0.4, 150);
  box(world, 1, 0.8, 112, 'trim', 14.5, 0.4, 150);
  box(world, 1, 0.8, 112, 'trim', 105.5, 0.4, 150);
  // 环湖步道
  box(world, 2.4, 0.08, 116, 'path', 11.6, 0.05, 150);
  box(world, 2.4, 0.08, 116, 'path', 108.4, 0.05, 150);
  // 石拱桥 + 栏杆立柱
  box(world, 7, 0.2, 30, 'path', 60, 0.2, 150);
  box(world, 7, 0.16, 6, 'path', 60, 0.1, 134, 0.2);
  box(world, 7, 0.16, 6, 'path', 60, 0.3, 166, -0.2);
  for (var bz = 136; bz <= 164; bz += 4) {
    cyl(world, 0.08, 0.08, 0.9, 'trim', 56.6, 0.75, bz, 6);
    cyl(world, 0.08, 0.08, 0.9, 'trim', 63.4, 0.75, bz, 6);
  }
  box(world, 0.15, 0.12, 30, 'trim', 56.6, 1.2, 150);
  box(world, 0.15, 0.12, 30, 'trim', 63.4, 1.2, 150);
  // 湖心亭（重檐六角）
  cyl(world, 3.6, 3.6, 0.35, 'path', 60, 0.18, 150, 20);
  cyl(world, 4.2, 4.2, 0.18, 'trim', 60, 0.05, 150, 20);
  for (var a = 0; a < 6; a++) {
    var ang = a * Math.PI / 3;
    cyl(world, 0.18, 0.2, 3.2, 'red', 60 + 3 * Math.cos(ang), 1.78, 150 + 3 * Math.sin(ang), 10);
  }
  add(world, new THREE.ConeGeometry(4.6, 1.9, 6), 'roofSolid', 60, 4.35, 150);
  add(world, new THREE.ConeGeometry(4.7, 0.7, 6), 'snowRoof', 60, 4.95, 150);
  add(world, new THREE.ConeGeometry(2.6, 1.2, 6), 'roofSolid', 60, 5.7, 150);
  sph(world, 0.25, 'glow', 60, 6.5, 150);
})();

// ============================== 绿化（低多边形明亮树 + 花卉） ==============================
var treeCaps = [];
function makePine(x, z, s) {
  var g = new THREE.Group(); g.position.set(x, 0, z);
  var h = 2.2 * s;
  cyl(g, 0.15 * s, 0.22 * s, h, 'trunk', 0, h / 2, 0, 8);
  for (var t = 0; t < 4; t++) {
    var rr = (1.7 - t * 0.34) * s;
    var yy = h + t * 0.95 * s;
    add(g, new THREE.ConeGeometry(rr, 2.0 * s, 10), 'tree3', 0, yy + 0.7 * s, 0);
    var cap = add(g, new THREE.ConeGeometry(rr * 0.95, 1.3 * s, 10), 'treeSnow', 0, yy + 1.05 * s, 0);
    treeCaps.push(cap);
  }
  world.add(g);
}
function makeTree(x, z, s, tone) {
  var g = new THREE.Group(); g.position.set(x, 0, z);
  var h = 2.6 * s;
  cyl(g, 0.16 * s, 0.28 * s, h, 'trunk', 0, h / 2, 0, 7);
  for (var b = 0; b < 3; b++) {
    var ang = b * 2.1 + x * 0.1;
    var br = cyl(g, 0.05 * s, 0.09 * s, 1.5 * s, 'trunk', Math.cos(ang) * 0.55 * s, h + 0.45 * s, Math.sin(ang) * 0.55 * s, 5);
    br.rotation.z = Math.cos(ang) * 0.55; br.rotation.x = -Math.sin(ang) * 0.55;
  }
  var mats = [MAT.tree, MAT.tree2, MAT.tree3];
  var m0 = mats[Math.abs(tone) % 3], m1 = mats[Math.abs(tone + 1) % 3];
  var c1 = add(g, new THREE.IcosahedronGeometry(1.75 * s, 1), m0, 0, h + 1.35 * s, 0); c1.scale.set(1.15, 0.82, 1.15); c1.rotation.y = tone;
  var c2 = add(g, new THREE.IcosahedronGeometry(1.25 * s, 1), m1, 1.15 * s, h + 0.85 * s, 0.35 * s); c2.scale.set(1.1, 0.8, 1.1);
  var c3 = add(g, new THREE.IcosahedronGeometry(1.15 * s, 1), m1, -1.05 * s, h + 0.9 * s, -0.4 * s); c3.scale.set(1.05, 0.78, 1.05);
  var c4 = add(g, new THREE.IcosahedronGeometry(1.0 * s, 1), m0, 0.1 * s, h + 2.15 * s, -0.3 * s); c4.scale.set(1.0, 0.76, 1.0);
  world.add(g);
}
function bush(x, z, s) {
  var b = sph(world, s, 'bush', x, s * 0.7, z); b.scale.y = 0.8;
  var cap = sph(world, s * 0.9, 'treeSnow', x, s * 1.15, z); cap.scale.y = 0.5; treeCaps.push(cap);
}
function hedge(x, z, len, ry) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; world.add(g);
  box(g, len, 0.7, 0.8, 'bush', 0, 0.45, 0);
  var cap = box(g, len, 0.2, 0.85, 'treeSnow', 0, 0.85, 0); treeCaps.push(cap);
}
function blockedSpot(x, z) {
  if (x > 12 && x < 108 && z > 92 && z < 208) return true;            // 瑞湖
  if (x > 55 && x < 145 && z > -100 && z < 32) return true;           // 运动场 + 看台
  if (x > -50 && x < 50 && z > 150 && z < 190) return true;           // 图文信息中心
  if (x > -130 && x < -50 && z > -14 && z < 14) return true;          // 教学楼
  if (x > -122 && x < -58 && z > -94 && z < -66) return true;         // 第二教学楼
  if (x > -170 && x < -130 && z > 29 && z < 51) return true;          // 女生宿舍
  if (x > -170 && x < -130 && z > 84 && z < 106) return true;         // 男生宿舍
  if (x > 61 && x < 119 && z > 22 && z < 58) return true;             // 学生食堂
  if (x > 157 && x < 213 && z > -56 && z < -24) return true;          // 实训中心
  if (x > 165 && x < 205 && z > 15 && z < 45) return true;            // 机库
  if (x > -78 && x < -46 && z > -205 && z < -163) return true;        // 停车场
  if (Math.abs(x) < 10) return true;                                   // 南北主干道
  if (Math.abs(z + 60) < 8 || Math.abs(z - 90) < 8) return true;      // 东西大道
  if (Math.abs(x) > 280 || Math.abs(z) > 280) return true;
  return false;
}
(function () {
  for (var i = -7; i <= 7; i++) {
    if (i === 0) continue; // 中轴线主干道不种树
    [[24, 9, 1.05, 1.4], [-72, 4, 1.0, 1.3], [102, 2, 1.05, 1.35]].forEach(function (row) {
      var tx = i * 16 + rnd(-2, 2), tz = row[0] + rnd(-2, 2);
      if (!blockedSpot(tx, tz)) makeTree(tx, tz, rnd(row[2], row[3]), i + row[1]);
    });
  }
  [-22, 22].forEach(function (x) {
    for (var z = 60; z <= 140; z += 20) { var px = x + rnd(-3, 3); if (!blockedSpot(px, z)) makePine(px, z, rnd(1.2, 1.55)); }
  });
  for (i = 0; i < 46; i++) {
    var ax = rnd(-172, -58), az = rnd(-165, -100); if (!blockedSpot(ax, az)) makeTree(ax, az, rnd(0.85, 1.25), i);
    var bx = rnd(70, 152), bz = rnd(-165, -95); if (!blockedSpot(bx, bz)) makePine(bx, bz, rnd(0.8, 1.2));
    var cx2 = rnd(16, 104), cz2 = rnd(172, 212); if (!blockedSpot(cx2, cz2)) makeTree(cx2, cz2, rnd(0.8, 1.15), i + 1);
    var dx2 = rnd(-176, -125), dz2 = rnd(112, 190); if (!blockedSpot(dx2, dz2)) makeTree(dx2, dz2, rnd(0.9, 1.3), i + 2);
    var ex = rnd(118, 175), ez = rnd(74, 135); if (!blockedSpot(ex, ez)) makeTree(ex, ez, rnd(0.85, 1.2), i);
    var fx2 = rnd(140, 260), fz2 = rnd(-150, -80); if (!blockedSpot(fx2, fz2)) makeTree(fx2, fz2, rnd(0.9, 1.3), i + 1);
    var gx2 = rnd(146, 250), gz2 = rnd(40, 180); if (!blockedSpot(gx2, gz2)) makeTree(gx2, gz2, rnd(0.85, 1.25), i);
  }
  for (i = 0; i < 20; i++) bush(rnd(-60, 60), rnd(-150, -100), rnd(0.5, 0.9));
  [-18, 18].forEach(function (x) { for (var z = 70; z < 140; z += 14) { if (!blockedSpot(x, z)) hedge(x, z, 10, Math.PI / 2); } });
  [[-40, -70], [40, -70], [-40, -100], [40, -100]].forEach(function (p) {
    cyl(world, 2.2, 2.4, 0.6, 'trim', p[0], 0.3, p[1], 16);
    cyl(world, 2.0, 2.0, 0.3, 'bush', p[0], 0.65, p[1], 16);
  });
  // 花坛 & 路边花带（InstancedMesh，颜色成片）
  var fMats = [
    new THREE.MeshLambertMaterial({ color: 0xff6f9a }), new THREE.MeshLambertMaterial({ color: 0xffd24a }),
    new THREE.MeshLambertMaterial({ color: 0xff8a4a }), new THREE.MeshLambertMaterial({ color: 0xffffff })
  ];
  var fGeo = new THREE.IcosahedronGeometry(0.15, 0);
  var spots = [];
  for (var z2 = -204; z2 <= 196; z2 += 2.1) {
    if (Math.abs(z2) < 11 || Math.abs(z2 + 60) < 8 || Math.abs(z2 - 90) < 8) continue;   // 路口留空
    if (Math.abs(z2 - 24) < 2.2 || Math.abs(z2 + 72) < 2.2 || Math.abs(z2 - 102) < 2.2) continue; // 树干留空
    spots.push([-8.2 + rnd(-0.4, 0.4), z2 + rnd(-0.7, 0.7)]);
    spots.push([8.2 + rnd(-0.4, 0.4), z2 + rnd(-0.7, 0.7)]);
  }
  [[-40, -70], [40, -70], [-40, -100], [40, -100]].forEach(function (p) {
    for (var k = 0; k < 18; k++) { var a = k / 18 * Math.PI * 2; spots.push([p[0] + Math.cos(a) * 2.9, p[1] + Math.sin(a) * 2.9]); }
  });
  for (var z3 = 100; z3 <= 200; z3 += 2.3) { spots.push([12.6 + rnd(-0.5, 0.5), z3]); spots.push([107.4 + rnd(-0.5, 0.5), z3]); }
  for (var k2 = 0; k2 < 40; k2++) spots.push([rnd(-70, 70), rnd(-150, -145)]);
  var per = Math.ceil(spots.length / 4);
  fMats.forEach(function (m, mi) {
    var im = new THREE.InstancedMesh(fGeo, m, per);
    var dummy = new THREE.Object3D();
    for (var i2 = 0; i2 < per; i2++) {
      var sp = spots[mi * per + i2];
      if (!sp) { dummy.position.set(0, -50, 0); dummy.scale.set(0.001, 0.001, 0.001); }
      else {
        var sc = rnd(0.8, 1.55);
        dummy.position.set(sp[0], 0.4 + rnd(0, 0.12), sp[1]);
        dummy.scale.set(sc, sc * 0.85, sc); dummy.rotation.set(0, rnd(0, 3), 0);
      }
      dummy.updateMatrix(); im.setMatrixAt(i2, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    world.add(im);
  });
})();

// ============================== 街道家具 ==============================
function bench(x, z, ry) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; world.add(g);
  [-0.7, 0.7].forEach(function (cx) {
    box(g, 0.08, 0.45, 0.5, 'metal', cx, 0.22, 0);
    box(g, 0.08, 0.5, 0.08, 'metal', cx, 0.7, -0.22);
  });
  for (var s = 0; s < 4; s++) box(g, 1.8, 0.05, 0.11, 'benchWood', 0, 0.46, -0.2 + s * 0.13);
  for (s = 0; s < 3; s++) box(g, 1.8, 0.11, 0.05, 'benchWood', 0, 0.62 + s * 0.13, -0.24);
}
function trashBin(x, z) {
  cyl(world, 0.28, 0.24, 0.8, 'bush', x, 0.4, z, 12);
  cyl(world, 0.3, 0.3, 0.1, 'metal', x, 0.85, z, 12);
  box(world, 0.3, 0.12, 0.05, 'black', x, 0.66, z + 0.25);
}
function noticeBoard(x, z, ry, text) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; world.add(g);
  [-1.2, 1.2].forEach(function (cx) { cyl(g, 0.08, 0.08, 2.6, 'metal', cx, 1.3, 0, 8); });
  box(g, 2.9, 1.6, 0.15, 'metal', 0, 1.7, 0);
  var geo = new THREE.PlaneGeometry(2.7, 1.4);
  var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: signTexture(text || '校园公告栏', 512, 256, '#ffe9b0', '#1d2f4f') }));
  m.position.set(0, 1.7, 0.09); g.add(m);
  box(g, 3.1, 0.2, 0.5, 'roofSolid', 0, 2.6, 0);
}
function bikeShelter(x, z) {
  var g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  box(g, 12, 0.15, 4, 'roofSolid', 0, 2.4, 0);
  box(g, 12, 0.1, 4, 'snowRoof', 0, 2.55, 0);
  [-5.5, 0, 5.5].forEach(function (cx) {
    cyl(g, 0.08, 0.08, 2.4, 'metal', cx, 1.2, -1.6, 8);
    cyl(g, 0.08, 0.08, 2.4, 'metal', cx, 1.2, 1.6, 8);
  });
  for (var i = 0; i < 8; i++) {
    var bx = -4.5 + i * 1.3;
    add(g, new THREE.TorusGeometry(0.32, 0.04, 6, 12), 'black', bx, 0.34, -0.4);
    add(g, new THREE.TorusGeometry(0.32, 0.04, 6, 12), 'black', bx, 0.34, 0.5);
    box(g, 0.05, 0.05, 1.0, 'metal', bx, 0.6, 0.05);
    box(g, 0.05, 0.4, 0.05, 'metal', bx, 0.8, 0.5);
    box(g, 0.3, 0.05, 0.08, 'black', bx, 1.0, 0.5);
  }
}
(function () {
  for (var z = -180; z <= 180; z += 40) { bench(-11, z, Math.PI / 2); trashBin(-11, z + 4); }
  [[30, 120], [-30, 120], [80, 60], [-120, 60]].forEach(function (p) { bench(p[0], p[1], 0); trashBin(p[0] + 3, p[1]); });
  noticeBoard(-16, -150, 0.4, '江苏航院 · 厚德尚能 笃学敏行');
  noticeBoard(16, -150, -0.4, '欢迎光临 3D 校园');
  bikeShelter(-70, 30); bikeShelter(-120, -20);
  for (var z2 = -200; z2 < 200; z2 += 60) cyl(world, 0.5, 0.5, 0.03, 'metal', 3, 0.14, z2, 16);
  for (var y = -204; y <= 204; y += 34) {
    [-9, 9].forEach(function (x) {
      var g = new THREE.Group(); g.position.set(x, 0, y);
      cyl(g, 0.09, 0.12, 5.2, 'metal', 0, 2.6, 0, 8);
      cyl(g, 0.2, 0.2, 0.3, 'metal', 0, 0.15, 0, 8);
      box(g, 1.2, 0.4, 0.5, 'metal', 0, 5.1, 0);
      box(g, 1.1, 0.1, 0.42, 'bulb', 0, 4.88, 0);
      world.add(g);
      addLampGlow(x, 4.72, y, 6.5);
    });
  }
  [[-40, -60], [40, -60], [-40, -110], [40, -110], [-30, -170], [30, -170], [30, 118], [-30, 118]].forEach(function (p) {
    var g = new THREE.Group(); g.position.set(p[0], 0, p[1]);
    cyl(g, 0.09, 0.09, 3.6, 'metal', 0, 1.8, 0, 8);
    box(g, 1.3, 0.5, 0.6, 'metal', 0, 3.5, 0);
    box(g, 1.2, 0.1, 0.5, 'bulb', 0, 3.24, 0);
    world.add(g);
    addLampGlow(p[0], 3.08, p[1], 6.5);
  });
})();

// ============================== 波音 737 实训机 ==============================
(function () {
  var g = new THREE.Group(); g.position.set(0, 0, -118); g.rotation.y = 0.55; world.add(g);
  var CY = 3.9;
  var fus = add(g, new THREE.CylinderGeometry(2.0, 2.0, 28, 24), 'white', 0, CY, 0); fus.rotation.x = Math.PI / 2;
  var nose = add(g, new THREE.ConeGeometry(2.0, 4.4, 24), 'white', 0, CY, 14 + 2.2); nose.rotation.x = Math.PI / 2;
  var tail = add(g, new THREE.CylinderGeometry(2.0, 0.42, 5.6, 24), 'batavia', 0, CY, -(14 + 2.8)); tail.rotation.x = Math.PI / 2;
  box(g, 1.5, 0.7, 26, 'gray', 0, CY - 1.65, 1);
  var wing = box(g, 28, 0.34, 5.8, 'white', 0, CY - 0.5, -1.4); wing.rotation.x = 0.07;
  [-14.2, 14.2].forEach(function (wx) {
    var wl = box(g, 0.24, 1.7, 1.1, 'batavia', wx, CY + 0.15, -1.6); wl.rotation.z = wx > 0 ? -0.22 : 0.22;
  });
  box(g, 11, 0.28, 2.8, 'white', 0, CY + 0.4, -16.8);
  var finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(-4.4, 0); finShape.lineTo(-5.6, 4.9); finShape.lineTo(-4.0, 4.9); finShape.closePath();
  var finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.36, bevelEnabled: false });
  finGeo.translate(0, 0, -0.18);
  var fin = new THREE.Mesh(finGeo, MAT.batavia);
  fin.rotation.y = -Math.PI / 2;
  fin.position.set(0, CY + 1.25, -12.4);
  fin.castShadow = true; g.add(fin);
  box(g, 0.4, 0.5, 3.0, 'white', 0, CY + 3.6, -15.6);
  [-4.7, 4.7].forEach(function (ex) {
    var e = cyl(g, 0.95, 0.95, 3.6, 'white', ex, CY - 1.2, 2.9, 18); e.rotation.x = Math.PI / 2;
    var ring = cyl(g, 0.98, 0.98, 0.55, 'red', ex, CY - 1.2, 4.35, 18); ring.rotation.x = Math.PI / 2;
    var intake = cyl(g, 0.8, 0.8, 0.12, 'black', ex, CY - 1.2, 4.65, 18); intake.rotation.x = Math.PI / 2;
    var exh = cyl(g, 0.55, 0.78, 0.9, 'gray', ex, CY - 1.2, 0.65, 14); exh.rotation.x = Math.PI / 2;
    box(g, 0.5, 0.95, 2.2, 'white', ex, CY - 0.3, 2.7);
  });
  [[0, 11.8, 1.6], [-2.35, -1.6, 2.0], [2.35, -1.6, 2.0]].forEach(function (l) {
    cyl(g, 0.11, 0.11, l[2], 'gray', l[0], l[2] / 2 + 0.4, l[1], 8);
    var w = cyl(g, 0.42, 0.42, 0.38, 'black', l[0], 0.42, l[1], 12); w.rotation.z = Math.PI / 2;
  });
  for (var i = 0; i < 15; i++) {
    box(g, 0.06, 0.42, 0.38, 'glass', 1.98, CY + 0.5, 12 - i * 1.8);
    box(g, 0.06, 0.42, 0.38, 'glass', -1.98, CY + 0.5, 12 - i * 1.8);
  }
  [-1, 1].forEach(function (sx) {
    var wd = box(g, 0.06, 0.85, 1.1, 'glass', sx * 1.25, CY + 0.85, 15.0);
    wd.rotation.y = sx * 0.5;
  });
  [-1, 1].forEach(function (sx) { box(g, 0.05, 1.6, 0.9, 'gray', sx * 2.01, CY + 0.2, 9.4); });
  var tmMat = new THREE.MeshBasicMaterial({ map: signTexture('BATAVIA AIR', 512, 96, '#1a2e4a', 'rgba(0,0,0,0)'), transparent: true });
  var tm1 = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), tmMat);
  tm1.position.set(2.03, CY + 0.1, 4.5); tm1.rotation.y = Math.PI / 2; g.add(tm1);
  var tm2 = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), tmMat);
  tm2.position.set(-2.03, CY + 0.1, 4.5); tm2.rotation.y = -Math.PI / 2; g.add(tm2);
  [-0.6, 0.6].forEach(function (lx) {
    var st = box(g, 0.12, 0.12, 4.2, 'bulb', 3.0 + lx, 2.0, 14.5); st.rotation.x = -0.55;
  });
  // 机坪 + 围栏
  box(world, 50, 0.08, 50, 'path', 0, 0.04, -118);
  for (var f = -24; f <= 24; f += 4) cyl(world, 0.05, 0.05, 1.2, 'metal', f, 0.6, -93, 6);
  box(world, 50, 0.05, 0.05, 'metal', 0, 1.1, -93);
})();

// ============================== 运动场 ==============================
(function () {
  box(world, 70, 0.2, 100, 'tree2', 100, 0.1, -40);
  for (var i = 0; i < 10; i++) box(world, 70, 0.02, 5, i % 2 ? 'tree2' : 'tree', 100, 0.21, -85 + i * 10);
  box(world, 74, 0.16, 4, 'track', 100, 0.2, 10);
  box(world, 74, 0.16, 4, 'track', 100, 0.2, -90);
  box(world, 4, 0.16, 92, 'track', 137, 0.2, -40);
  box(world, 4, 0.16, 92, 'track', 63, 0.2, -40);
  box(world, 70, 0.02, 0.15, 'white', 100, 0.22, -40);
  var ring = add(world, new THREE.TorusGeometry(6, 0.08, 6, 32), 'white', 100, 0.23, -40); ring.rotation.x = -Math.PI / 2;
  [-84, 4].forEach(function (gz) {
    box(world, 0.12, 2.2, 0.12, 'white', 92, 1.1, gz); box(world, 0.12, 2.2, 0.12, 'white', 108, 1.1, gz);
    box(world, 16, 0.12, 0.12, 'white', 100, 2.2, gz);
    box(world, 16, 0.06, 0.06, 'white', 100, 0.3, gz + (gz < 0 ? -1.4 : 1.4));
  });
  for (var s = 0; s < 6; s++) {
    box(world, 60, 0.5, 2.2, 'trim', 100, 0.3 + s * 0.55, 14 + s * 2.0);
    box(world, 60, 0.12, 2.0, 'blue', 100, 0.58 + s * 0.55, 14 + s * 2.0);
  }
  box(world, 62, 0.3, 14, 'roofSolid', 100, 6.2, 19);
  box(world, 62, 0.25, 14, 'snowRoof', 100, 6.45, 19);
  [-28, 0, 28].forEach(function (dx) { cyl(world, 0.18, 0.18, 6, 'metal', 100 + dx, 3, 24, 8); });
  box(world, 60, 0.08, 0.08, 'metal', 100, 4.4, 24);
  [70, 130].forEach(function (bx) {
    cyl(world, 0.12, 0.12, 3.4, 'metal', bx, 1.7, -40, 8);
    box(world, 1.6, 1.0, 0.1, 'white', bx, 3.2, -40);
    var rim = add(world, new THREE.TorusGeometry(0.3, 0.03, 6, 14), 'red', bx, 2.9, -39.5); rim.rotation.x = Math.PI / 2;
  });
})();

// ============================== 篮球场 ==============================
(function () {
  function court(cx, cz) {
    box(world, 15, 0.06, 26, 'blue', cx, 0.12, cz);
    box(world, 13.6, 0.065, 24.6, 'tree2', cx, 0.125, cz);
    box(world, 13.6, 0.07, 0.12, 'white', cx, 0.13, cz);
    var c = add(world, new THREE.TorusGeometry(1.7, 0.05, 6, 24), 'white', cx, 0.135, cz); c.rotation.x = -Math.PI / 2;
    [1, -1].forEach(function (s) {
      box(world, 3.6, 0.07, 4.6, 'white', cx, 0.131, cz + s * 10.2);
      box(world, 3.2, 0.075, 4.2, 'red', cx, 0.132, cz + s * 10.2);
      cyl(world, 0.09, 0.11, 3.3, 'metal', cx, 1.65, cz + s * 12.9, 8);
      box(world, 1.6, 1.0, 0.08, 'white', cx, 3.4, cz + s * 12.3);
      var rim = add(world, new THREE.TorusGeometry(0.28, 0.035, 6, 14), 'red', cx, 3.08, cz + s * 11.95); rim.rotation.x = Math.PI / 2;
      box(world, 0.09, 0.09, 0.4, 'red', cx, 3.08, cz + s * 12.14);
    });
  }
  court(34, -38); court(52, -38);
  [[24.5, -24], [61.5, -24], [24.5, -52], [61.5, -52]].forEach(function (p) {
    cyl(world, 0.1, 0.13, 5.2, 'metal', p[0], 2.6, p[1], 8);
    box(world, 0.9, 0.16, 0.5, 'gray', p[0], 5.15, p[1]);
    addLampGlow(p[0], 4.95, p[1], 3.8);
  });
  bench(30, -53.5, 0); bench(43, -53.5, 0); bench(55, -53.5, 0);
})();

// ============================== 文字贴图 / 校门 ==============================
function signTexture(text, w, h, color, bg) {
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var ctx = c.getContext('2d');
  if (bg !== 'rgba(0,0,0,0)') { ctx.fillStyle = bg || 'rgba(20,26,44,0.9)'; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = color || '#ffd27a';
  var size = Math.floor(h * 0.52);
  ctx.font = 'bold ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif';
  while (ctx.measureText(text).width > w * 0.92 && size > 10) { size -= 2; ctx.font = 'bold ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif'; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
  var t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
  return t;
}
function billboard(text, x, y, z, w, h, color, bg) {
  var geo = new THREE.PlaneGeometry(w, h);
  var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: signTexture(text, 512, 128, color, bg), transparent: true, depthWrite: false }));
  m.position.set(x, y, z); m.rotation.y = Math.PI; world.add(m);
  return m;
}
(function () {
  // 校名石碑墙（左侧）+ 门柱 + 横梁 + 可通行开口（x -2 .. 20）
  box(world, 22, 3.2, 1.4, 'trim', -15, 1.6, -226);
  box(world, 23, 0.3, 1.8, 'roofSolid', -15, 3.35, -226);
  box(world, 23, 0.15, 1.8, 'snowRoof', -15, 3.55, -226);
  billboard('江苏航空职业技术学院', -15, 1.7, -226.86, 20.4, 2.4, '#d8b45a', 'rgba(0,0,0,0)');
  var badge = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), new THREE.MeshBasicMaterial({ color: 0x2e5ca0 }));
  badge.position.set(-24.2, 1.7, -226.9); badge.rotation.y = Math.PI; world.add(badge);
  // 门柱与横梁
  [-4, 22].forEach(function (gx) {
    box(world, 3.2, 6.8, 3.2, 'wallLight', gx, 3.4, -224);
    box(world, 3.5, 0.35, 3.5, 'trim', gx, 6.95, -224);
    box(world, 3.6, 0.16, 3.6, 'snowRoof', gx, 7.2, -224);
  });
  box(world, 29.2, 0.8, 2.0, 'roofSolid', 9, 6.6, -224);
  box(world, 29.2, 0.3, 2.0, 'snowRoof', 9, 7.05, -224);
  billboard('江苏航空职业技术学院', 9, 6.56, -225.08, 22, 1.5, '#f6efdc', '#16294d');
  // 栏杆（石碑前）
  for (var g = -25; g <= -5; g += 2) box(world, 0.1, 1.4, 0.1, 'metal', g, 0.7, -222);
  box(world, 21, 0.08, 0.08, 'metal', -15, 1.3, -222);
  // 旗杆
  cyl(world, 0.12, 0.16, 16, 'gray', 0, 8, -140, 10);
  cyl(world, 1.2, 1.4, 0.6, 'trim', 0, 0.3, -140, 16);
  window.__flag = box(world, 2.6, 1.6, 0.08, 'flag', 1.4, 14.4, -140);
})();

// ============================== 校园氛围：横幅 / 校训石 / 停车场 / 围墙 / 远山 ==============================
window.__banners = [];
(function () {
  // 横幅
  function banner(text, x, y, z, w, h, bg, fg) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, 1024, 128, fg || '#fff6da', bg || '#c62a20'), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = Math.PI; world.add(m); window.__banners.push(m); return m;
  }
  cyl(world, 0.12, 0.14, 7.4, 'metal', -8.8, 3.7, -168, 8);
  cyl(world, 0.12, 0.14, 7.4, 'metal', 8.8, 3.7, -168, 8);
  banner('热烈欢迎 2026 级新同学 · 厚德尚能 笃学敏行', 0, 6.3, -168, 17, 1.5);
  cyl(world, 0.12, 0.14, 7.4, 'metal', -8.8, 3.7, 58, 8);
  cyl(world, 0.12, 0.14, 7.4, 'metal', 8.8, 3.7, 58, 8);
  banner('产教融合 · 航空报国 · 技能成才', 0, 6.3, 58, 15.5, 1.4, '#1f4f96', '#fff6da');
  // 校训石
  var rock = add(world, new THREE.DodecahedronGeometry(1.5, 1), 'gray', -15, 0.95, -198); rock.scale.set(1.9, 1.05, 0.85); rock.rotation.y = 0.3;
  box(world, 6.4, 0.4, 2.4, 'trim', -15, 0.2, -198, 0.3);
  var st = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.82), new THREE.MeshBasicMaterial({ map: signTexture('厚德尚能 · 笃学敏行', 512, 96, '#a3221c', 'rgba(0,0,0,0)'), transparent: true }));
  st.position.set(-15.1, 1.08, -199.35); st.rotation.y = Math.PI; st.rotation.x = 0; world.add(st);

  // 停车场（校门西侧）
  box(world, 28, 0.1, 36, 'road', -62, 0.05, -184);
  for (var k = 0; k < 6; k++) {
    box(world, 0.14, 0.03, 5.2, 'white', -73 + k * 4.4, 0.12, -195);
    box(world, 0.14, 0.03, 5.2, 'white', -73 + k * 4.4, 0.12, -178);
  }
  function car(x, z, ry, col) {
    var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; world.add(g);
    var cm = new THREE.MeshLambertMaterial({ color: col });
    box(g, 4.2, 0.62, 1.8, cm, 0, 0.62, 0);
    box(g, 2.3, 0.56, 1.68, 'glass', -0.1, 1.18, 0);
    box(g, 2.0, 0.14, 1.72, cm, -0.1, 1.5, 0);
    [[-1.35, 0.86], [-1.35, -0.86], [1.35, 0.86], [1.35, -0.86]].forEach(function (w) {
      var wh = cyl(g, 0.34, 0.34, 0.24, 'black', w[0], 0.34, w[1], 12); wh.rotation.x = Math.PI / 2;
    });
    box(g, 0.08, 0.16, 0.34, 'white', 2.12, 0.62, 0.55);
    box(g, 0.08, 0.16, 0.34, 'white', 2.12, 0.62, -0.55);
    box(g, 0.08, 0.16, 0.34, 'red', -2.12, 0.62, 0.55);
    box(g, 0.08, 0.16, 0.34, 'red', -2.12, 0.62, -0.55);
  }
  var carCols = [0xf2f2f2, 0x3d63a8, 0xd8d8d8, 0xc23a2e, 0x2e3138, 0xf0c24a, 0x7fa7c9, 0xe8e8e8, 0x4a8a6a, 0xb0b4ba];
  var ci = 0;
  for (k = 0; k < 5; k++) {
    if (k !== 2) car(-73 + 2.2 + k * 4.4, -193, Math.PI / 2, carCols[ci++ % carCols.length]);
    if (k !== 0 && k !== 4) car(-73 + 2.2 + k * 4.4, -180, -Math.PI / 2, carCols[ci++ % carCols.length]);
  }

  // 围墙（校园四界）
  function wall(w, d, x, z) {
    box(world, w, 2.2, d, 'wallLight', x, 1.1, z);
    box(world, w, 0.16, d + 0.2, 'roofSolid', x, 2.26, z);
  }
  wall(576, 0.8, 0, -286); wall(576, 0.8, 0, 286);
  wall(0.8, 572, -288, 0); wall(0.8, 572, 288, 0);

  // 远山（圌山）+ 报恩塔
  var hillMat = new THREE.MeshLambertMaterial({ color: 0x6f8f9e });
  var hills = [[-170, 420, 130, 62], [-30, 450, 165, 88], [130, 430, 140, 72], [260, 410, 110, 52], [-300, 400, 120, 58]];
  hills.forEach(function (hh) { add(world, new THREE.ConeGeometry(hh[2], hh[3], 9), hillMat, hh[0], hh[3] / 2 - 2, hh[1]); });
  // 报恩塔（主峰顶）
  for (var t = 0; t < 5; t++) {
    cyl(world, 5.4 - t * 0.62, 5.8 - t * 0.62, 3.6, 'wallLight', -30, 84 + t * 5.2, 450, 8);
    add(world, new THREE.ConeGeometry(8.2 - t * 0.8, 1.8, 8), 'roofSolid', -30, 84 + t * 5.2 + 2.5, 450);
  }
  add(world, new THREE.ConeGeometry(1.6, 4, 6), 'roofSolid', -30, 112, 450);
})();

// ============================== 建筑与室内 ==============================
var colliders = [];
var interiorColliders = {};
var BUILDINGS = [
  { id: 'library', name: '图文信息中心', x: 0, z: 170, w: 52, d: 26, h: 38, tower: true },
  { id: 'lib_west', name: '图文信息中心西翼', x: -40, z: 168, w: 26, d: 22, h: 13, noDoor: true },
  { id: 'lib_east', name: '图文信息中心东翼', x: 40, z: 168, w: 26, d: 22, h: 13, noDoor: true },
  { id: 'teach', name: '教学楼', x: -90, z: 0, w: 74, d: 22, h: 19 },
  { id: 'teach2', name: '第二教学楼', x: -90, z: -80, w: 54, d: 20, h: 15 },
  { id: 'dorm_m', name: '男生宿舍', x: -150, z: 95, w: 34, d: 16, h: 21 },
  { id: 'dorm_f', name: '女生宿舍', x: -150, z: 40, w: 34, d: 16, h: 21 },
  { id: 'cafe', name: '学生食堂', x: 90, z: 40, w: 52, d: 30, h: 10, hall: true },
  { id: 'train', name: '实训中心', x: 185, z: -40, w: 50, d: 26, h: 12, hall: true },
  { id: 'hangar', name: '机库', x: 185, z: 30, w: 34, d: 24, h: 12, hall: true }
];
var DOORS = {
  library: { out: [0, 157.3], inn: [0, 159.8] },
  teach: { out: [-90, -11.3], inn: [-90, -8.2] },
  teach2: { out: [-90, -90.3], inn: [-90, -88.2] },
  dorm_m: { out: [-150, 86.3], inn: [-150, 89.8] },
  dorm_f: { out: [-150, 31.3], inn: [-150, 34.8] },
  cafe: { out: [90, 25.3], inn: [90, 28.8] },
  train: { out: [185, -53.3], inn: [185, -51.3] },
  hangar: { out: [185, 16.7], inn: [185, 18.7] }
};
var INT_Y = -45, INT_H = 5.5, INT_CEIL = INT_Y + INT_H;

function interiorRoom(id, x0, x1, z0, z1) {
  var g = new THREE.Group(); world.add(g);
  box(g, (x1 - x0) + 1, 0.2, (z1 - z0) + 1, 'path', (x0 + x1) / 2, INT_Y - 0.1, (z0 + z1) / 2);
  box(g, 0.5, INT_H, (z1 - z0), 'wallLight', x0 - 0.5, INT_Y + INT_H / 2, (z0 + z1) / 2);
  box(g, 0.5, INT_H, (z1 - z0), 'wallLight', x1 + 0.5, INT_Y + INT_H / 2, (z0 + z1) / 2);
  box(g, (x1 - x0), INT_H, 0.5, 'wallLight', (x0 + x1) / 2, INT_Y + INT_H / 2, z0 - 0.5);
  box(g, (x1 - x0), INT_H, 0.5, 'wallLight', (x0 + x1) / 2, INT_Y + INT_H / 2, z1 + 0.5);
  box(g, (x1 - x0) + 1, 0.4, (z1 - z0) + 1, 'trim', (x0 + x1) / 2, INT_CEIL + 0.2, (z0 + z1) / 2);
  for (var lx = x0 + 6; lx < x1; lx += 10) box(g, 2.2, 0.1, 0.5, 'glow', lx, INT_CEIL - 0.15, (z0 + z1) / 2).castShadow = false;
  interiorColliders[id] = [
    { x0: x0, x1: x1, z0: z0, z1: z0 + 0.4 }, { x0: x0, x1: x1, z0: z1 - 0.4, z1: z1 },
    { x0: x0, x1: x0 + 0.4, z0: z0, z1: z1 }, { x0: x1 - 0.4, x1: x1, z0: z0, z1: z1 }
  ];
  var pl = new THREE.PointLight(0xffe8c8, 1.9, 60, 1.25);
  pl.position.set((x0 + x1) / 2, INT_Y + INT_H - 1, (z0 + z1) / 2);
  world.add(pl);
  return g;
}

function facadeWindows(g, b, floors, lit) {
  var cols = Math.max(2, Math.round(b.w / 4.5));
  var frontTex = facadeT.clone(); frontTex.needsUpdate = true; frontTex.repeat.set(cols, floors);
  var m = new THREE.MeshLambertMaterial({ map: frontTex });
  var front = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), m);
  front.position.set(0, b.h / 2 + 0.6, -b.d / 2 - 0.02); front.rotation.y = Math.PI;
  front.receiveShadow = true; g.add(front);
  var back = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), m);
  back.position.set(0, b.h / 2 + 0.6, b.d / 2 + 0.02); back.receiveShadow = true; g.add(back);
  var sideTex = facadeT.clone(); sideTex.needsUpdate = true; sideTex.repeat.set(Math.max(2, Math.round(b.d / 4.5)), floors);
  var sm = new THREE.MeshLambertMaterial({ map: sideTex });
  [-1, 1].forEach(function (s) {
    var side = new THREE.Mesh(new THREE.PlaneGeometry(b.d, b.h), sm);
    side.position.set(s * (b.w / 2 + 0.02), b.h / 2 + 0.6, 0); side.rotation.y = s * Math.PI / 2;
    side.receiveShadow = true; g.add(side);
  });
  for (var f = 0; f < floors; f++) {
    for (var c = 0; c < cols; c++) {
      if (Math.random() < (lit ? 0.4 : 0.24)) {
        var wx = -b.w / 2 + (b.w / cols) * (c + 0.5);
        var wy = 2.4 + f * (b.h / floors) + 0.6;
        box(g, b.w / cols * 0.5, b.h / floors - 2.0, 0.1, 'glassLit', wx, wy + (b.h / floors - 2.0) / 2 - 0.5, -b.d / 2 - 0.06).castShadow = false;
      }
    }
  }
}

function buildExterior(b) {
  var g = new THREE.Group(); g.position.set(b.x, 0, b.z); world.add(g);
  var floors = Math.max(1, Math.round(b.h / 4.2));
  var fh = b.h / floors;
  // 台基 + 台阶
  box(g, b.w + 3.2, 1.0, b.d + 3.2, 'trim', 0, 0.5, 0);
  box(g, b.w + 1.6, 0.9, b.d + 1.6, 'wallLight', 0, 1.1, 0);
  box(g, 14, 0.25, 3.4, 'trim', 0, 0.125, -b.d / 2 - 3.8);
  box(g, 14, 0.25, 2.6, 'trim', 0, 0.375, -b.d / 2 - 3.3);
  box(g, 14, 0.25, 1.8, 'trim', 0, 0.625, -b.d / 2 - 2.8);
  // 主体
  box(g, b.w, b.h, b.d, 'wall', 0, b.h / 2 + 0.6, 0);
  facadeWindows(g, b, floors, b.tower || b.hall);
  // 层间腰线
  for (var f = 1; f < floors; f++) {
    var yy = 0.6 + f * fh;
    box(g, b.w + 0.6, 0.32, 0.5, 'trim', 0, yy, -b.d / 2 - 0.02);
    box(g, b.w + 0.6, 0.32, 0.5, 'trim', 0, yy, b.d / 2 + 0.02);
    box(g, 0.5, 0.32, b.d + 0.6, 'trim', -b.w / 2 - 0.02, yy, 0);
    box(g, 0.5, 0.32, b.d + 0.6, 'trim', b.w / 2 + 0.02, yy, 0);
  }
  // 四角壁柱
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
    box(g, 1.25, b.h + 0.4, 1.25, 'wallLight', s[0] * (b.w / 2 - 0.15), b.h / 2 + 0.6, s[1] * (b.d / 2 - 0.15));
  });
  // 大挑檐屋顶（带雪层）
  var roofY = b.h + 0.6;
  hipRoof(g, b.w, b.d, 3.0, roofY, 2.8);
  if (b.tower) {
    // 中央塔楼（收分）
    var tw = b.w * 0.46, td = b.d * 0.62, th = 6.5;
    box(g, tw, th, td, 'wall', 0, roofY + 5.0, 0);
    box(g, tw + 0.7, 0.42, td + 0.7, 'trim', 0, roofY + 6.9, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
      box(g, 0.9, th, 0.9, 'wallLight', s[0] * (tw / 2 - 0.1), roofY + 5.0, s[1] * (td / 2 - 0.1));
    });
    hipRoof(g, tw, td, 2.6, roofY + 8.2, 2.4);
    billboard('江苏航院', b.x, roofY + 6.2, b.z - td / 2 - 0.25, 15, 2.2, '#f6efdc', '#16294d');
    // 入口门廊（立柱 + 大挑檐 + 台阶）
    box(g, 15, 0.55, 8, 'roofSolid', 0, 5.5, -b.d / 2 - 4);
    box(g, 15.4, 0.3, 8.4, 'snowRoof', 0, 5.88, -b.d / 2 - 4);
    [-5.8, -2, 2, 5.8].forEach(function (cx) {
      cyl(g, 0.42, 0.5, 5.2, 'wallLight', cx, 2.6, -b.d / 2 - 6, 12);
      cyl(g, 0.62, 0.62, 0.35, 'trim', cx, 0.18, -b.d / 2 - 6, 12);
      cyl(g, 0.6, 0.6, 0.3, 'trim', cx, 5.1, -b.d / 2 - 6, 12);
    });
    box(g, 12.4, 3.7, 0.3, 'glassLit', 0, 2.2, -b.d / 2 - 0.16).castShadow = false;
    billboard('图文信息中心', b.x, 4.6, b.z - b.d / 2 - 8.06, 11, 1.35, '#f6efdc', '#16294d');
  } else if (!b.hall) {
    // 普通楼入口门廊
    box(g, 10, 0.45, 5, 'roofSolid', 0, 4.5, -b.d / 2 - 2.5);
    box(g, 10.2, 0.28, 5.2, 'snowRoof', 0, 4.82, -b.d / 2 - 2.5);
    [-3.6, 3.6].forEach(function (cx) {
      cyl(g, 0.3, 0.36, 4.3, 'wallLight', cx, 2.15, -b.d / 2 - 4, 10);
      cyl(g, 0.5, 0.5, 0.28, 'trim', cx, 0.15, -b.d / 2 - 4, 10);
    });
    box(g, 6.2, 3.0, 0.25, 'glass', 0, 1.9, -b.d / 2 - 0.14).castShadow = false;
    billboard(b.name, b.x, 3.55, b.z - b.d / 2 - 5.06, 8, 1.15, '#f6efdc', '#16294d');
  } else {
    billboard(b.name, b.x, 4.3, b.z - b.d / 2 - 0.3, 9, 1.4, '#f6efdc', '#16294d');
  }
  // 背面空调外机
  for (var a = 0; a < Math.floor(b.w / 12); a++) {
    box(g, 1.0, 0.6, 0.5, 'gray', -b.w / 2 + 6 + a * 12, 3.2, b.d / 2 + 0.4);
    box(g, 0.5, 0.4, 0.05, 'metal', -b.w / 2 + 6 + a * 12, 3.2, b.d / 2 + 0.66);
  }
  colliders.push({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 });
}
BUILDINGS.forEach(buildExterior);
colliders.push({ x0: -12, x1: 12, z0: -140, z1: -96 });
colliders.push({ x0: 15, x1: 53, z0: 95, z1: 205 });
colliders.push({ x0: 67, x1: 105, z0: 95, z1: 205 });
colliders.push({ x0: -285, x1: 285, z0: -288, z1: -283 });
colliders.push({ x0: -285, x1: 285, z0: 283, z1: 288 });
colliders.push({ x0: -290, x1: -285, z0: -288, z1: 288 });
colliders.push({ x0: 285, x1: 290, z0: -288, z1: 288 });
colliders.push({ x0: -26, x1: -4, z0: -226.9, z1: -225.1 });     // 校名石碑
colliders.push({ x0: -5.6, x1: -2.4, z0: -225.6, z1: -222.4 });   // 门柱
colliders.push({ x0: 20.4, x1: 23.6, z0: -225.6, z1: -222.4 });
colliders.push({ x0: -76.5, x1: -47.5, z0: -202.5, z1: -165.5 }); // 停车场
colliders.push({ x0: -18.4, x1: -11.6, z0: -200.4, z1: -195.6 }); // 校训石

// 门厅暖光
for (var dk in DOORS) addLampGlow(DOORS[dk].out[0], 3.6, DOORS[dk].out[1] - 1.5, 8);

// —— 建筑悬浮名牌（参考图风格：黄色圆标 + 白色名字） ——
function rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function pillTexture(icon, text, bg, fg, iconBg) {
  var c = document.createElement('canvas'); c.width = 512; c.height = 128;
  var ctx = c.getContext('2d');
  rrPath(ctx, 6, 20, 500, 88, 44);
  ctx.fillStyle = bg || 'rgba(16,24,40,0.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(56, 64, 32, 0, 7); ctx.fillStyle = iconBg || '#ffd24a'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '38px "Segoe UI Emoji","Noto Color Emoji","Apple Color Emoji",sans-serif';
  ctx.fillStyle = '#1c2a44'; ctx.fillText(icon, 56, 68);
  ctx.fillStyle = fg || '#ffffff'; ctx.textAlign = 'left';
  var size = 46; ctx.font = 'bold ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif';
  while (ctx.measureText(text).width > 372 && size > 18) { size -= 2; ctx.font = 'bold ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif'; }
  ctx.fillText(text, 102, 66);
  var t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
  return t;
}
function makeWorldLabel(icon, text, x, y, z, sc) {
  var m = new THREE.SpriteMaterial({ map: pillTexture(icon, text), transparent: true, depthWrite: false });
  var sp = new THREE.Sprite(m);
  sp.position.set(x, y, z); sp.scale.set(sc || 6.4, (sc || 6.4) / 4, 1);
  world.add(sp); return sp;
}
makeWorldLabel('📚', '图文信息中心', 0, 50, 166, 8.6);
makeWorldLabel('🎓', '教学楼', -90, 27, -2, 6.8);
makeWorldLabel('🎓', '第二教学楼', -90, 23, -82, 7.6);
makeWorldLabel('🏠', '男生宿舍', -150, 29, 95, 7.2);
makeWorldLabel('🏠', '女生宿舍', -150, 29, 40, 7.2);
makeWorldLabel('🍚', '学生食堂', 90, 18, 36, 7.0);
makeWorldLabel('🛠️', '实训中心', 185, 20, -42, 7.2);
makeWorldLabel('✈️', '机库', 185, 20, 30, 6.2);
makeWorldLabel('✈️', '波音 737 实训机', 0, 17.5, -118, 9.4);
makeWorldLabel('⛩️', '瑞湖 · 湖心亭', 60, 11, 150, 8.2);
makeWorldLabel('🏃', '运动场', 100, 13, -40, 6.6);
makeWorldLabel('🚪', '南门', 9, 12.5, -224, 6.0);

// ---------- 室内家具 ----------
function desk(g, x, z) {
  box(g, 1.2, 0.08, 0.6, 'benchWood', x, INT_Y + 0.75, z);
  [[-0.5, -0.22], [0.5, -0.22], [-0.5, 0.22], [0.5, 0.22]].forEach(function (l) {
    box(g, 0.05, 0.72, 0.05, 'metal', x + l[0], INT_Y + 0.37, z + l[1]);
  });
  box(g, 0.45, 0.06, 0.45, 'seat', x, INT_Y + 0.45, z - 0.65);
  box(g, 0.45, 0.5, 0.06, 'seat', x, INT_Y + 0.7, z - 0.85);
  [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(function (l) {
    box(g, 0.04, 0.44, 0.04, 'metal', x + l[0], INT_Y + 0.22, z - 0.65 + l[1]);
  });
  box(g, 0.25, 0.05, 0.32, 'blue', x - 0.2, INT_Y + 0.82, z);
  box(g, 0.25, 0.04, 0.32, 'red', x - 0.18, INT_Y + 0.86, z);
}
function bed(g, x, z, pink) {
  box(g, 1.0, 0.3, 2.0, 'bedFrame', x, INT_Y + 0.15, z);
  box(g, 1.0, 0.6, 0.08, 'bedFrame', x, INT_Y + 0.5, z - 1.0);
  box(g, 0.94, 0.12, 1.9, 'pillow', x, INT_Y + 0.36, z);
  box(g, 0.9, 0.16, 1.3, pink ? 'blanketP' : 'blanket', x, INT_Y + 0.42, z + 0.25);
  box(g, 0.7, 0.12, 0.4, 'pillow', x, INT_Y + 0.46, z - 0.7);
}
(function () {
  var g = interiorRoom('library', -21, 21, 158, 180);
  [[-8, 165], [8, 165], [-8, 172], [8, 172], [0, 171]].forEach(function (t) {
    box(g, 2.6, 0.1, 1.2, 'benchWood', t[0], INT_Y + 0.78, t[1]);
    [[-1.1, -0.5], [1.1, -0.5], [-1.1, 0.5], [1.1, 0.5]].forEach(function (l) {
      box(g, 0.08, 0.76, 0.08, 'metal', t[0] + l[0], INT_Y + 0.38, t[1] + l[1]);
    });
    box(g, 0.3, 0.05, 0.4, 'blue', t[0] - 0.5, INT_Y + 0.86, t[1]);
    box(g, 0.3, 0.06, 0.4, 'red', t[0] + 0.4, INT_Y + 0.87, t[1]);
  });
  box(g, 0.8, 4, 18, 'bookshelf', 19, INT_Y + 2, 169);
  box(g, 0.8, 4, 18, 'bookshelf', -19, INT_Y + 2, 169);
  box(g, 5, 1.1, 1.2, 'counter', 0, INT_Y + 0.55, 177);
  // 图书馆标语
  var motto = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.4), new THREE.MeshBasicMaterial({ map: signTexture('先读一本书，再去看世界。', 768, 96, '#3a4048', 'rgba(0,0,0,0)'), transparent: true }));
  motto.position.set(0, INT_Y + 3.3, 179.6); motto.rotation.y = Math.PI; g.add(motto);
})();
(function () {
  var g = interiorRoom('teach', -125, -55, -9, 9);
  box(g, 30, 1.6, 0.2, 'blackboard', -90, INT_Y + 2.7, 8.7);
  box(g, 3, 1.0, 1.2, 'counter', -90, INT_Y + 0.5, 6.5);
  [[-115, -5], [-90, -5], [-65, -5], [-115, -2], [-90, -2], [-65, -2], [-115, 1], [-90, 1], [-65, 1], [-115, 4], [-90, 4], [-65, 4]].forEach(function (t) { desk(g, t[0], t[1]); });
})();
(function () {
  var g = interiorRoom('teach2', -115, -65, -89, -71);
  box(g, 24, 1.5, 0.2, 'blackboard', -90, INT_Y + 2.6, -71.3);
  box(g, 3, 1.0, 1.2, 'counter', -90, INT_Y + 0.5, -73);
  [[-110, -84], [-90, -84], [-70, -84], [-110, -79], [-90, -79], [-70, -79], [-110, -74], [-90, -74], [-70, -74]].forEach(function (t) { desk(g, t[0], t[1]); });
})();
function dormInterior(id, z0, z1) {
  var g = interiorRoom(id, -165, -135, z0, z1);
  var pink = id === 'dorm_f';
  var rooms = [[-158, z0 + 3.3], [-150, z0 + 3.3], [-142, z0 + 3.3]];
  rooms.forEach(function (r) {
    box(g, 0.5, 4, 5, 'wallLight', r[0] + 4.2, INT_Y + 2, r[1]);
    box(g, 0.5, 4, 5, 'wallLight', r[0] - 4.2, INT_Y + 2, r[1]);
    [[-2.0, -1.3], [2.0, -1.3], [-2.0, 1.3], [2.0, 1.3]].forEach(function (b) { bed(g, r[0] + b[0], r[1] + b[1], pink); });
    box(g, 1.2, 0.08, 0.6, 'benchWood', r[0], INT_Y + 0.75, r[1] + 2.0);
    box(g, 0.8, 2.0, 0.6, 'bedFrame', r[0] + 3.4, INT_Y + 1.0, r[1] + 1.5);
  });
  box(g, 6, 1, 0.6, 'counter', -162, INT_Y + 1, z0 + 1.2);
  for (var s = 0; s < 3; s++) {
    cyl(g, 0.25, 0.2, 0.15, 'white', -164 + s * 2, INT_Y + 1.05, z0 + 1.2, 12);
    box(g, 0.5, 0.6, 0.05, 'glass', -164 + s * 2, INT_Y + 2.0, z0 + 0.75);
  }
}
dormInterior('dorm_m', 89, 101);
dormInterior('dorm_f', 34, 46);
(function () {
  var g = interiorRoom('cafe', 66, 114, 27, 53);
  box(g, 40, 1.1, 1.0, 'counter', 90, INT_Y + 1.05, 49.5);
  box(g, 40, 1.4, 0.15, 'wall', 90, INT_Y + 2.4, 49.1);
  for (var w = 0; w < 6; w++) {
    box(g, 3, 0.9, 0.1, 'glass', 74 + w * 6, INT_Y + 1.7, 49.4);
    box(g, 0.8, 0.15, 0.5, 'metal', 74 + w * 6, INT_Y + 1.2, 49.5);
    box(g, 0.7, 0.1, 0.4, w % 2 ? 'flower' : 'bush', 74 + w * 6, INT_Y + 1.28, 49.5);
    var sg = new THREE.PlaneGeometry(3, 0.7);
    var sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: signTexture(['米饭套餐', '面食', '麻辣烫', '盖浇饭', '炸鸡汉堡', '饮品'][w], 256, 64, '#fff', '#a3332c') }));
    sm.position.set(74 + w * 6, INT_Y + 3.4, 49.0); sm.rotation.y = Math.PI; g.add(sm);
  }
  [[78, 36], [90, 36], [102, 36], [78, 41], [90, 41], [102, 41]].forEach(function (t) {
    box(g, 2.2, 0.1, 1.1, 'benchWood', t[0], INT_Y + 0.78, t[1]);
    [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]].forEach(function (l) {
      box(g, 0.07, 0.76, 0.07, 'metal', t[0] + l[0], INT_Y + 0.38, t[1] + l[1]);
    });
    [[-0.7, -0.75], [0.7, -0.75], [-0.7, 0.75], [0.7, 0.75]].forEach(function (c) {
      cyl(g, 0.22, 0.22, 0.5, 'red', t[0] + c[0], INT_Y + 0.25, t[1] + c[1], 10);
    });
    box(g, 0.4, 0.04, 0.3, 'metal', t[0] - 0.3, INT_Y + 0.85, t[1]);
    cyl(g, 0.08, 0.08, 0.12, 'white', t[0] + 0.3, INT_Y + 0.87, t[1], 8);
  });
})();
(function () {
  var g = interiorRoom('train', 163, 207, -50, -30);
  [171, 179, 187].forEach(function (mx) {
    box(g, 3, 1.2, 2, 'gray', mx, INT_Y + 0.6, -35);
    box(g, 1, 0.6, 0.8, 'blue', mx, INT_Y + 1.5, -35);
    cyl(g, 0.3, 0.3, 0.4, 'metal', mx, INT_Y + 1.9, -35, 12);
  });
  box(g, 4, 2.2, 1.4, 'blue', 199, INT_Y + 1.1, -45);
  box(g, 8, 2.4, 0.2, 'trim', 171, INT_Y + 1.6, -30.6);
})();
(function () {
  var g = interiorRoom('hangar', 171, 199, 21, 39);
  box(g, 5, 3, 1.2, 'blue', 185, INT_Y + 1.5, 36);
  var fus = cyl(g, 0.8, 0.8, 8, 'white', 183, INT_Y + 1.6, 30, 16); fus.rotation.x = Math.PI / 2;
  box(g, 12, 0.2, 2, 'white', 183, INT_Y + 1.7, 30);
  box(g, 0.2, 1.6, 1.4, 'red', 183, INT_Y + 2.4, 26);
})();

// ============================== 静态几何合并（性能核心优化：几千个网格 → 几十个 Draw Call） ==============================
window.__mergeStat = { before: 0, after: 0 };
(function () {
  world.updateMatrixWorld(true);
  var dyn = [window.__flag, window.__ground].concat(window.__banners || []);
  var snowSet = new Set();
  (window.__snowCaps || []).forEach(function (g) { g.traverse(function (o) { if (o.isMesh) snowSet.add(o); }); });
  (typeof treeCaps !== 'undefined' ? treeCaps : []).forEach(function (c) { if (c && c.isMesh) snowSet.add(c); });
  window.__snowMerged = [];
  function isDyn(o) { for (var i = 0; i < dyn.length; i++) if (dyn[i] && dyn[i] === o) return true; return false; }
  var list = [];
  world.traverse(function (o) { if (o.isMesh && !isDyn(o) && !o.isSprite && !Array.isArray(o.material)) list.push(o); });
  window.__mergeStat.before = list.length;
  var buckets = {};
  list.forEach(function (m) {
    var sn = snowSet.has(m);
    var key = (sn ? 'S|' : '') + m.material.uuid + '|' + (m.castShadow ? 1 : 0) + '|' + (m.receiveShadow ? 1 : 0) + '|' + (m.renderOrder || 0);
    var b = buckets[key];
    if (!b) b = buckets[key] = { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder || 0, snow: sn, geos: [] };
    var g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    b.geos.push(g);
  });
  list.forEach(function (m) { if (m.parent) m.parent.remove(m); });
  Object.keys(buckets).forEach(function (key) {
    var b = buckets[key];
    var total = 0, hasUv = true, hasNorm = true;
    b.geos.forEach(function (g) {
      total += g.attributes.position.count;
      if (!g.attributes.uv) hasUv = false;
      if (!g.attributes.normal) hasNorm = false;
    });
    var P = new Float32Array(total * 3), N = hasNorm ? new Float32Array(total * 3) : null, U = hasUv ? new Float32Array(total * 2) : null;
    var off = 0;
    b.geos.forEach(function (g) {
      P.set(g.attributes.position.array, off * 3);
      if (hasNorm) N.set(g.attributes.normal.array, off * 3);
      if (hasUv) U.set(g.attributes.uv.array, off * 2);
      off += g.attributes.position.count;
      g.dispose();
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (hasNorm) geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (hasUv) geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.computeBoundingSphere();
    var mm = new THREE.Mesh(geo, b.mat);
    mm.castShadow = b.cast; mm.receiveShadow = b.recv; mm.renderOrder = b.order;
    mm.frustumCulled = false;
    if (b.snow) { mm.visible = false; window.__snowMerged.push(mm); }
    world.add(mm);
  });
  window.__mergeStat.after = Object.keys(buckets).length;
})();

// ============================== 路点图 ==============================
var NODES = { out: {} };
var EDGES = {};
function node(region, id, x, z) {
  if (!NODES[region]) NODES[region] = {};
  NODES[region][id] = { x: x, z: z };
  if (!EDGES[id]) EDGES[id] = [];
  return id;
}
function edge(a, b) { EDGES[a].push(b); EDGES[b].push(a); }

node('out', 'gate', 8, -238); node('out', 'plaza', 0, -205); node('out', 'free1', 10, -160);
node('out', 'plane', 0, -90); node('out', 'roadS', 0, -30); node('out', 'roadM', 0, 40); node('out', 'roadN', 0, 100);
node('out', 'free4', -30, -40); node('out', 'xRoadW', -60, 40);
node('out', 'door_library', 0, 157.3); node('out', 'door_teach', -90, -11.3);
node('out', 'door_teach2', -90, -90.3); node('out', 'door_dorm_m', -150, 86.3);
node('out', 'door_dorm_f', -150, 31.3); node('out', 'door_cafe', 90, 25.3);
node('out', 'door_train', 185, -53.3); node('out', 'door_hangar', 185, 16.7);
node('out', 'sportsN', 100, -10); node('out', 'free2', 100, -50);
node('out', 'lakeW', 35, 150); node('out', 'pavilion', 60, 150); node('out', 'lakeE', 85, 150);
node('out', 'free3', 25, 168);

edge('gate', 'plaza'); edge('plaza', 'free1'); edge('plaza', 'plane'); edge('free1', 'plane');
edge('plane', 'roadS'); edge('plane', 'door_train'); edge('plane', 'door_hangar'); edge('door_train', 'door_hangar');
edge('roadS', 'roadM'); edge('roadS', 'door_teach'); edge('door_teach', 'door_teach2');
edge('roadS', 'sportsN'); edge('sportsN', 'free2');
edge('roadM', 'roadN'); edge('roadM', 'free4'); edge('roadM', 'xRoadW');
edge('xRoadW', 'door_cafe'); edge('xRoadW', 'door_dorm_f'); edge('xRoadW', 'door_dorm_m');
edge('roadN', 'door_library'); edge('roadN', 'lakeW'); edge('lakeW', 'pavilion');
edge('pavilion', 'lakeE'); edge('lakeW', 'free3');

node('library', 'doorIn_library', 0, 159.8); node('library', 'lbHub', 0, 166);
var lbSeats = [];
[[-8, 165], [8, 165], [-8, 172], [8, 172], [0, 171]].forEach(function (t, ti) {
  [[-0.7, -0.75], [0.7, -0.75], [-0.7, 0.75], [0.7, 0.75]].forEach(function (c, ci) {
    var id = 'lb_seat_' + (ti * 4 + ci);
    node('library', id, t[0] + c[0], t[1] + c[1]);
    lbSeats.push(id); edge('lbHub', id);
  });
});
edge('doorIn_library', 'lbHub');

node('teach', 'doorIn_teach', -90, -8.2); node('teach', 'tHub', -90, -2);
var tSeats = [];
[[-115, -5], [-90, -5], [-65, -5], [-115, -2], [-90, -2], [-65, -2], [-115, 1], [-90, 1], [-65, 1], [-115, 4], [-90, 4], [-65, 4]].forEach(function (p, i) {
  var id = 't_seat_' + i; node('teach', id, p[0], p[1] - 0.7); tSeats.push(id); edge('tHub', id);
});
edge('doorIn_teach', 'tHub');

node('teach2', 'doorIn_teach2', -90, -88.2); node('teach2', 't2Hub', -90, -80);
var t2Seats = [];
[[-110, -84], [-90, -84], [-70, -84], [-110, -79], [-90, -79], [-70, -79], [-110, -74], [-90, -74], [-70, -74]].forEach(function (p, i) {
  var id = 't2_seat_' + i; node('teach2', id, p[0], p[1] - 0.7); t2Seats.push(id); edge('t2Hub', id);
});
edge('doorIn_teach2', 't2Hub');

function dormNodes(region, doorId, z0) {
  node(region, doorId, -150, z0 === 89 ? 89.8 : 34.8);
  node(region, region + '_hub', -150, z0 + 6);
  node(region, region + '_wash', -161, z0 + 1.5);
  edge(doorId, region + '_hub'); edge(region + '_hub', region + '_wash');
  var beds = [];
  [[-158, -2, -1.3], [-158, 2, -1.3], [-158, -2, 1.3], [-158, 2, 1.3],
   [-150, -2, -1.3], [-150, 2, -1.3], [-150, -2, 1.3], [-150, 2, 1.3],
   [-142, -2, -1.3], [-142, 2, -1.3], [-142, -2, 1.3], [-142, 2, 1.3]].forEach(function (b, i) {
    var id = region + '_bed_' + i;
    node(region, id, b[0] + b[1], z0 + 3.3 + b[2]);
    beds.push(id); edge(region + '_hub', id);
  });
  return beds;
}
var dmBeds = dormNodes('dorm_m', 'doorIn_dorm_m', 89);
var dfBeds = dormNodes('dorm_f', 'doorIn_dorm_f', 34);

node('cafe', 'doorIn_cafe', 90, 28.8); node('cafe', 'cfHub', 90, 33);
var QNODES = [[88, 48.3], [92, 48.3], [92, 46.8], [88, 46.8], [88, 45.3], [92, 45.3], [92, 43.8], [88, 43.8], [88, 42.3], [92, 42.3]];
QNODES.forEach(function (q, i) { node('cafe', 'q' + i, q[0], q[1]); edge('cfHub', 'q' + i); });
var ctSeats = [];
[[78, 36], [90, 36], [102, 36], [78, 41], [90, 41], [102, 41]].forEach(function (t, ti) {
  [[-0.7, -0.75], [0.7, -0.75], [-0.7, 0.75], [0.7, 0.75]].forEach(function (c, ci) {
    var id = 'ct_seat_' + (ti * 4 + ci);
    node('cafe', id, t[0] + c[0], t[1] + c[1]);
    ctSeats.push(id); edge('cfHub', id);
  });
});
edge('doorIn_cafe', 'cfHub');

node('train', 'doorIn_train', 185, -51.3); node('train', 'trHub', 185, -40);
edge('doorIn_train', 'trHub');
node('hangar', 'doorIn_hangar', 185, 18.7); node('hangar', 'hgHub', 185, 30);
edge('doorIn_hangar', 'hgHub');

function findPath(region, fromId, toId) {
  region = region || 'out';
  if (fromId === toId) return [];
  var prev = {}, seen = {}; seen[fromId] = true;
  var q = [fromId];
  while (q.length) {
    var cur = q.shift();
    if (cur === toId) {
      var path = [];
      while (cur !== fromId) { path.unshift(cur); cur = prev[cur]; }
      return path;
    }
    var ns = EDGES[cur] || [];
    for (var i = 0; i < ns.length; i++) {
      var n = ns[i];
      if (!seen[n] && NODES[region][n]) { seen[n] = true; prev[n] = cur; q.push(n); }
    }
  }
  return null;
}
function nodePos(region, id) { var n = NODES[region || 'out'] && NODES[region || 'out'][id]; return n || null; }

// ============================== NPC ==============================
var npcs = [];
var cafeQueue = [];
var seatUsed = {};

var BASE_SCHEDULE = [
  { s: 370, act: 'wake', loc: 'dorm' },
  { s: 430, act: 'breakfast', loc: 'cafe' },
  { s: 500, act: 'class', loc: 'teach' },
  { s: 720, act: 'lunch', loc: 'cafe' },
  { s: 810, act: 'class', loc: 'teach' },
  { s: 990, act: 'free', loc: 'free' },
  { s: 1110, act: 'dinner', loc: 'cafe' },
  { s: 1200, act: 'study', loc: 'library' },
  { s: 1310, act: 'rest', loc: 'dorm' },
  { s: 1400, act: 'sleep', loc: 'dorm' }
];
var MEALS = { breakfast: 1, lunch: 1, dinner: 1 };
var JACKETS_M = [0x3b5a8a, 0x2f6f6a, 0x5a3f7a, 0x7a4a3a, 0x2e5ca0, 0x4a6a3a];
var JACKETS_F = [0xc48398, 0xd9a36c, 0x8f7fc0, 0x5fa3b8, 0xc9606e, 0x79a86a];

function npcEntry(npc, minute) {
  var cur = null;
  for (var i = 0; i < BASE_SCHEDULE.length; i++) {
    var e = BASE_SCHEDULE[i];
    if (minute >= e.s + npc.off) cur = e;
  }
  if (!cur) return { act: 'sleep', loc: 'dorm' };
  var act = cur.act, loc = cur.loc;
  if (act === 'study' && npc.eveningFree) { act = 'free'; loc = npc.freeLoc; }
  if (act === 'free') loc = npc.freeLoc;
  return { act: act, loc: loc };
}

// 小工具：把若干 [geometry, x, y, z, colorHex] 零件合并成一个带顶点色的 BufferGeometry
// —— 每个 NPC 从 25 个网格压到 5 个网格（躯干头 1 + 左右腿 2 + 左右臂 2），draw call 大减
var NPC_VCMAT = new THREE.MeshLambertMaterial({ vertexColors: true });
function _vcpart(parent, parts) {
  var total = 0;
  parts.forEach(function (pt) {
    var g = pt[0].index ? pt[0].toNonIndexed() : pt[0];
    g.translate(pt[1] || 0, pt[2] || 0, pt[3] || 0);
    pt[0] = g; total += g.attributes.position.count;
  });
  var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Float32Array(total * 3);
  var o = 0;
  parts.forEach(function (pt) {
    var g = pt[0], n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    var c = new THREE.Color(pt[4]);
    for (var k = 0; k < n; k++) { col[(o + k) * 3] = c.r; col[(o + k) * 3 + 1] = c.g; col[(o + k) * 3 + 2] = c.b; }
    o += n;
  });
  var mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  mg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  var m = new THREE.Mesh(mg, NPC_VCMAT);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function makePerson(gender, jacketMat) {
  var g = new THREE.Group();
  var jc = (typeof jacketMat === 'number') ? jacketMat : (jacketMat && jacketMat.color ? jacketMat.color.getHex() : (gender === 'male' ? 0x3b5a8a : 0xc48398));
  var CJ = jc, CP = MAT.pants.color.getHex(), CB = MAT.black.color.getHex(), CG = MAT.gray.color.getHex(),
      CL = MAT.wallLight.color.getHex(), CBAG = MAT.bag.color.getHex(), CS = MAT.skin.color.getHex(),
      CR = MAT.red.color.getHex(), CH = MAT.hair.color.getHex();
  var limbs = {};
  ['l', 'r'].forEach(function (side, si) {
    var x = si === 0 ? -0.1 : 0.1;
    var hip = new THREE.Group(); hip.position.set(x, 0.82, 0); g.add(hip);
    _vcpart(hip, [
      [new THREE.BoxGeometry(0.13, 0.42, 0.15), 0, -0.21, 0, CP],
      [new THREE.BoxGeometry(0.12, 0.34, 0.14), 0, -0.58, 0, CP],
      [new THREE.BoxGeometry(0.13, 0.08, 0.26), 0, -0.78, 0.05, CB]
    ]);
    limbs['leg_' + side] = hip;
  });
  ['l', 'r'].forEach(function (side, si) {
    var x = si === 0 ? -0.25 : 0.25;
    var sh = new THREE.Group(); sh.position.set(x, 1.28, 0); g.add(sh);
    _vcpart(sh, [
      [new THREE.BoxGeometry(0.11, 0.42, 0.13), 0, -0.2, 0, CJ],
      [new THREE.SphereGeometry(0.06, 10, 8), 0, -0.46, 0, CS]
    ]);
    limbs['arm_' + side] = sh;
  });
  var headGeo = new THREE.SphereGeometry(0.135, 10, 8); headGeo.scale(0.85, 1.05, 0.9);
  var hairGeo = new THREE.SphereGeometry(0.14, 10, 8); hairGeo.scale(0.88, 0.72, 0.92);
  var body = [
    [new THREE.BoxGeometry(0.36, 0.52, 0.22), 0, 1.08, 0, CJ],
    [new THREE.BoxGeometry(0.04, 0.5, 0.02), 0, 1.08, 0.12, CG],
    [new THREE.BoxGeometry(0.2, 0.08, 0.2), 0, 1.33, 0, CL],
    [new THREE.BoxGeometry(0.26, 0.34, 0.14), 0, 1.1, -0.2, CBAG],
    [new THREE.BoxGeometry(0.2, 0.1, 0.05), 0, 0.95, -0.22, CBAG],
    [new THREE.BoxGeometry(0.04, 0.4, 0.03), -0.09, 1.14, 0.12, CBAG],
    [new THREE.BoxGeometry(0.04, 0.4, 0.03), 0.09, 1.14, 0.12, CBAG],
    [headGeo, 0, 1.52, 0.01, CS],
    [new THREE.BoxGeometry(0.09, 0.08, 0.09), 0, 1.37, 0, CS],
    [new THREE.SphereGeometry(0.018, 10, 8), -0.05, 1.55, 0.12, CB],
    [new THREE.SphereGeometry(0.018, 10, 8), 0.05, 1.55, 0.12, CB],
    [new THREE.BoxGeometry(0.03, 0.03, 0.03), 0, 1.51, 0.135, CS],
    [new THREE.BoxGeometry(0.05, 0.012, 0.01), 0, 1.45, 0.12, CR],
    [hairGeo, 0, 1.61, -0.01, CH]
  ];
  if (gender === 'female') body.push([new THREE.BoxGeometry(0.15, 0.3, 0.08), 0, 1.46, -0.13, CH]);
  _vcpart(g, body);
  g.userData.limbs = limbs;
  return g;
}
var FREE_NODES = ['free1', 'free2', 'free3', 'free4'];

function createNpcs() {
  for (var i = 0; i < 20; i++) {
    var gender = i < 10 ? 'male' : 'female';
    var isM = i < 10;
    var npc = {
      idx: i, gender: gender,
      dorm: isM ? 'dorm_m' : 'dorm_f',
      bed: isM ? dmBeds[i] : dfBeds[i - 10],
      wash: isM ? 'dorm_m_wash' : 'dorm_f_wash',
      hub: isM ? 'dorm_m_hub' : 'dorm_f_hub',
      classRegion: i < 12 ? 'teach' : 'teach2',
      classSeat: i < 12 ? tSeats[i] : t2Seats[i - 12],
      libSeat: lbSeats[i],
      freeLoc: FREE_NODES[i % 4],
      eveningFree: i % 2 === 1,
      off: rnd(-12, 15),
      speed: rnd(1.25, 1.5),
      region: null, curNodeId: null, act: null, goal: null,
      path: [], doorStage: 'final', pendingRegion: null,
      inQueue: false, seated: false, seatId: null, serveT: 0,
      walkT: rnd(0, 6), baseY: 0, wanderT: 0, freeAlt: false, moving: false
    };
    npc.g = makePerson(gender, isM ? JACKETS_M[i % JACKETS_M.length] : JACKETS_F[(i - 10) % JACKETS_F.length]);
    scene.add(npc.g);
    var entry = npcEntry(npc, clock.minute);
    npc.act = entry.act;
    var goal = resolveGoal(npc, entry.act, entry.loc);
    npc.region = goal.region;
    npc.curNodeId = goal.nodeId;
    var pos = nodePos(goal.region, goal.nodeId);
    npc.y = goal.region ? INT_Y : 0;
    npc.baseY = npc.y;
    npc.g.position.set(pos.x, npc.y, pos.z);
    npc.goal = goal;
    if (goal.pose === 'sit') {
      npc.seated = true; npc.seatId = goal.nodeId; seatUsed[goal.nodeId] = npc;
      npc.g.position.y = npc.y - 0.42;
    } else if (goal.pose === 'lie') {
      npc.g.rotation.x = -Math.PI / 2; npc.g.position.z += 0.85; npc.g.position.y = npc.y + 0.64;
    }
    npcs.push(npc);
  }
}

function resolveGoal(npc, act, loc) {
  if (act === 'sleep') return { region: npc.dorm, nodeId: npc.bed, pose: 'lie' };
  if (act === 'wake' || act === 'rest') return { region: npc.dorm, nodeId: npc.wash, pose: 'stand' };
  if (MEALS[act]) return { region: 'cafe', nodeId: 'doorIn_cafe', pose: 'meal' };
  if (act === 'class') return { region: npc.classRegion, nodeId: npc.classSeat, pose: 'sit' };
  if (act === 'study') return { region: 'library', nodeId: npc.libSeat, pose: 'sit' };
  return { region: null, nodeId: npc.freeLoc, pose: 'stand' };
}
function releaseSeat(npc) {
  if (npc.seated) { if (npc.seatId && seatUsed[npc.seatId] === npc) delete seatUsed[npc.seatId]; npc.seated = false; npc.seatId = null; }
}
function leaveQueue(npc) {
  if (npc.inQueue) { var k = cafeQueue.indexOf(npc); if (k >= 0) cafeQueue.splice(k, 1); npc.inQueue = false; npc.serveT = 0; }
}
function nearestNode(region, npc) {
  var ids = Object.keys(NODES[region || 'out']); var best = null, bd = 1e9;
  for (var i = 0; i < ids.length; i++) {
    var n = NODES[region || 'out'][ids[i]];
    var d = dist2(n.x, n.z, npc.g.position.x, npc.g.position.z);
    if (d < bd) { bd = d; best = ids[i]; }
  }
  return best;
}
function setNpcGoal(npc, goal) {
  npc.goal = goal;
  if (npc.region === goal.region) {
    npc.doorStage = 'final';
    var from = npc.curNodeId || nearestNode(npc.region, npc);
    npc.path = findPath(npc.region, from, goal.nodeId) || [];
  } else {
    npc.doorStage = 'toDoor';
    var to, from2;
    if (npc.region === null) { from2 = npc.curNodeId || nearestNode(null, npc); to = 'door_' + goal.region; npc.pendingRegion = goal.region; }
    else { from2 = npc.curNodeId || ('doorIn_' + npc.region); to = 'doorIn_' + npc.region; npc.pendingRegion = null; }
    npc.path = findPath(npc.region, from2, to) || [];
  }
}
function teleportDoor(npc) {
  if (npc.region === null) {
    var b = npc.pendingRegion;
    var d = DOORS[b].inn;
    npc.region = b; npc.curNodeId = 'doorIn_' + b;
    npc.g.position.set(d[0], INT_Y, d[1]);
    npc.y = INT_Y; npc.baseY = INT_Y;
    npc.g.rotation.x = 0;
  } else {
    var d2 = DOORS[npc.region].out;
    npc.curNodeId = 'door_' + npc.region;
    npc.g.position.set(d2[0], 0, d2[1]);
    npc.region = null; npc.y = 0; npc.baseY = 0;
    npc.g.rotation.x = 0;
  }
}
function moveToward(npc, x, z, speed, dt) {
  var dx = x - npc.g.position.x, dz = z - npc.g.position.z;
  var d = Math.sqrt(dx * dx + dz * dz);
  if (d < 0.01) return true;
  var step = Math.min(speed * dt, d);
  npc.g.position.x += dx / d * step;
  npc.g.position.z += dz / d * step;
  npc.g.rotation.y = Math.atan2(dx, dz);
  return d <= 0.35;
}
function animateLimbs(npc, walking) {
  var L = npc.g.userData.limbs; if (!L) return;
  if (walking) {
    var s = Math.sin(npc.walkT);
    L.leg_l.rotation.x = s * 0.55; L.leg_r.rotation.x = -s * 0.55;
    L.arm_l.rotation.x = -s * 0.45; L.arm_r.rotation.x = s * 0.45;
  } else if (npc.seated) {
    L.leg_l.rotation.x = -1.3; L.leg_r.rotation.x = -1.3;
    L.arm_l.rotation.x = -0.5; L.arm_r.rotation.x = -0.5;
  } else {
    ['leg_l', 'leg_r', 'arm_l', 'arm_r'].forEach(function (k) { L[k].rotation.x *= 0.8; });
  }
}
function applyPose(npc) {
  var pose = npc.goal ? npc.goal.pose : 'stand';
  if (npc.seated) pose = 'sit';
  if (pose === 'sit') { npc.g.rotation.x = 0; npc.g.position.y = npc.y - 0.42; }
  else if (pose === 'lie') {
    npc.g.rotation.x = -Math.PI / 2; npc.g.rotation.z = 0;
    if (npc.goal && npc.goal.nodeId) {
      var ln = nodePos(npc.region, npc.goal.nodeId);
      if (ln) { npc.g.position.x = ln.x; npc.g.position.z = ln.z + 0.85; }
    }
    npc.g.position.y = npc.y + 0.64;
  }
  else { npc.g.rotation.x = 0; npc.g.position.y = npc.y; }
  animateLimbs(npc, false);
}
function joinQueue(npc) {
  if (npc.inQueue) return;
  npc.inQueue = true; npc.serveT = 0;
  cafeQueue.push(npc); npc.curNodeId = 'cfHub';
}
function queueUpdate(npc, dt) {
  var i = cafeQueue.indexOf(npc);
  if (i < 0) { npc.inQueue = false; return; }
  var slot = Math.min(i, QNODES.length - 1);
  var q = QNODES[slot];
  var arrived = moveToward(npc, q[0], q[1], npc.speed, dt);
  npc.g.position.y = npc.y + Math.abs(Math.sin(npc.walkT)) * 0.04;
  if (arrived && (i === 0 || i === 1)) {
    npc.serveT += dtGame;
    if (npc.serveT > 4) serveNpc(npc);
  }
  npc.walkT += dt * 9;
  animateLimbs(npc, !arrived);
}
function serveNpc(npc) {
  leaveQueue(npc);
  var free = null;
  for (var i = 0; i < ctSeats.length; i++) { if (!seatUsed[ctSeats[i]]) { free = ctSeats[i]; break; } }
  if (free) {
    npc.seated = true; npc.seatId = free; seatUsed[free] = npc;
    var from = nearestNode('cafe', npc);
    npc.path = findPath('cafe', from, free) || [];
    npc.doorStage = 'final';
    npc.goal = { region: 'cafe', nodeId: free, pose: 'sit' };
    npc.curNodeId = from;
  } else {
    npc.goal = { region: 'cafe', nodeId: 'cfHub', pose: 'stand' };
    npc.path = findPath('cafe', nearestNode('cafe', npc), 'cfHub') || [];
  }
}
function updateNpc(npc, dt) {
  var entry = npcEntry(npc, clock.minute);
  if (entry.act !== npc.act) {
    npc.act = entry.act; npc.serveT = 0;
    leaveQueue(npc); releaseSeat(npc);
    npc.g.rotation.x = 0;
    var goal = resolveGoal(npc, entry.act, entry.loc);
    setNpcGoal(npc, goal);
  }
  if (MEALS[npc.act] && npc.region === 'cafe' && !npc.seated && !npc.inQueue) joinQueue(npc);
  if (npc.inQueue) { queueUpdate(npc, dt); return; }

  if (npc.path && npc.path.length) {
    var n = nodePos(npc.region, npc.path[0]);
    var arrived = moveToward(npc, n.x, n.z, npc.speed, dt);
    npc.g.position.y = npc.y + Math.abs(Math.sin(npc.walkT)) * 0.05;
    npc.walkT += dt * 9;
    animateLimbs(npc, true);
    if (arrived) {
      npc.curNodeId = npc.path.shift();
      if (npc.path.length === 0) {
        if (npc.doorStage === 'toDoor') { teleportDoor(npc); setNpcGoal(npc, npc.goal); }
        else { applyPose(npc); }
      }
    }
    return;
  }
  applyPose(npc);
  if (npc.act === 'free' && npc.region === null) {
    npc.wanderT += dtGame;
    if (npc.wanderT > 40) {
      npc.wanderT = 0; npc.freeAlt = !npc.freeAlt;
      var target = npc.freeAlt ? (npc.freeLoc === 'free1' ? 'plaza' : 'gate') : npc.freeLoc;
      setNpcGoal(npc, { region: null, nodeId: target, pose: 'stand' });
    }
  }
}

// ============================== 晨跑 / 夜跑学生（绕操场跑步） ==============================
var joggers = [];
var JOG = { L: 64, W: 80, x0: 68, z0: -80 };
(function () {
  for (var i = 0; i < 4; i++) {
    var isM = i % 2 === 0;
    var jm = new THREE.MeshLambertMaterial({ color: isM ? (i === 0 ? 0xd8473c : 0x2e5ca0) : 0xe06a8a });
    var g = makePerson(isM ? 'male' : 'female', jm);
    g.scale.set(1.03, 1.03, 1.03);
    scene.add(g);
    joggers.push({ g: g, t: i * 0.26, speed: rnd(3.3, 4.4), ph: rnd(0, 6), limbs: g.userData.limbs });
  }
})();
function updateJoggers(dt) {
  var h = clock.minute / 60;
  var active = (h > 6.0 && h < 8.3) || (h > 16.0 && h < 21.6);
  var L = JOG.L, W = JOG.W, per = 2 * (L + W);
  for (var i = 0; i < joggers.length; i++) {
    var j = joggers[i];
    j.g.visible = active;
    if (!active) continue;
    j.t = (j.t + j.speed * dt / per) % 1;
    var d = j.t * per, x, z, nx, nz;
    if (d < L) { x = JOG.x0 + d; z = JOG.z0; nx = 1; nz = 0; }
    else if (d < L + W) { x = JOG.x0 + L; z = JOG.z0 + (d - L); nx = 0; nz = 1; }
    else if (d < 2 * L + W) { x = JOG.x0 + L - (d - L - W); z = JOG.z0 + W; nx = -1; nz = 0; }
    else { x = JOG.x0; z = JOG.z0 + W - (d - 2 * L - W); nx = 0; nz = -1; }
    var lane = (i - 1.5) * 0.9;
    j.g.position.set(x + (-nz) * lane, 0.24, z + nx * lane);
    j.g.rotation.y = Math.atan2(nx, nz);
    j.ph += dt * 11.5;
    var s = Math.sin(j.ph);
    j.limbs.leg_l.rotation.x = s * 0.85; j.limbs.leg_r.rotation.x = -s * 0.85;
    j.limbs.arm_l.rotation.x = -s * 0.75; j.limbs.arm_r.rotation.x = s * 0.75;
  }
}

// ============================== 玩家控制 ==============================
var snowOn = false;
var player = {
  x: 8, z: -250, y: 0, vy: 0, yaw: Math.PI, pitch: 0.05,
  speed: 4.6, onGround: true, inBuilding: null, floorY: 0, stepAcc: 0, bobT: 0, _ePrev: false
};
var keys = {};
var locked = false;
var timePaused = false, tourOn = false, tourU = 0, tourFreeze = false, hudHidden = false, bigMapOn = false, bookOpen = false;
var promptText = null;
var TOUR_DUR = 155;
var tourCurve, tourLook;
(function () {
  var P = [
    [6, 2.8, -252], [8, 3.4, -221], [10, 4.0, -176], [18, 4.4, -141], [15, 4.6, -112], [2, 5.2, -78],
    [0, 5.8, -14], [-10, 6.2, 58], [6, 6.6, 102], [22, 7, 118], [38, 6.6, 126], [52, 5.2, 133],
    [72, 4.6, 137], [92, 5, 132], [112, 6.6, 100], [136, 8, 58], [142, 9, 4], [108, 8.5, 2],
    [70, 6.6, -16], [30, 6, -30], [-16, 5.4, -36], [-52, 4.8, -34], [-44, 5, 4], [-44, 5.4, 30],
    [-62, 5.6, 66], [-108, 5.2, 70], [-112, 5.6, 104], [-96, 6.6, 120], [-40, 6.4, 80], [-34, 6.2, 40],
    [-21, 5.6, 0], [-21, 5.6, -20], [-21, 5.2, -70], [-19, 4.8, -118], [-14, 4.2, -168], [-10, 4.0, -205],
    [8, 3.2, -220]
  ];
  var L = [
    [0, 6, -220], [-10, 5, -200], [0, 5, -118], [0, 4.5, -118], [0, 4.5, -118], [0, 18, 165],
    [0, 20, 168], [0, 22, 170], [0, 22, 170], [0, 22, 172], [58, 4, 150], [60, 4, 150],
    [60, 3.5, 150], [60, 4, 150], [90, 5, 40], [96, 5, 24], [100, 4, -8], [100, 3, -40],
    [48, 4, -28], [-30, 6, -30], [-90, 10, 0], [-90, 9, 0], [-90, 9, 0], [-90, 9, 0],
    [-112, 7, 68], [-150, 9, 68], [-150, 9, 96], [-90, 8, 70], [0, 20, 160], [0, 18, 140],
    [0, 8, -60], [0, 5, -110], [0, 5, -118], [0, 4, -150], [8, 4, -224], [8, 4, -228],
    [0, 6, -250]
  ];
  tourCurve = new THREE.CatmullRomCurve3(P.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }), true, 'catmullrom', 0.5);
  tourLook = new THREE.CatmullRomCurve3(L.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }), true, 'catmullrom', 0.5);
})();
var DBG = { map: false, diag: false, ff: 0, ffdt: 0.08, ffErr: '' };
(function () {
  var q = new URLSearchParams(location.search);
  if (q.get('spawn')) {
    var s = q.get('spawn').split(',').map(Number);
    if (s.length >= 2) { player.x = s[0]; player.z = s[1]; }
    if (s.length >= 3) player.yaw = s[2];
    if (s.length >= 4) player.pitch = s[3];
  }
  if (q.get('t') !== null && q.get('t') !== '') clock.minute = parseFloat(q.get('t'));
  if (q.get('snow') === '1') snowOn = true; else if (q.get('snow') === '0') snowOn = false;
  if (q.get('tour') !== null) { tourOn = true; tourFreeze = true; tourU = parseFloat(q.get('tour')) || 0; }
  if (q.get('hud') === '0') { hudHidden = true; document.body.classList.add('nohud'); }
  if (q.get('paused') === '1') timePaused = true;
  if (q.get('start') === '0') { var _st = document.getElementById('start'); if (_st) _st.style.display = 'none'; }
  if (q.get('in') && DOORS[q.get('in')]) {
    var _b = q.get('in'), _inn = DOORS[_b].inn;
    player.inBuilding = _b; player.floorY = INT_Y; player.y = INT_Y;
    player.x = _inn[0]; player.z = _inn[1];
    if (q.get('spawn')) { var _s2 = q.get('spawn').split(',').map(Number); player.x = _s2[0]; player.z = _s2[1]; }
    if (q.get('iyaw') !== null) player.yaw = parseFloat(q.get('iyaw'));
    if (q.get('ipitch') !== null) player.pitch = parseFloat(q.get('ipitch'));
  }
  if (q.get('map') === '1') DBG.map = true;
  if (q.get('book') === '1') bookOpen = true;
  if (q.get('diag') === '1') DBG.diag = true;
  if (q.get('spd') !== null) { clock.speed = parseFloat(q.get('spd')) || 4; var _on = document.querySelector('.sp[data-s="' + clock.speed + '"]'); if (_on) _on.className = 'sp on'; }
  if (q.get('ff') !== null) DBG.ff = parseInt(q.get('ff')) || 0;
  if (q.get('ffdt') !== null) DBG.ffdt = parseFloat(q.get('ffdt')) || 0.08;
})();

function setTour(on) {
  if (on === tourOn) return;
  tourOn = on; tourFreeze = false;
  var tb = document.getElementById('tourBtn'); if (tb) tb.className = on ? 'on' : '';
  var cr = document.getElementById('cross'); if (cr) cr.style.display = on ? 'none' : 'block';
  var tg = document.getElementById('touring'); if (tg) tg.style.display = on ? 'block' : 'none';
  var st = document.getElementById('start'); if (st && on) st.style.display = 'none';
  if (on) {
    tourU = 0;
    toast('🎬 自动巡游中 · 按 F 退出');
    if (document.exitPointerLock) document.exitPointerLock();
  } else {
    toast('已回到第一人称漫游');
    var st2 = document.getElementById('start'); if (st2 && !locked) st2.style.display = 'block';
  }
}
function updateTour(dt) {
  if (!tourFreeze) tourU = (tourU + dt / TOUR_DUR) % 1;
  var p = tourCurve.getPoint(tourU), l = tourLook.getPoint(tourU);
  camera.position.set(p.x, p.y, p.z);
  camera.lookAt(l.x, l.y, l.z);
  if (Math.abs(camera.fov - 58) > 0.05) { camera.fov += (58 - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
}

function collideCircle(p, r, list) {
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    var cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1);
    var dx = p.x - cx, dz = p.z - cz;
    var d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-9) {
        var d = Math.sqrt(d2), push = (r - d) / d;
        p.x += dx * push; p.z += dz * push;
      } else {
        var l = p.x - c.x0, ri = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z;
        var m = Math.min(l, ri, t, b);
        if (m === l) p.x = c.x0 - r; else if (m === ri) p.x = c.x1 + r;
        else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r;
      }
    }
  }
}
function buildingName(id) {
  if (id === 'dorm_m') return '男生宿舍';
  if (id === 'dorm_f') return '女生宿舍';
  var f = BUILDINGS.filter(function (b) { return b.id === id; })[0];
  return f ? f.name : id;
}
function updatePlayer(dt) {
  var sprint = !!(keys['ShiftLeft'] || keys['ShiftRight']);
  var sp = player.speed * (sprint ? 1.7 : 1);
  var fw = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  var st = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  var rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  var mx = (fx * fw + rx * st), mz = (fz * fw + rz * st);
  var ml = Math.sqrt(mx * mx + mz * mz);
  var lockedUI = bookOpen || bigMapOn;
  var moving = ml > 0.01 && !lockedUI;
  if (moving) { player.x += mx / ml * sp * dt; player.z += mz / ml * sp * dt; }
  player.vy -= 24 * dt; player.y += player.vy * dt;
  if (player.y <= player.floorY) { player.y = player.floorY; player.vy = 0; player.onGround = true; }
  else player.onGround = false;
  if (keys['Space'] && player.onGround && !lockedUI) { player.vy = 7.2; player.onGround = false; }
  var list = player.inBuilding ? (interiorColliders[player.inBuilding] || []) : colliders;
  var p = { x: player.x, z: player.z };
  collideCircle(p, 0.38, list);
  player.x = p.x; player.z = p.z;
  player.y = Math.min(player.y, player.floorY + 0.001);

  // 头部晃动 + 脚步声
  var bobAmt = 0;
  if (moving && player.onGround) {
    player.bobT += dt * (sprint ? 12.5 : 8.5);
    bobAmt = sprint ? 1.25 : 1;
    player.stepAcc += dt * (sprint ? 1.75 : 1);
    if (player.stepAcc > 0.42) { player.stepAcc = 0; AudioSys.step(sprint); }
  }
  // 门交互
  var doorInfo = null;
  var eDown = !!keys['KeyE'] && !player._ePrev;
  if (player.inBuilding) {
    var bd = DOORS[player.inBuilding];
    if (dist2(player.x, player.z, bd.inn[0], bd.inn[1]) < 3.2) doorInfo = { building: player.inBuilding, mode: 'exit' };
  } else {
    for (var key in DOORS) {
      var d = DOORS[key];
      if (dist2(player.x, player.z, d.out[0], d.out[1]) < 3.4) { doorInfo = { building: key, mode: 'enter' }; break; }
    }
  }
  if (doorInfo && !lockedUI) {
    var bname = buildingName(doorInfo.building);
    promptText = '<span class="ek">E</span>' + (doorInfo.mode === 'enter' ? '进入 ' + bname : '离开 ' + bname);
    if (eDown) {
      if (doorInfo.mode === 'enter') {
        var dd = DOORS[doorInfo.building].inn;
        player.inBuilding = doorInfo.building;
        player.floorY = INT_Y; player.y = INT_Y; player.vy = 0;
        player.x = dd[0]; player.z = dd[1];
        toast('进入 ' + bname);
        AudioSys.step(false);
      } else {
        var ddo = DOORS[doorInfo.building].out;
        player.inBuilding = null; player.floorY = 0;
        player.x = ddo[0]; player.z = ddo[1] - 2;
        player.y = 0; player.vy = 0;
        toast('离开 ' + bname);
      }
      player._ePrev = true;   // 本帧已消费 E
    }
  }
  camera.position.set(player.x, player.y + 1.62 + Math.sin(player.bobT) * 0.04 * bobAmt, player.z);
  camera.rotation.set(player.pitch, player.yaw, Math.sin(player.bobT * 0.5) * 0.005 * bobAmt);
  var targetFov = (sprint && moving) ? 77 : 70;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
  }
}

// ============================== 雪 ==============================
var snowGeo, snowPts, snowVel = [];
(function () {
  var N = 2200;
  var pos = new Float32Array(N * 3);
  for (var i = 0; i < N; i++) {
    pos[i * 3] = player.x + rnd(-55, 55); pos[i * 3 + 1] = rnd(0.5, 46); pos[i * 3 + 2] = player.z + rnd(-55, 55);
    snowVel.push([rnd(-0.5, 0.5), rnd(2.2, 5.0)]);
  }
  snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  var m = new THREE.PointsMaterial({ size: 0.5, map: flakeTex, color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  snowPts = new THREE.Points(snowGeo, m);
  snowPts.frustumCulled = false;
  scene.add(snowPts);
})();
function updateSnow(dt) {
  if (!snowOn) { snowPts.visible = false; return; }
  snowPts.visible = true;
  var pos = snowGeo.attributes.position.array;
  var tm = performance.now() / 1000;
  for (var i = 0; i < pos.length / 3; i++) {
    pos[i * 3] += (snowVel[i][0] + Math.sin(tm * 0.9 + i * 0.7) * 0.5) * dt;
    pos[i * 3 + 1] -= snowVel[i][1] * dt;
    var dx = pos[i * 3] - player.x, dz = pos[i * 3 + 2] - player.z;
    if (pos[i * 3 + 1] < 0.15 || Math.abs(dx) > 62 || Math.abs(dz) > 62) {
      pos[i * 3] = player.x + rnd(-55, 55);
      pos[i * 3 + 2] = player.z + rnd(-55, 55);
      pos[i * 3 + 1] = (pos[i * 3 + 1] < 0.15) ? rnd(28, 46) : rnd(0.5, 46);
    }
  }
  snowGeo.attributes.position.needsUpdate = true;
}
function applySnowState() {
  window.__ground.material = snowOn ? MAT.snow : MAT.grass;
  treeCaps.forEach(function (c) { c.visible = snowOn; });
  window.__snowCaps.forEach(function (c) { c.visible = snowOn; });
  (window.__snowMerged || []).forEach(function (c) { c.visible = snowOn; });
  var sb = document.getElementById('snowBtn');
  if (sb) { sb.textContent = snowOn ? '❄ 雪：开' : '❄ 雪：关'; sb.className = snowOn ? 'on' : ''; }
}

// ============================== 打卡任务系统 ==============================
var QUESTS = [
  { icon: '📸', t: '在校门石碑前拍照打卡', x: -15, z: -213, r: 10, my: 10 },
  { icon: '✈️', t: '和波音 737 合个影', x: 14, z: -134, r: 15, my: 16 },
  { icon: '📚', t: '去图文信息中心看看书', x: 0, z: 150, r: 11, my: 13 },
  { icon: '⛩️', t: '在瑞湖湖心亭拍照', x: 60, z: 150, r: 11, my: 11 },
  { icon: '🍚', t: '到学生食堂打个卡', x: 90, z: 21, r: 9, my: 10 },
  { icon: '🏃', t: '去运动场看台看看', x: 100, z: 12, r: 12, my: 11 },
  { icon: '🎓', t: '到教学楼门口打卡', x: -90, z: -14, r: 9, my: 11 }
];
var questI = 0, questBaseY = 10;
var questSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
questSprite.scale.set(11, 2.75, 1); questSprite.renderOrder = 20; scene.add(questSprite);
function refreshQuestMarker() {
  if (questI < QUESTS.length) {
    var q = QUESTS[questI];
    questSprite.material.map = pillTexture(q.icon, q.t, 'rgba(16,24,40,0.9)');
    questSprite.material.needsUpdate = true;
    questBaseY = q.my; questSprite.position.set(q.x, q.my, q.z);
    questSprite.visible = true;
  } else questSprite.visible = false;
}
function updateQuests(dt) {
  var tm = performance.now() / 1000;
  if (questSprite.visible) questSprite.position.y = questBaseY + Math.sin(tm * 2.2) * 0.35;
  var q = QUESTS[questI]; if (!q) return;
  var d = dist2(player.x, player.z, q.x, q.z);
  if (d <= q.r && !player.inBuilding) {
    if (promptText === null) {
      promptText = '<span class="ek">E</span>拍照打卡';
      if (keys['KeyE'] && !player._ePrev) { takePhoto(); player._ePrev = true; }
    }
  }
}
function takePhoto() {
  var f = document.getElementById('flash');
  if (f) {
    f.style.transition = 'none'; f.style.opacity = '0.95';
    setTimeout(function () { f.style.transition = 'opacity 0.6s'; f.style.opacity = '0'; }, 40);
  }
  AudioSys.shutter();
  var q = QUESTS[questI];
  questI++;
  toast(questI >= QUESTS.length ? '🎉 全部打卡完成！你是校园探索家' : '📸 打卡成功：' + q.t);
  refreshQuestMarker();
  refreshBook();
}

// ============================== 音效（WebAudio 程序合成） ==============================
var AudioSys = (function () {
  var ctx = null, master = null, windGain = null, muted = false, started = false, noiseBuf = null;
  function init() {
    if (started) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0.0;
      src.connect(lp); lp.connect(windGain); windGain.connect(master); src.start(0);
      started = true;
    } catch (e) { started = false; }
  }
  function resume() { try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) {} }
  function step(sprint) {
    if (!ctx || muted || !noiseBuf) return;
    try {
      var t = ctx.currentTime;
      var s = ctx.createBufferSource(); s.buffer = noiseBuf;
      s.playbackRate.value = rnd(0.8, 1.1);
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(140, 230); bp.Q.value = 1.2;
      var g = ctx.createGain(); g.gain.setValueAtTime(sprint ? 0.22 : 0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      s.connect(bp); bp.connect(g); g.connect(master);
      s.start(t, Math.random() * 1.5, 0.14);
    } catch (e) {}
  }
  function chirp() {
    if (!ctx || muted) return;
    try {
      var t = ctx.currentTime, n = 2 + (Math.random() * 2 | 0);
      for (var i = 0; i < n; i++) {
        var o = ctx.createOscillator(); o.type = 'sine';
        var f0 = rnd(2100, 2800), f1 = f0 + rnd(400, 900);
        o.frequency.setValueAtTime(f0, t + i * 0.13);
        o.frequency.exponentialRampToValueAtTime(f1, t + i * 0.13 + 0.07);
        var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.13);
        g.gain.exponentialRampToValueAtTime(0.045, t + i * 0.13 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.13 + 0.09);
        o.connect(g); g.connect(master); o.start(t + i * 0.13); o.stop(t + i * 0.13 + 0.12);
      }
    } catch (e) {}
  }
  function bellNote(f, at, dur, vol) {
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    var g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, at); g2.gain.exponentialRampToValueAtTime(vol * 0.25, at + 0.02); g2.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.5);
    o.connect(g); g.connect(master); o2.connect(g2); g2.connect(master);
    o.start(at); o.stop(at + dur + 0.05); o2.start(at); o2.stop(at + dur);
  }
  function chime() {
    if (!ctx || muted) return;
    try { var t = ctx.currentTime; bellNote(523.25, t, 1.5, 0.15); bellNote(659.25, t + 0.42, 1.5, 0.13); bellNote(783.99, t + 0.84, 2.2, 0.15); } catch (e) {}
  }
  function shutter() {
    if (!ctx || muted || !noiseBuf) return;
    try {
      var t = ctx.currentTime;
      var s = ctx.createBufferSource(); s.buffer = noiseBuf;
      var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
      var g = ctx.createGain(); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      s.connect(hp); hp.connect(g); g.connect(master); s.start(t, 0.2, 0.08);
      var o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(1900, t + 0.05);
      var g2 = ctx.createGain(); g2.gain.setValueAtTime(0.05, t + 0.05); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g2); g2.connect(master); o.start(t + 0.05); o.stop(t + 0.17);
    } catch (e) {}
  }
  function update(dt, h, snow) {
    if (ctx && windGain) {
      var day = h > 6 && h < 18.5;
      var target = muted ? 0 : (snow ? 0.085 : 0.04);
      try { windGain.gain.setTargetAtTime(target, ctx.currentTime, 0.6); } catch (e) {}
      if (!muted && day && Math.random() < dt * 0.12) chirp();
    }
  }
  function toggle() { muted = !muted; if (muted && windGain) { try { windGain.gain.value = 0; } catch (e) {} } return muted; }
  return { init: init, resume: resume, step: step, chime: chime, shutter: shutter, update: update, toggle: toggle };
})();

// ============================== 小地图 & 大地图 ==============================
var mmCv = document.getElementById('minimap'), mmCtx = mmCv ? mmCv.getContext('2d') : null;
var bmCv = document.getElementById('bigmap'), bmCtx = bmCv ? bmCv.getContext('2d') : null;

function drawMapTo(ctx, W, H, cx, cz, span, big) {
  var s = W / span;
  function X(x) { return W / 2 + (x - cx) * s; }
  function Z(z) { return H / 2 - (z - cz) * s; }
  function rect(x, z, w, d, fill, stroke) {
    ctx.fillStyle = fill; ctx.fillRect(X(x), Z(z + d), w * s, d * s);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, W / 240); ctx.strokeRect(X(x), Z(z + d), w * s, d * s); }
  }
  ctx.clearRect(0, 0, W, H);
  // 草地 / 雪地
  ctx.fillStyle = snowOn ? '#b9c9dc' : '#6cbf58'; ctx.fillRect(0, 0, W, H);
  // 校园范围
  rect(-288, -286, 576, 572, snowOn ? '#cfdbe9' : '#8bd470', null);
  // 道路
  rect(-7, -260, 14, 520, '#6c7078', null);
  rect(-200, -66, 400, 12, '#6c7078', null);
  rect(-200, 84, 400, 12, '#6c7078', null);
  // 广场 / 步道
  rect(-65, -145, 130, 130, '#e3d5b3', 'rgba(120,100,70,0.4)');
  rect(-45, -210, 90, 60, '#e3d5b3', 'rgba(120,100,70,0.4)');
  rect(-62, -202, 28, 36, '#5f636b', null);  // 停车场
  rect(-10, 60, 20, 70, '#e3d5b3', null);
  // 运动场
  rect(63, -90, 74, 100, '#c0493d', null);
  rect(66, -87, 68, 94, snowOn ? '#b7c7bb' : '#74c25c', null);
  rect(26.5, -51, 15, 26, snowOn ? '#9fb4cc' : '#4a86c8', 'rgba(255,255,255,0.8)');
  rect(44.5, -51, 15, 26, snowOn ? '#9fb4cc' : '#4a86c8', 'rgba(255,255,255,0.8)');
  // 瑞湖
  rect(15, 95, 90, 110, snowOn ? '#a7c8e0' : '#5ca9dc', 'rgba(255,255,255,0.75)');
  rect(56.5, 135, 7, 30, '#e3d5b3', null);
  ctx.beginPath(); ctx.arc(X(60), Z(150), Math.max(2, 4 * s), 0, 7); ctx.fillStyle = '#c23a2e'; ctx.fill();
  // 建筑
  for (var i = 0; i < BUILDINGS.length; i++) {
    var b = BUILDINGS[i];
    rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, b.hall ? '#e8a63e' : (b.tower ? '#faf6ea' : '#f1e6d2'), 'rgba(70,50,40,0.65)');
    if (big) {
      ctx.fillStyle = '#22304a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + Math.round(W * 0.021) + 'px "Microsoft YaHei",sans-serif';
      var labelY = Z(b.z);
      if (b.d * s < 20) labelY = Z(b.z + b.d / 2) - 10;
      if (b.id !== 'lib_west' && b.id !== 'lib_east') ctx.fillText(b.name, X(b.x), labelY);
    }
  }
  if (big) {
    ctx.fillStyle = '#b8590c'; ctx.font = 'bold ' + Math.round(W * 0.022) + 'px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('✈ 波音737', X(0), Z(-128));
    ctx.fillStyle = '#ffffff'; ctx.fillText('瑞湖', X(60), Z(118));
    ctx.fillText('运动场', X(100), Z(-40));
    ctx.fillStyle = '#2b3a55'; ctx.fillText('南门', X(9), Z(-232));
    ctx.fillText('停车场', X(-62), Z(-184));
  }
  // 飞机小图标
  ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = Math.max(2, W / 130);
  ctx.beginPath(); ctx.moveTo(X(-11), Z(-112)); ctx.lineTo(X(11), Z(-124)); ctx.moveTo(X(-5), Z(-124)); ctx.lineTo(X(5), Z(-112)); ctx.stroke();
  // 任务点
  var q = QUESTS[questI];
  if (q) {
    var qr = big ? 10 : 7;
    ctx.beginPath(); ctx.arc(X(q.x), Z(q.z), qr, 0, 7); ctx.fillStyle = '#ffd24a'; ctx.fill();
    ctx.strokeStyle = '#1c2a44'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1c2a44'; ctx.font = 'bold ' + Math.round(qr * 1.4) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', X(q.x), Z(q.z) + 1);
  }
  // NPC
  for (i = 0; i < npcs.length; i++) {
    var n = npcs[i]; if (n.region) continue;
    ctx.fillStyle = n.gender === 'male' ? '#3f82ee' : '#f0709a';
    ctx.beginPath(); ctx.arc(X(n.g.position.x), Z(n.g.position.z), big ? 3.4 : 2.6, 0, 7); ctx.fill();
  }
  // 玩家箭头
  var px = X(player.x), pz = Z(player.z);
  var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  var ang = tourOn ? Math.atan2(camera.getWorldDirection(new THREE.Vector3()).x, -camera.getWorldDirection(new THREE.Vector3()).z) : Math.atan2(fx, fz);
  ctx.save(); ctx.translate(px, pz); ctx.rotate(ang);
  var ps = W / 40;
  ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#1c2a44'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -ps * 1.35); ctx.lineTo(ps * 0.9, ps * 0.95); ctx.lineTo(0, ps * 0.45); ctx.lineTo(-ps * 0.9, ps * 0.95); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawMinimap() {
  if (!mmCtx || hudHidden) return;
  var W = mmCv.width, H = mmCv.height;
  mmCtx.save();
  mmCtx.beginPath(); mmCtx.arc(W / 2, H / 2, W / 2 - 2, 0, 7); mmCtx.clip();
  drawMapTo(mmCtx, W, H, player.x, player.z, 118, false);
  mmCtx.restore();
  // N 指北
  mmCtx.fillStyle = 'rgba(20,28,44,0.85)';
  mmCtx.beginPath(); mmCtx.arc(W / 2, 15, 11, 0, 7); mmCtx.fill();
  mmCtx.fillStyle = '#ffd24a'; mmCtx.font = 'bold 14px Arial'; mmCtx.textAlign = 'center'; mmCtx.textBaseline = 'middle';
  mmCtx.fillText('N', W / 2, 16);
}
function drawBigMap() {
  if (!bmCtx) return;
  bmCtx.save();
  rrPath(bmCtx, 0, 0, bmCv.width, bmCv.height, 12); bmCtx.clip();
  drawMapTo(bmCtx, bmCv.width, bmCv.height, 0, -24, 470, true);
  bmCtx.restore();
}

// ============================== 新生手册 ==============================
function refreshBook() {
  var el = document.getElementById('book'); if (!el) return;
  var qlist = '';
  for (var i = 0; i < QUESTS.length; i++) {
    var cls = i < questI ? 'qdone' : (i === questI ? 'qcur' : '');
    qlist += '<li class="' + cls + '">' + QUESTS[i].icon + ' ' + QUESTS[i].t + (i < questI ? ' ✓' : '') + '</li>';
  }
  el.innerHTML = '<button id="bookClose">✕</button>' +
    '<h2>江苏航空职业技术学院 · 新生手册<small>3D 校园漫游</small></h2>' +
    '<h3>🏫 学校简介</h3>' +
    '<div>江苏省唯一一所航空类公办高职院校，2016 年成立，坐落于镇江新区瑞城路 88 号，北倚圌山、东临瑞湖，占地 700 余亩。校训：<b>厚德尚能 · 笃学敏行</b>。校内建有图文信息中心、波音 737 实训机、航空维修 / 无人机 / 航空服务等实训中心。</div>' +
    '<h3>🎯 校园打卡任务（' + Math.min(questI, QUESTS.length) + ' / ' + QUESTS.length + '）</h3><ul>' + qlist + '</ul>' +
    '<h3>🎮 操作说明</h3><table>' +
    '<tr><td>W A S D</td><td>走动（方向键也可以）</td></tr>' +
    '<tr><td>鼠标</td><td>转动视角（点击画面锁定鼠标，Esc 释放）</td></tr>' +
    '<tr><td>Shift / 空格</td><td>跑步 / 跳跃</td></tr>' +
    '<tr><td>E</td><td>进门、离开、拍照打卡</td></tr>' +
    '<tr><td>F</td><td>自动巡游（像坐观光车一样绕校园一圈）</td></tr>' +
    '<tr><td>N</td><td>切换雪景</td></tr>' +
    '<tr><td>B / M</td><td>打开本手册 / 校园大地图</td></tr>' +
    '<tr><td>1 2 3 4 / P</td><td>时间流速 1x·4x·8x·20x / 暂停时间</td></tr>' +
    '<tr><td>H</td><td>隐藏全部界面（方便截图）</td></tr></table>' +
    '<h3>💡 小贴士</h3><ul><li>所有建筑都能走进去：图文信息中心、教学楼、宿舍、食堂、实训中心、机库。</li><li>食堂饭点学生会排队打饭、坐下吃饭；操场清晨和傍晚有同学在跑步。</li><li>右上角可随时切换 清晨 / 白天 / 黄昏 / 夜晚，夜晚路灯和窗户会亮起来。</li></ul>';
  var bc = document.getElementById('bookClose');
  if (bc) bc.addEventListener('click', function () { toggleBook(false); });
}
function toggleBook(force) {
  bookOpen = (force === undefined) ? !bookOpen : !!force;
  var el = document.getElementById('book'); if (!el) return;
  el.style.display = bookOpen ? 'block' : 'none';
  var bb = document.getElementById('bookBtn'); if (bb) bb.className = bookOpen ? 'on' : '';
  if (bookOpen) {
    if (bigMapOn) toggleBigMap(false);
    refreshBook();
    if (document.exitPointerLock && locked) document.exitPointerLock();
  }
}
function toggleBigMap(force) {
  bigMapOn = (force === undefined) ? !bigMapOn : !!force;
  var el = document.getElementById('bigmapwrap'); if (!el) return;
  el.style.display = bigMapOn ? 'block' : 'none';
  var mb = document.getElementById('mapBtn'); if (mb) mb.className = bigMapOn ? 'on' : '';
  if (bigMapOn) {
    if (bookOpen) toggleBook(false);
    drawBigMap();
    if (document.exitPointerLock && locked) document.exitPointerLock();
  }
}

// ============================== HUD / 输入 ==============================
function toast(msg) {
  var t = document.getElementById('toast'); if (!t) return;
  t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { t.style.display = 'none'; }, 1900);
}
function locationName() {
  if (player.inBuilding) return buildingName(player.inBuilding);
  var marks = [[-15, -222, '南门'], [0, -118, '波音 737 广场'], [0, -160, '前广场'], [100, -40, '运动场'], [60, 150, '瑞湖 · 湖心亭'], [0, 170, '图文信息中心'], [90, 40, '学生食堂'], [-90, 0, '教学楼'], [-90, -80, '第二教学楼'], [-150, 70, '宿舍区'], [185, -40, '实训中心'], [185, 30, '机库'], [-62, -184, '停车场']];
  var best = null, bd = 38;
  for (var i = 0; i < marks.length; i++) {
    var d = dist2(player.x, player.z, marks[i][0], marks[i][1]);
    if (d < bd) { bd = d; best = marks[i][2]; }
  }
  return best || '校园道路';
}
var _hudCache = { clock: '', loc: '', q: '', prompt: '' };
function updateHud() {
  var m = Math.floor(clock.minute);
  var hh = Math.floor(m / 60) % 24, mm = m % 60;
  var ck = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ' · ' + DAYS[clock.day % 7] + (timePaused ? ' · ⏸ 暂停' : '') + ' · ' + clock.speed + 'x';
  if (ck !== _hudCache.clock) { _hudCache.clock = ck; var cp = document.getElementById('clockpill'); if (cp) cp.textContent = '🕙 ' + ck; }
  var ln = locationName();
  if (ln !== _hudCache.loc) { _hudCache.loc = ln; var loc = document.getElementById('loc'); if (loc) loc.textContent = ln; }
  var qh = '';
  var q = QUESTS[questI];
  if (!q) qh = '🎉 全部打卡完成，自由漫游吧！';
  else {
    var d = Math.round(dist2(player.x, player.z, q.x, q.z));
    var near = d <= q.r && !player.inBuilding;
    qh = q.icon + ' ' + q.t + (near ? ' <b class="done">已到达</b>' : ' <b>' + d + ' m</b>');
  }
  if (qh !== _hudCache.q) { _hudCache.q = qh; var qb = document.getElementById('qbar'); if (qb) qb.innerHTML = qh; }
  var pt = promptText || '';
  if (pt !== _hudCache.prompt) {
    _hudCache.prompt = pt;
    var pr = document.getElementById('prompt');
    if (pr) { if (pt) { pr.style.display = 'block'; pr.innerHTML = pt; } else pr.style.display = 'none'; }
  }
}
function setSpeed(s) {
  clock.speed = s;
  document.querySelectorAll('.sp').forEach(function (x) { x.className = parseFloat(x.getAttribute('data-s')) === s ? 'sp on' : 'sp'; });
}
function initAudioOnce() { AudioSys.init(); AudioSys.resume(); }

document.getElementById('snowBtn').addEventListener('click', function () { snowOn = !snowOn; applySnowState(); });
document.getElementById('tourBtn').addEventListener('click', function () { initAudioOnce(); setTour(!tourOn); });
document.getElementById('bookBtn').addEventListener('click', function () { toggleBook(); });
document.getElementById('mapBtn').addEventListener('click', function () { toggleBigMap(); });
document.getElementById('soundBtn').addEventListener('click', function () {
  initAudioOnce(); var m = AudioSys.toggle();
  this.textContent = m ? '🔇' : '🔊'; this.className = m ? 'on' : '';
});
document.getElementById('fsBtn').addEventListener('click', function () {
  try { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); } catch (e) {}
});
document.getElementById('helpBtn').addEventListener('click', function () { toggleBook(true); });
document.querySelectorAll('.tp').forEach(function (b) {
  b.addEventListener('click', function () {
    clock.minute = parseFloat(b.getAttribute('data-h')) * 60;
    toast('时间切换到 ' + b.textContent.trim());
  });
});
document.querySelectorAll('.sp').forEach(function (b) {
  b.addEventListener('click', function () { setSpeed(parseFloat(b.getAttribute('data-s'))); });
});
renderer.domElement.addEventListener('click', function () {
  initAudioOnce();
  if (!bookOpen && !bigMapOn && !tourOn) renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', function () {
  locked = document.pointerLockElement === renderer.domElement;
  document.getElementById('start').style.display = (locked || tourOn) ? 'none' : 'block';
});
document.addEventListener('mousemove', function (e) {
  if (!locked || tourOn) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = clamp(player.pitch, -1.45, 1.45);
});
document.addEventListener('keydown', function (e) {
  keys[e.code] = true;
  if (e.repeat) return;
  initAudioOnce();
  if (e.code === 'KeyN') { snowOn = !snowOn; applySnowState(); toast(snowOn ? '❄ 雪景开启' : '☀️ 雪景关闭'); }
  if (e.code === 'KeyF') setTour(!tourOn);
  if (e.code === 'KeyB') toggleBook();
  if (e.code === 'KeyM') toggleBigMap();
  if (e.code === 'KeyH') { hudHidden = !hudHidden; document.body.classList.toggle('nohud', hudHidden); }
  if (e.code === 'KeyP') { timePaused = !timePaused; toast(timePaused ? '⏸ 时间已暂停' : '▶ 时间继续'); }
  if (e.code === 'Digit1') setSpeed(1);
  if (e.code === 'Digit2') setSpeed(4);
  if (e.code === 'Digit3') setSpeed(8);
  if (e.code === 'Digit4') setSpeed(20);
  if (e.code === 'Escape') { if (bookOpen) toggleBook(false); if (bigMapOn) toggleBigMap(false); }
});
document.addEventListener('keyup', function (e) { keys[e.code] = false; });

// ============================== 主循环 ==============================
createNpcs();
applySnowState();
refreshQuestMarker();
if (tourOn) {
  document.getElementById('start').style.display = 'none';
  document.getElementById('cross').style.display = 'none';
  document.getElementById('touring').style.display = 'block';
  document.getElementById('tourBtn').className = 'on';
}
if (bookOpen) toggleBook(true);
if (DBG.map) toggleBigMap(true);
if (DBG.ff > 0) {
  try {
    var ffdt = DBG.ffdt || 0.08;
    for (var fi = 0; fi < DBG.ff; fi++) {
      var gd = ffdt * clock.speed;
      clock.minute += gd / 60;
      if (clock.minute >= 1440) { clock.minute -= 1440; clock.day++; }
      dtGame = gd;
      for (var ni = 0; ni < npcs.length; ni++) updateNpc(npcs[ni], gd);
      updateJoggers(gd);
    }
    DBG.ffErr = 'ok';
  } catch (e) { DBG.ffErr = 'ERR ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(0, 3).join(' | '); }
}
var lastT = performance.now(), frameN = 0;
var BELLS = [480, 720, 840, 1110, 1200];
function loop() {
  requestAnimationFrame(loop);
  var now = performance.now();
  var dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  frameN++;
  var prevM = clock.minute;
  if (!timePaused) clock.minute += dt * clock.speed / 60;
  if (clock.minute >= 1440) { clock.minute -= 1440; clock.day++; }
  if (!timePaused) {
    for (var bi = 0; bi < BELLS.length; bi++) {
      if (prevM < BELLS[bi] && clock.minute >= BELLS[bi] && clock.minute - prevM < 40) { AudioSys.chime(); toast('🔔 铃声响了'); }
    }
  }
  dtGame = timePaused ? 0 : dt * clock.speed;
  updateDayNight();
  updateSnow(dt);
  updateClouds(dt);
  promptText = null;
  if (tourOn) updateTour(dt); else updatePlayer(dt);
  for (var i = 0; i < npcs.length; i++) updateNpc(npcs[i], dtGame);
  for (var vi = 0; vi < npcs.length; vi++) {
    var nv = npcs[vi];
    var vd = dist2(player.x, player.z, nv.g.position.x, nv.g.position.z);
    nv.g.visible = !!((vd < 62) || (player.inBuilding && nv.region === player.inBuilding));
  }
  updateJoggers(dtGame);
  if (!tourOn) updateQuests(dt);
  player._ePrev = !!keys['KeyE'];
  updateHud();
  if (frameN % 4 === 0) drawMinimap();
  if (bigMapOn && frameN % 12 === 0) drawBigMap();
  if (window.__flag) window.__flag.rotation.z = Math.sin(now / 500) * 0.08;
  if (window.__banners) window.__banners.forEach(function (b, k) { b.rotation.z = Math.sin(now / 900 + k * 1.3) * 0.02; });
  AudioSys.update(dt, clock.minute / 60, snowOn);
  if (frameN === 1 || frameN % 12 === 0) renderer.shadowMap.needsUpdate = true;
  if (DBG.diag && frameN % 4 === 0) {
    var dEl = document.getElementById('diag');
    if (!dEl) { dEl = document.createElement('div'); dEl.id = 'diag'; dEl.style.cssText = 'position:fixed;left:8px;top:260px;z-index:99;color:#fff;background:rgba(0,0,0,.7);font:12px monospace;padding:6px;max-width:640px;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(dEl); }
    var ss = npcs.slice(0, 8).map(function (n) { return n.idx + ' ' + n.act + ' reg=' + n.region + ' pose=' + (n.goal ? n.goal.pose : '-') + ' rotx=' + n.g.rotation.x.toFixed(2) + ' pos=' + n.g.position.x.toFixed(1) + ',' + n.g.position.y.toFixed(2) + ',' + n.g.position.z.toFixed(1) + ' seat=' + n.seated + ' path=' + n.path.join('>'); }).join('\n');
    var _vm = 0, _vs = 0; scene.traverseVisible(function (o) { if (o.isMesh) _vm++; else if (o.isSprite) _vs++; });
    dEl.textContent = 't=' + clock.minute.toFixed(1) + ' spd=' + clock.speed + ' frame=' + frameN + ' dtGame=' + dtGame.toFixed(3) + ' ff=' + DBG.ffErr + '\ncalls=' + renderer.info.render.calls + ' tris=' + renderer.info.render.triangles + ' vm=' + _vm + ' vs=' + _vs + ' merge=' + (window.__mergeStat ? window.__mergeStat.before + '->' + window.__mergeStat.after : '-') + '\nqueue=' + cafeQueue.length + ' seatsUsed=' + Object.keys(seatUsed).length + '\n' + ss;
  }
  renderer.render(scene, camera);
}
loop();
})();
