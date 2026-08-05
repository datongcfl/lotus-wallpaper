window.LotusShaders = {
  fullscreenVertex: `#version 300 es
    layout(location=0) in vec2 aPosition;
    out vec2 vUv;
    void main() {
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `,

  backgroundFragment: `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uOpen;
    out vec4 outColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 p = vUv - 0.5;
      p.x *= uResolution.x / uResolution.y;
      float radial = length(p * vec2(0.82, 1.0));
      vec3 ink = vec3(0.004, 0.014, 0.016);
      vec3 plum = vec3(0.030, 0.055, 0.060);
      vec3 color = mix(ink, plum, smoothstep(0.9, 0.06, radial) * 0.55);
      // 花心后方柔和的冷色光晕，随花开合呼吸：开时更亮、扩散更广；合时收敛
      float haloBreathe = mix(0.35, 1.0, uOpen);
      float haloSpread = mix(3.4, 2.0, uOpen);
      color += vec3(0.05, 0.10, 0.11) * exp(-radial * radial * haloSpread) * 0.5 * haloBreathe;

      float halo = exp(-dot(p - vec2(-0.06, 0.04), p - vec2(-0.06, 0.04)) * 3.6);
      color += vec3(0.12, 0.025, 0.052) * halo * 0.42;
      float floorMask = smoothstep(-0.06, -0.42, p.y);
      float radius = length(vec2(p.x, (p.y + 0.34) * 3.8));
      float ripple = pow(0.5 + 0.5 * cos(radius * 38.0 - uTime * 0.261799), 18.0);
      // 未盛开时水面涟漪更清晰起伏,盛开后趋于平静
      float rippleStrength = mix(0.30, 0.12, smoothstep(0.0, 0.5, uOpen));
      color += vec3(0.055, 0.09, 0.075) * ripple * floorMask * exp(-radius * 2.6) * rippleStrength;

      // 背景金色浮尘已移除
      // vec2 dustGrid = (p + vec2(2.4, 1.7)) * 28.0;
      // vec2 cell = floor(dustGrid);
      // vec2 local = fract(dustGrid) - 0.5;
      // vec2 offset = vec2(hash21(cell + 3.1), hash21(cell + 17.7)) - 0.5;
      // offset *= 0.68;
      // offset.y += sin(uTime * 0.261799 + hash21(cell + 7.0) * 6.28318) * 0.05;
      // float moteSize = mix(0.03, 0.08, hash21(cell + 29.0));
      // float mote = 1.0 - smoothstep(moteSize, moteSize * 2.5, length(local - offset));
      // mote *= step(0.93, hash21(cell + 41.0));
      // float twinkle = 0.35 + 0.65 * sin(uTime * 0.523599 + hash21(cell + 7.0) * 6.28318);
      // color += vec3(0.52, 0.31, 0.22) * mote * max(twinkle, 0.0) * (1.0 - floorMask) * 0.42;

      // 雾气层：大尺度柔和明暗缓慢流动，增加纵深与氛围；越靠近花越淡以突出主体
      float mist = 0.5 + 0.28 * sin(p.y * 2.2 + uTime * 0.05)
                       + 0.18 * sin(p.x * 3.1 - uTime * 0.035 + p.y * 1.7)
                       + 0.12 * sin((p.x + p.y) * 5.0 + uTime * 0.06);
      mist *= 0.5 + 0.5 * exp(-radial * radial * 1.2);
      color += vec3(0.05, 0.09, 0.10) * mist * 0.16;

      color *= smoothstep(1.15, 0.30, radial);
      outColor = vec4(color, 1.0);
    }
  `,

  petalVertex: `#version 300 es
    precision highp float;
    layout(location=0) in vec2 aUv;
    uniform mat4 uViewProjection;
    uniform float uTime;
    uniform float uOpen;
    uniform float uAngle;
    uniform float uRing;
    uniform float uSeed;
    out vec2 vPetalUv;
    out vec3 vWorldPosition;
    out vec3 vWorldNormal;
    out float vRing;
    out float vSeed;
    out float vOpen;

    const float PI = 3.14159265359;

    float stagedOpen(float v) {
      float jitter = (fract(uSeed * 917.31) - 0.5) * 0.30;
      float lag = v * 0.18;
      float openStart = uRing * 0.42 + jitter + lag;
      float openEnd = 0.62 + uRing * 0.42 + jitter * 0.5 + lag;
      float t = smoothstep(openStart, openEnd, uOpen);
      // 每片花瓣用不同的缓动指数，打破"同步机械"的展开感
      float ease = mix(2.0, 3.6, fract(uSeed * 11.3));
      float organic = pow(t, ease);
      // 开合过程中的轻微"呼吸"颤动，随盛开逐渐安定
      organic *= 1.0 + 0.03 * sin(uTime * 0.7 + uSeed * 43.0) * (1.0 - organic);
      return clamp(organic, 0.0, 1.0);
    }

    vec3 petalPosition(vec2 uv) {
      float u = uv.x;
      float v = uv.y;
      float petalPhase = sin(uTime * 0.261799 + uSeed * 6.28318);
      float localOpen = stagedOpen(v);
      float opening = mix(0.13 + 0.11 * uRing, 0.72 - 0.10 * uRing - 0.14 * uRing * uRing, localOpen);
      float length = mix(1.72, 0.78, uRing) * (0.97 + 0.045 * sin(uSeed * 19.0));
      // 形状变体：按 uSeed 选 3 种轮廓（宽圆/尖长/窄卷），打破"每片一样"
      float shape = floor(uSeed * 3.0);
      float wide = shape < 1.0 ? 1.10 : (shape < 2.0 ? 1.0 : 0.82);
      float taper = shape < 1.0 ? 0.0 : (shape < 2.0 ? 0.15 : 0.35);
      float curliness = shape < 1.0 ? 0.8 : (shape < 2.0 ? 1.0 : 1.35);
      float widthProfile = pow(max(sin(PI * v), 0.0), 0.68) * (1.0 - 0.10 * v) * (1.0 - taper * v * v);
      // A. 花瓣轮廓解析化：沿半径由宽到尖的优雅收窄（借鉴 iq 的 pow(h,r) 衰减），尖端更圆润
      float contour = pow(1.0 - v, 0.30) * (0.72 + 0.28 * v);
      widthProfile *= 0.72 + 0.28 * contour;
      float tipTaper = 1.0 - 0.13 * pow(v, 2.4);
      widthProfile *= tipTaper;
      float halfWidth = mix(0.54, 0.22, uRing) * widthProfile * wide;
      halfWidth *= 0.95 + 0.08 * cos(uSeed * 23.0);
      halfWidth *= mix(0.62 + 0.08 * uRing, 1.0, localOpen);
      // 边缘波浪：按 v 起伏，打破光滑笔直的轮廓，更接近真花瓣
      float edgeWave = 1.0 + 0.07 * sin(v * PI * 5.0 + uSeed * 6.28318)
                           + 0.03 * sin(v * PI * 9.0 + uSeed * 12.56637 + 1.7);
      halfWidth *= edgeWave * mix(0.6, 1.0, localOpen);

      // 整朵花缓慢的呼吸胀缩：让整体轮廓轻缓伸缩（约21秒一周），而非仅花瓣展开
      float breath = 1.0 + 0.03 * sin(uTime * 0.30) + 0.008 * sin(uTime * 0.60 + uSeed * 6.28318);
      float radial = length * v * opening * breath;
      radial += 0.035 * u * u * sin(PI * v) * (1.0 - uRing);
      float rootLift = mix(0.035, 0.42, uRing);
      float canopy = mix(0.22, 0.50, uRing) * sin(PI * v) * mix(0.60, 1.0, localOpen);
      float upright = length * v * (1.0 - opening) * mix(0.78, 1.15, uRing);
      float edgeCup = u * u * widthProfile * mix(0.15, 0.09, uRing) * mix(0.35, 1.0, localOpen) * curliness;
      float tipCurl = pow(v, 4.0) * mix(0.16, 0.30, uRing) * mix(0.30, 1.0, localOpen) * curliness;
      float z = rootLift + canopy + upright + edgeCup + tipCurl;
      float petalPhase2 = sin(uTime * 0.523599 + uSeed * 12.56637);
      z += (0.024 * petalPhase + 0.009 * petalPhase2) * v * (0.35 + uRing);
      float frillSideFade = 1.0 - smoothstep(0.55, 0.95, abs(u));
      float facing = abs(sin(uAngle));
      float frill = (sin(u * 9.42478 + uSeed * 6.28318) * 0.022
                  + sin(u * 15.70796 + uSeed * 9.42478) * 0.007) * pow(v, 3.0)
                  * frillSideFade * mix(0.1, 1.0, facing);
      z += frill * mix(0.25, 1.0, localOpen);
      z += 0.02 * sin(u * 4.0 + uSeed * 6.28318) * sin(3.14159 * v) * mix(0.3, 1.0, localOpen);

      float angle = uAngle + 0.012 * petalPhase * (1.0 - 0.45 * uRing);
      // B. 多层相位错位（借鉴 SDF 莲花的旋转分层）：每层花瓣带不同的旋转相位，
      //    随开合轻微转动，让各层错开、强化层叠与纵深
      float layerPhase = uRing * 0.30 * sin(uTime * 0.261799 + uRing * 5.0 + 0.7);
      angle += layerPhase * mix(0.3, 1.0, localOpen) * (0.5 + 0.5 * sin(uSeed * 9.0));
      vec3 forward = vec3(cos(angle), sin(angle), 0.0);
      vec3 side = vec3(-sin(angle), cos(angle), 0.0);
      vec3 world = forward * radial + side * (u * halfWidth);
      world.z = z;
      // 花苞轻荡:未盛开时花苞在水面轻微漂浮(纵向呼吸为主),盛开后趋于稳定;
      // 横向摆动刻意收敛,避免花整体左右偏荡带来"单方向偏"感
      float sway = 1.0 - smoothstep(0.0, 0.45, localOpen);
      world.y += (0.04 * sin(uTime * 0.35 + 1.3) + 0.012 * sin(uTime * 0.6 + uSeed * 6.28318)) * sway;
      world.z += 0.02 * sin(uTime * 0.5 + uSeed * 3.0) * sway;
      return world;
    }

    void main() {
      vec3 world = petalPosition(aUv);
      vec2 sampleUv = vec2(aUv.x, clamp(aUv.y, 0.006, 0.994));
      float du = 0.006;
      float dv = 0.003;
      vec3 tangentU = petalPosition(vec2(clamp(sampleUv.x + du, -1.0, 1.0), sampleUv.y));
      tangentU -= petalPosition(vec2(clamp(sampleUv.x - du, -1.0, 1.0), sampleUv.y));
      vec3 tangentV = petalPosition(vec2(sampleUv.x, min(sampleUv.y + dv, 0.997)));
      tangentV -= petalPosition(vec2(sampleUv.x, max(sampleUv.y - dv, 0.003)));
      vec3 normal = normalize(cross(tangentV, tangentU));
      if (normal.z < 0.0) normal *= -1.0;

      vPetalUv = aUv;
      vWorldPosition = world;
      vWorldNormal = normal;
      vRing = uRing;
      vSeed = uSeed;
      vOpen = stagedOpen(aUv.y);
      gl_Position = uViewProjection * vec4(world, 1.0);
    }
  `,

  petalFragment: `#version 300 es
    precision highp float;
    in vec2 vPetalUv;
    in vec3 vWorldPosition;
    in vec3 vWorldNormal;
    in float vRing;
    in float vSeed;
    in float vOpen;
    uniform vec3 uCameraPosition;
    // 次表面散射参数（Jensen wrap 模型）
    uniform float uSssDistortion; // 光在花瓣内的环绕/散射范围
    uniform float uSssPower;      // 衰减陡峭度
    uniform float uSssScale;      // 整体透光强度
    uniform float uSssAmbient;    // 环境保底光（遮蔽处的最小内透）
    uniform vec3 uSssColor;       // 内透色
    out vec4 outColor;

    void main() {
      vec3 normal = normalize(vWorldNormal);
      if (!gl_FrontFacing) normal *= -1.0;
      vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
      vec3 lightDirection = normalize(vec3(-0.55, -0.38, 1.0));

      float u = vPetalUv.x;
      float v = vPetalUv.y;
      float edgeDistance = 1.0 - abs(u);
      float silhouette = smoothstep(0.0, 0.075, edgeDistance);
      float root = pow(1.0 - v, 1.7);
      float ndl = dot(normal, lightDirection);
      float wrap = ndl * 0.5 + 0.5;
      float diffuse = 0.32 + 0.68 * wrap * wrap;
      float backLight = pow(clamp(-ndl * 0.5 + 0.5, 0.0, 1.0), 1.5);
      float rim = pow(1.0 - abs(dot(normal, viewDirection)), 2.4);
      float specular = pow(max(dot(reflect(-lightDirection, normal), viewDirection), 0.0), 42.0);
      // 次表面散射：花瓣越薄（边缘/尖端）透光越强，泛出内透色
      float thin = (1.0 - smoothstep(0.0, 0.55, edgeDistance)) * mix(0.4, 1.0, v);
      // Jensen wrap 模型：distortion 让光在花瓣内"环绕"到背光侧，power 控制衰减，ambient 保底
      float sssWrap = clamp(dot(normal, lightDirection) + uSssDistortion, 0.0, 1.0);
      sssWrap = mix(uSssAmbient, 1.0, sssWrap);
      float sss = pow(sssWrap, uSssPower) * uSssScale * thin;
      vec3 sssColor = uSssColor;

      vec3 deepRose = vec3(0.48, 0.035, 0.135);
      vec3 blossom = vec3(0.95, 0.34, 0.50);
      vec3 pearl = vec3(1.0, 0.77, 0.80);
      vec3 base = mix(deepRose, blossom, smoothstep(0.03, 0.65, v));
      base = mix(base, pearl, smoothstep(0.48, 1.0, v) * (0.72 + 0.24 * abs(u)));
      base *= 0.94 + 0.06 * sin(vSeed * 31.0);
      // 层明度递进(解决花心糊层):内层(ring≈0)更暗更浓,外层更浅,
      // 由内到外形成可控的明度阶梯,让多层叠加既厚重又可辨
      float ringLift = smoothstep(0.0, 0.55, vRing);
      float layerDepth = mix(0.80, 1.0, ringLift);
      base *= layerDepth;
      vec3 darkCore = vec3(0.30, 0.02, 0.09);
      base = mix(base, darkCore, (1.0 - ringLift) * 0.32);
      // 每片花瓣独立的明暗/冷暖变化，打破"每片都一样"的规则感
      float petalTone = 0.86 + 0.28 * fract(sin(vSeed * 12.9898) * 43758.5453);
      base *= petalTone;

      float midrib = exp(-abs(u) * 34.0) * smoothstep(0.06, 0.34, v);
      float branchWave = abs(sin((v * 9.0 - pow(abs(u), 0.72) * 4.2) * 3.14159));
      float sideVeins = pow(1.0 - branchWave, 17.0) * smoothstep(0.08, 0.55, abs(u));
      sideVeins *= smoothstep(0.06, 0.22, v) * (1.0 - smoothstep(0.82, 1.0, v));
      vec3 veinColor = vec3(0.63, 0.08, 0.20);
      base = mix(base, veinColor, midrib * 0.24 + sideVeins * 0.12);

      float threadPhase = u * 60.0
        + 2.2 * sin(v * 8.0 + vSeed * 6.28318)
        + 0.7 * sin(v * 21.0 + vSeed * 12.56637);
      float faceOn = clamp(abs(dot(normal, viewDirection)) * 2.5, 0.0, 1.0);
      float threadAA = clamp(0.6 / (fwidth(threadPhase) + 1e-4), 0.0, 1.0) * faceOn;
      float threadVar = 0.7 + 0.6 * fract(sin(floor(threadPhase) * 12.9898) * 43758.5453);
      float threads = smoothstep(0.62, 0.97, sin(threadPhase * 3.14159)) * threadAA * threadVar;
      float threadsFine = smoothstep(0.30, 0.95, sin(threadPhase * 6.28318 + v * 14.0)) * threadAA;

      float micro = 0.5 + 0.5 * sin(v * 90.0 + sin(u * 11.0 + vSeed * 6.28318) * 3.0)
                          * sin(u * 27.0 + v * 5.0);

      float threadMask = smoothstep(0.02, 0.14, v) * (1.0 - smoothstep(0.92, 1.0, v));
      base *= 1.0 + (threads * 0.22 - 0.06) * threadMask + (micro - 0.5) * 0.04 * threadMask * faceOn;
      base = mix(base, pearl, threadsFine * 0.12 * threadMask);

      vec3 color = base * diffuse;
      color += base * 0.22;
      // 半球环境光：上方偏冷(天空)、下方偏暖(水面)，让暗部带柔和渐变而非死黑
      float hemi = normal.y * 0.5 + 0.5;
      color += mix(vec3(0.16, 0.06, 0.09), vec3(0.10, 0.14, 0.16), hemi) * base * 0.18;
      // 花瓣尖端提亮：像真莲花一样，尖端在光线里微微透亮
      float tipGlow = pow(v, 6.0) * smoothstep(0.35, 0.9, u);
      color += vec3(0.95, 0.42, 0.55) * tipGlow * 0.30;
      color *= 1.0 - 0.35 * root;
      color += sssColor * sss;
      // 菲涅尔边缘透射（借鉴薄型透光花瓣）：视线越接近掠射角、花瓣越薄处，
      // 越透出冷白"冰透"内光；每片花瓣带各自透光强弱变化，避免规则感
      float fresnel = pow(1.0 - abs(dot(normal, viewDirection)), 1.8);
      float edgeTransmission = fresnel * pow(1.0 - edgeDistance, 3.0)
                               * smoothstep(0.05, 0.5, v)
                               * (0.5 + 0.5 * backLight)
                               * mix(0.15, 1.0, ringLift);
      float perPetalOpacity = 0.72 + 0.56 * fract(sin(vSeed * 733.93) * 43758.5453);
      vec3 icy = mix(vec3(0.95, 0.72, 0.78), pearl, 0.35);
      color += icy * edgeTransmission * (0.22 + 0.30 * perPetalOpacity);
      color += pearl * backLight * (0.26 + 0.20 * (1.0 - vRing));
      color += vec3(1.0, 0.55, 0.64) * rim * 0.42;
      color += vec3(1.0, 0.88, 0.76) * specular * 0.34;
      color += pearl * threads * 0.18 * threadMask * diffuse;
      float edgeGlow = pow(1.0 - edgeDistance, 5.0) * smoothstep(0.12, 0.58, v);
      color += vec3(1.0, 0.42, 0.55) * edgeGlow * 0.24;
      // 层界锐化:花心内层每片花瓣边缘压暗,强化层与层边界,单片可辨
      float ringEdge = pow(1.0 - edgeDistance, 2.8) * (1.0 - ringLift);
      color *= 1.0 - ringEdge * 0.30;

      float alpha = silhouette * (0.55 + root * 0.18 + rim * 0.10);
      alpha *= 0.94 - 0.08 * vRing;
      alpha *= mix(0.72, 1.0, vOpen);
      alpha *= 1.0 + (threads * 0.18 - 0.06) * threadMask;
      outColor = vec4(color * alpha, alpha);
    }
  `,

  pollenVertex: `#version 300 es
    precision highp float;
    layout(location=0) in vec4 aData;
    uniform mat4 uViewProjection;
    uniform float uTime;
    uniform float uOpen;
    uniform float uPixelRatio;
    out float vGlow;
    out float vBloom;
    void main() {
      // 花蕊随花瓣同步展开:在花瓣盛开中段(open 0.22)开始生长,0.68 展齐,
      // 与 petals 0.10~0.72 的展开节奏贴合,不再滞后
      float reveal = smoothstep(0.22, 0.68, uOpen);
      float angle = aData.x + 0.025 * sin(uTime * 0.261799 + aData.w * 8.0);
      float radius = aData.y * mix(0.18, 1.0, reveal);
      vec3 world = vec3(cos(angle) * radius, sin(angle) * radius, 0.53 + aData.z);
      world.z += 0.015 * sin(uTime * 0.523599 + aData.w * 11.0);
      gl_Position = uViewProjection * vec4(world, 1.0);
      gl_PointSize = (3.2 + 4.5 * aData.w) * uPixelRatio * mix(0.35, 1.0, reveal);
      vGlow = 0.62 + 0.38 * aData.w;
      vBloom = reveal;
    }
  `,

  pollenFragment: `#version 300 es
    precision highp float;
    in float vGlow;
    in float vBloom;
    out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float d = dot(p, p);
      if (d > 1.0) discard;
      float alpha = smoothstep(1.0, 0.08, d) * vGlow * vBloom;
      vec3 gold = mix(vec3(1.0, 0.48, 0.08), vec3(1.0, 0.92, 0.55), 1.0 - d);
      outColor = vec4(gold * alpha, alpha);
    }
  `,

  blurFragment: `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uImage;
    uniform vec2 uDirection;
    uniform float uExtract;
    out vec4 outColor;
    void main() {
      vec3 color = texture(uImage, vUv).rgb * 0.227027;
      color += texture(uImage, vUv + uDirection * 1.384615).rgb * 0.316216;
      color += texture(uImage, vUv - uDirection * 1.384615).rgb * 0.316216;
      color += texture(uImage, vUv + uDirection * 3.230769).rgb * 0.070270;
      color += texture(uImage, vUv - uDirection * 3.230769).rgb * 0.070270;
      if (uExtract > 0.5) color = max(color - vec3(0.30), 0.0) * 1.6;
      outColor = vec4(color, 1.0);
    }
  `,

  compositeFragment: `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uScene;
    uniform sampler2D uBloom;
    uniform float uTime;
    out vec4 outColor;
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 345.45));
      p += dot(p, p + 34.345);
      return fract(p.x * p.y);
    }
    void main() {
      vec3 scene = texture(uScene, vUv).rgb;
      vec3 bloom = texture(uBloom, vUv).rgb;
      vec3 color = scene + bloom * 1.0;
      vec2 p = vUv - 0.5;
      color *= 1.0 - dot(p, p) * 0.32;
      vec2 grainLoop = vec2(sin(uTime * 0.261799), cos(uTime * 0.261799));
      color += (hash21(vUv * 1800.0 + grainLoop * 2.0) - 0.5) / 255.0;
      color = 1.0 - exp(-color * 1.32);
      color = pow(color, vec3(0.94));
      outColor = vec4(color, 1.0);
    }
  `
};
