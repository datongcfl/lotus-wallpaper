(() => {
  'use strict';

  const canvas = document.getElementById('lotus');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: true,
    powerPreference: 'high-performance'
  });

  if (!gl) {
    console.error('WebGL2 is required for the lotus wallpaper.');
    return;
  }

  const shaders = window.LotusShaders;
  const loopSeconds = 30;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const timeParameter = new URLSearchParams(window.location.search).get('time');
  let forcedTime = timeParameter === null ? null : Number(timeParameter);
  if (!Number.isFinite(forcedTime)) forcedTime = null;
  let frameCount = 0;
  let fpsSampleStart = performance.now();
  let fpsSampleFrames = 0;
  let targets = null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  function program(vertexSource, fragmentSource) {
    const result = gl.createProgram();
    gl.attachShader(result, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(result, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(result));
    }
    return result;
  }

  function uniform(programObject, name) {
    return gl.getUniformLocation(programObject, name);
  }

  function makeFullscreenGeometry() {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  }

  function makePetalGeometry() {
    const across = 44;
    const along = 58;
    const vertices = [];
    const indices = [];
    for (let y = 0; y <= along; y += 1) {
      for (let x = 0; x <= across; x += 1) {
        vertices.push(x / across * 2 - 1, y / along);
      }
    }
    for (let y = 0; y < along; y += 1) {
      for (let x = 0; x < across; x += 1) {
        const a = y * (across + 1) + x;
        const b = a + 1;
        const c = a + across + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: indices.length };
  }

  function makePollenGeometry() {
    const data = [];
    const goldenAngle = 2.399963;
    for (let i = 0; i < 112; i += 1) {
      const seed = ((i * 47) % 113) / 112;
      const radius = 0.045 + 0.24 * Math.sqrt((i + 0.5) / 112);
      const height = 0.02 + 0.15 * (0.5 + 0.5 * Math.sin(i * 12.9898));
      data.push(i * goldenAngle, radius, height, seed);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vao, count: data.length / 4 };
  }

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const range = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * range, -1,
      0, 0, 2 * far * near * range, 0
    ]);
  }

  function normalize(v) {
    const length = Math.hypot(v[0], v[1], v[2]);
    return v.map(value => value / length);
  }

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function lookAt(eye, target, up) {
    const z = normalize(eye.map((value, index) => value - target[index]));
    const x = normalize(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ]);
  }

  function multiply(a, b) {
    const out = new Float32Array(16);
    for (let column = 0; column < 4; column += 1) {
      for (let row = 0; row < 4; row += 1) {
        let value = 0;
        for (let k = 0; k < 4; k += 1) value += a[k * 4 + row] * b[column * 4 + k];
        out[column * 4 + row] = value;
      }
    }
    return out;
  }

  function smootherstep(value) {
    const x = Math.max(0, Math.min(1, value));
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  function bloomAt(time) {
    const phase = (time / loopSeconds) % 1;
    if (phase < 0.10) return 0;
    if (phase < 0.72) return smootherstep((phase - 0.10) / 0.62);
    if (phase < 0.86) return 1;
    return 1 - smootherstep((phase - 0.86) / 0.14);
  }

  function createTexture(width, height) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return texture;
  }

  function createFramebuffer(texture, depth) {
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Framebuffer is incomplete.');
    }
    return framebuffer;
  }

  function resize() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
    const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    if (targets) {
      targets.textures.forEach(texture => gl.deleteTexture(texture));
      targets.framebuffers.forEach(framebuffer => gl.deleteFramebuffer(framebuffer));
      gl.deleteRenderbuffer(targets.depth);
    }
    const scene = createTexture(width, height);
    const ping = createTexture(width, height);
    const bloom = createTexture(width, height);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    const framebuffers = [createFramebuffer(scene, depth), createFramebuffer(ping), createFramebuffer(bloom)];
    targets = { scene, ping, bloom, depth, textures: [scene, ping, bloom], framebuffers };
  }

  const fullscreenVao = makeFullscreenGeometry();
  const petalsGeometry = makePetalGeometry();
  const pollenGeometry = makePollenGeometry();
  const backgroundProgram = program(shaders.fullscreenVertex, shaders.backgroundFragment);
  const petalProgram = program(shaders.petalVertex, shaders.petalFragment);
  const pollenProgram = program(shaders.pollenVertex, shaders.pollenFragment);
  const blurProgram = program(shaders.fullscreenVertex, shaders.blurFragment);
  const compositeProgram = program(shaders.fullscreenVertex, shaders.compositeFragment);

  const petals = [];
  const rings = [
    { level: 0.00, count: 16, offset: 0.02 },
    { level: 0.18, count: 14, offset: 0.15 },
    { level: 0.36, count: 12, offset: 0.25 },
    { level: 0.52, count: 11, offset: 0.08 },
    { level: 0.68, count: 9, offset: 0.19 },
    { level: 0.82, count: 8, offset: 0.34 },
    { level: 0.94, count: 6, offset: 0.47 }
  ];
  rings.forEach((ring, ringIndex) => {
    for (let i = 0; i < ring.count; i += 1) {
      const seed = ((i * 37 + ringIndex * 19) % 101) / 100;
      const angle = Math.PI * 2 * i / ring.count + ring.offset + (seed - 0.5) * 0.075;
      petals.push({ ring: ring.level, seed, angle, depth: Math.sin(angle) });
    }
  });
  petals.sort((a, b) => b.depth - a.depth);

  function drawFullscreen(programObject) {
    gl.useProgram(programObject);
    gl.bindVertexArray(fullscreenVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function setupDebugPanel() {
    debug.enabled = true;
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;top:12px;left:12px;z-index:99;background:rgba(10,14,16,0.78);border:1px solid rgba(255,255,255,0.15);border-radius:10px;padding:12px 14px;color:#e8eef0;font:12px/1.6 system-ui,sans-serif;width:230px;backdrop-filter:blur(4px);';
    panel.innerHTML = '<div style="font-weight:600;margin-bottom:8px">镜头调试</div>';
    const fields = [
      { key: 'open', label: '盛开度 open', min: 0, max: 1, step: 0.01 },
      { key: 'eyeY', label: '相机高度 eyeY', min: -4.5, max: 2.5, step: 0.05 },
      { key: 'eyeZ', label: '相机距离 eyeZ', min: 1.5, max: 5.5, step: 0.05 },
      { key: 'targetY', label: '注视高度 targetY', min: -1, max: 1.5, step: 0.05 }
    ];
    const sssFields = [
      { key: 'sssDistortion', label: 'SSS 环绕', min: 0, max: 1, step: 0.01 },
      { key: 'sssPower', label: 'SSS 衰减', min: 0.2, max: 6, step: 0.05 },
      { key: 'sssScale', label: 'SSS 强度', min: 0, max: 2, step: 0.01 },
      { key: 'sssAmbient', label: 'SSS 保底', min: 0, max: 1, step: 0.01 }
    ];
    function addRow(field) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px';
      const label = document.createElement('span');
      label.style.cssText = 'flex:0 0 92px;opacity:0.85';
      label.textContent = field.label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = field.min;
      input.max = field.max;
      input.step = field.step;
      input.value = debug[field.key];
      input.style.cssText = 'flex:1';
      const value = document.createElement('span');
      value.style.cssText = 'flex:0 0 44px;text-align:right;font-variant-numeric:tabular-nums';
      value.textContent = Number(debug[field.key]).toFixed(2);
      input.addEventListener('input', () => {
        debug[field.key] = Number(input.value);
        value.textContent = Number(input.value).toFixed(2);
      });
      row.appendChild(label);
      row.appendChild(input);
      row.appendChild(value);
      panel.appendChild(row);
    }
    fields.forEach(addRow);
    const divisor = document.createElement('div');
    divisor.style.cssText = 'border-top:1px solid rgba(255,255,255,0.15);margin:8px 0;font-weight:600';
    divisor.textContent = '次表面散射 SSS';
    panel.appendChild(divisor);
    sssFields.forEach(addRow);
    document.body.appendChild(panel);
  }

  function render(timestamp) {
    resize();
    pointer.x += (pointer.targetX - pointer.x) * 0.035;
    pointer.y += (pointer.targetY - pointer.y) * 0.035;
    const time = forcedTime === null ? (timestamp / 1000) % loopSeconds : forcedTime % loopSeconds;
    const loopAngle = time / loopSeconds * Math.PI * 2;
    let open = bloomAt(time);
    let eye;
    let cameraTarget;
    if (debug.enabled) {
      open = debug.open;
      eye = [pointer.x * 0.20, debug.eyeY, debug.eyeZ];
      cameraTarget = [0, debug.targetY, 0.5];
    } else {
      eye = [
        pointer.x * 0.20 + Math.sin(loopAngle) * 0.035,
        (1 - open) * -3.2 + open * -1.4,
        (1 - open) * 3.9 + open * 4.3
      ];
      cameraTarget = [0, (1 - open) * 0.34 + open * -0.15, 0.50 + (1 - open) * 0.22];
    }
    const projection = perspective(34 * Math.PI / 180, canvas.width / canvas.height, 0.1, 20);
    const view = lookAt(eye, cameraTarget, [0, 0, 1]);
    const viewProjection = multiply(projection, view);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.framebuffers[0]);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(backgroundProgram);
    gl.uniform2f(uniform(backgroundProgram, 'uResolution'), canvas.width, canvas.height);
    gl.uniform1f(uniform(backgroundProgram, 'uTime'), time);
    gl.uniform1f(uniform(backgroundProgram, 'uOpen'), open);
    drawFullscreen(backgroundProgram);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(petalProgram);
    gl.bindVertexArray(petalsGeometry.vao);
    gl.uniformMatrix4fv(uniform(petalProgram, 'uViewProjection'), false, viewProjection);
    gl.uniform3fv(uniform(petalProgram, 'uCameraPosition'), eye);
    gl.uniform1f(uniform(petalProgram, 'uTime'), time);
    gl.uniform1f(uniform(petalProgram, 'uOpen'), open);
    gl.uniform1f(uniform(petalProgram, 'uSssDistortion'), debug.sssDistortion);
    gl.uniform1f(uniform(petalProgram, 'uSssPower'), debug.sssPower);
    gl.uniform1f(uniform(petalProgram, 'uSssScale'), debug.sssScale);
    gl.uniform1f(uniform(petalProgram, 'uSssAmbient'), debug.sssAmbient);
    gl.uniform3f(uniform(petalProgram, 'uSssColor'), 0.85, 0.18, 0.30);
    petals.forEach(petal => {
      gl.uniform1f(uniform(petalProgram, 'uAngle'), petal.angle);
      gl.uniform1f(uniform(petalProgram, 'uRing'), petal.ring);
      gl.uniform1f(uniform(petalProgram, 'uSeed'), petal.seed);
      gl.drawElements(gl.TRIANGLES, petalsGeometry.count, gl.UNSIGNED_SHORT, 0);
    });

    // 花蕊已关闭:不绘制花粉
    // gl.disable(gl.DEPTH_TEST);
    // gl.useProgram(pollenProgram);
    // gl.bindVertexArray(pollenGeometry.vao);
    // gl.uniformMatrix4fv(uniform(pollenProgram, 'uViewProjection'), false, viewProjection);
    // gl.uniform1f(uniform(pollenProgram, 'uTime'), time);
    // gl.uniform1f(uniform(pollenProgram, 'uOpen'), open);
    // gl.uniform1f(uniform(pollenProgram, 'uPixelRatio'), Math.min(window.devicePixelRatio || 1, 1.5));
    // gl.drawArrays(gl.POINTS, 0, pollenGeometry.count);

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.framebuffers[1]);
    gl.useProgram(blurProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets.scene);
    gl.uniform1i(uniform(blurProgram, 'uImage'), 0);
    gl.uniform2f(uniform(blurProgram, 'uDirection'), 1 / canvas.width, 0);
    gl.uniform1f(uniform(blurProgram, 'uExtract'), 1);
    drawFullscreen(blurProgram);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.framebuffers[2]);
    gl.bindTexture(gl.TEXTURE_2D, targets.ping);
    gl.uniform2f(uniform(blurProgram, 'uDirection'), 0, 1 / canvas.height);
    gl.uniform1f(uniform(blurProgram, 'uExtract'), 0);
    drawFullscreen(blurProgram);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(compositeProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets.scene);
    gl.uniform1i(uniform(compositeProgram, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, targets.bloom);
    gl.uniform1i(uniform(compositeProgram, 'uBloom'), 1);
    gl.uniform1f(uniform(compositeProgram, 'uTime'), time);
    drawFullscreen(compositeProgram);

    frameCount += 1;
    fpsSampleFrames += 1;
    if (timestamp - fpsSampleStart >= 1000) {
      window.__LOTUS_DEBUG__.fps = fpsSampleFrames * 1000 / (timestamp - fpsSampleStart);
      fpsSampleStart = timestamp;
      fpsSampleFrames = 0;
    }
    window.__LOTUS_DEBUG__.ready = true;
    window.__LOTUS_DEBUG__.frameCount = frameCount;
    window.__LOTUS_DEBUG__.time = time;
    window.__LOTUS_DEBUG__.bloom = open;
    requestAnimationFrame(render);
  }

  window.addEventListener('pointermove', event => {
    pointer.targetX = event.clientX / window.innerWidth * 2 - 1;
    pointer.targetY = 1 - event.clientY / window.innerHeight * 2;
  });
  window.addEventListener('pointerleave', () => {
    pointer.targetX = 0;
    pointer.targetY = 0;
  });

  const debug = { enabled: false, open: 1, eyeY: 0.7, eyeZ: 2.6, targetY: 0.15, sssDistortion: 0.35, sssPower: 2.0, sssScale: 0.78, sssAmbient: 0.0 };
  if (new URLSearchParams(window.location.search).get('debug') === '1') setupDebugPanel();

  window.__LOTUS_DEBUG__ = {
    ready: false,
    frameCount: 0,
    fps: 0,
    time: 0,
    bloom: 0,
    loopSeconds,
    setTime(value) { forcedTime = Number.isFinite(value) ? value : null; },
    resume() { forcedTime = null; }
  };

  requestAnimationFrame(render);
})();
