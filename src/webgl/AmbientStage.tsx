import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import type { ScrollState } from '../hooks/useSmoothScroll';

export interface AmbientStageHandle {
  triggerCelebrationBurst: (originX?: number, originY?: number) => void;
}

interface AmbientStageProps {
  scrollRef: React.MutableRefObject<ScrollState>;
  darkMixRef: React.MutableRefObject<number>;
}

const RIBBON_SEGS = 96;
const RIBBON_SAMPLES = RIBBON_SEGS + 1;

const DUST_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aKind; // 0 = champagne dust, 1 = crimson silk ember
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uDpr;
  uniform float uVelocity;
  uniform vec2 uPointer;

  varying float vKind;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vStretch;

  void main() {
    vKind = aKind;
    vColor = aColor;

    vec3 p = position;
    float t = uTime * 0.2 + aPhase;

    p.x += sin(t * 1.15) * 0.04 + uPointer.x * (aKind > 0.5 ? 0.032 : 0.022);
    p.y += cos(t * 0.85) * 0.045 + mod(uTime * 0.015 + aPhase, 2.4) - 1.2;
    p.y = mod(p.y + 1.2, 2.4) - 1.2;

    float velPush = clamp(abs(uVelocity) * 0.015, 0.0, 1.2);
    vStretch = velPush;
    p.y += clamp(-uVelocity * 0.0022, -0.09, 0.09) * (0.4 + fract(aPhase) * 0.8);

    vAlpha = 0.65 + 0.35 * sin(uTime * 1.4 + aPhase * 6.2831);
    gl_Position = vec4(p.xy, 0.0, 1.0);
    gl_PointSize = aSize * uDpr * (1.0 + velPush * (aKind > 0.5 ? 0.28 : 0.08));
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform float uDarkMix;
  varying float vKind;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vStretch;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    if (vKind > 0.5) {
      // Tiny crimson silk ember with gentle scroll-velocity elongation
      vec2 e = vec2(uv.x * (1.0 + vStretch * 0.55), uv.y * (1.0 - vStretch * 0.14));
      float shape = smoothstep(0.52, 0.18, length(e));
      float alpha = shape * mix(0.24, 0.34, uDarkMix) * vAlpha;
      gl_FragColor = vec4(vColor, alpha);
    } else {
      // Whisper-fine champagne-gold sun mote
      float glow = pow(smoothstep(1.0, 0.0, d), 1.85);
      vec3 col = mix(vec3(0.77, 0.59, 0.23), vec3(0.92, 0.80, 0.55), uDarkMix);
      float alpha = glow * mix(0.22, 0.42, uDarkMix) * vAlpha;
      gl_FragColor = vec4(col, alpha);
    }
  }
`;

const BURST_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  uniform float uDpr;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    gl_Position = vec4(position.xy, 0.0, 1.0);
    gl_PointSize = aSize * uDpr;
  }
`;

const BURST_FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float soft = pow(smoothstep(1.0, 0.0, d), 1.2);
    gl_FragColor = vec4(vColor, soft * vAlpha);
  }
`;

const SILK_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SILK_FRAG = /* glsl */ `
  uniform float uDarkMix;
  uniform float uCelebratePulse;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vec3 n = normalize(gl_FrontFacing ? vNormalW : -vNormalW);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndv = abs(dot(n, viewDir));
    float aniso = pow(ndv, 1.9);
    float rim = pow(1.0 - ndv, 2.2);

    // Rich crimson velvet -> luminous molten champagne-gold on obsidian finale
    vec3 crimsonBase = vec3(0.494, 0.098, 0.161); // #7E1929
    vec3 crimsonLit = vec3(0.72, 0.21, 0.28);
    vec3 goldMolten = vec3(0.898, 0.769, 0.455);  // #E5C474
    vec3 goldThread = vec3(0.85, 0.72, 0.42);

    vec3 lightSilk = mix(crimsonBase, crimsonLit, aniso * 0.72) + vec3(0.24, 0.16, 0.10) * rim;
    vec3 darkSilk = mix(goldMolten * 0.74, vec3(0.99, 0.90, 0.66), aniso * 0.78) + vec3(0.22, 0.18, 0.08) * rim;
    vec3 col = mix(lightSilk, darkSilk, uDarkMix);

    // Hairline gold edge threads along both borders
    float edgeStripe = 1.0 - smoothstep(0.075, 0.095, min(vUv.y, 1.0 - vUv.y));
    col = mix(col, mix(goldThread, vec3(1.0, 0.95, 0.78), uDarkMix), edgeStripe * 0.85);

    // Celebratory luminous shimmer
    col += vec3(0.98, 0.88, 0.64) * uCelebratePulse * 0.28 * (0.5 + 0.5 * aniso);

    // Gentle alpha fade at very top/bottom tapered tips
    float tipFade = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
    float baseAlpha = mix(0.76, 0.88, uDarkMix);
    gl_FragColor = vec4(col, baseAlpha * tipFade);
  }
`;

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

export const AmbientStage = forwardRef<AmbientStageHandle, AmbientStageProps>(
  ({ scrollRef, darkMixRef }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const burstListRef = useRef<BurstParticle[]>([]);
    const celebratePulseRef = useRef(0);

    useImperativeHandle(ref, () => ({
      triggerCelebrationBurst(originX = 0, originY = -0.35) {
        celebratePulseRef.current = 1.0;
        const palette: [number, number, number][] = [
          [0.95, 0.86, 0.62], // champagne gold
          [0.77, 0.59, 0.23], // tassel gold
          [0.64, 0.14, 0.21], // crimson stole
          [0.97, 0.94, 0.90], // ivory silk
        ];
        const count = 140;
        for (let i = 0; i < count; i++) {
          const angle = Math.PI * 0.14 + Math.random() * Math.PI * 0.72;
          const speed = 0.55 + Math.random() * 1.15;
          const [r, g, b] = palette[i % palette.length];
          burstListRef.current.push({
            x: originX + (Math.random() - 0.5) * 0.22,
            y: originY + (Math.random() - 0.5) * 0.08,
            vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : 0.75) * 0.7,
            vy: Math.sin(angle) * speed * 0.92 + 0.25,
            life: 0,
            maxLife: 2.1 + Math.random() * 0.9,
            size: 5 + Math.random() * 9,
            r,
            g,
            b,
          });
        }
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let isMobile = window.innerWidth < 768;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
      } catch {
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.autoClear = false;

      // Pass 1: Orthographic ambient dust + crimson silk embers + celebration burst (NO bubbles)
      const dustScene = new THREE.Scene();
      const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
      orthoCam.position.z = 1;

      const dustCount = isMobile ? 26 : 58;
      const silkCount = isMobile ? 6 : 14;
      const total = dustCount + silkCount;

      const positions = new Float32Array(total * 3);
      const sizes = new Float32Array(total);
      const phases = new Float32Array(total);
      const kinds = new Float32Array(total);
      const colors = new Float32Array(total * 3);

      const goldCol = new THREE.Color('#c4973b');
      const crimsonCol = new THREE.Color('#7e1929');

      for (let i = 0; i < total; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 2.1;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 2.2;
        positions[i * 3 + 2] = 0;
        phases[i] = Math.random() * 10;

        if (i < dustCount) {
          kinds[i] = 0;
          sizes[i] = 2.0 + Math.random() * 2.4;
          colors[i * 3] = goldCol.r;
          colors[i * 3 + 1] = goldCol.g;
          colors[i * 3 + 2] = goldCol.b;
        } else {
          kinds[i] = 1;
          sizes[i] = 4.2 + Math.random() * 3.8;
          colors[i * 3] = crimsonCol.r;
          colors[i * 3 + 1] = crimsonCol.g;
          colors[i * 3 + 2] = crimsonCol.b;
        }
      }

      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      dustGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      dustGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
      dustGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

      const dustUniforms = {
        uTime: { value: 0 },
        uDpr: { value: dpr },
        uVelocity: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uDarkMix: { value: 0 },
      };

      const dustMat = new THREE.ShaderMaterial({
        vertexShader: DUST_VERT,
        fragmentShader: DUST_FRAG,
        uniforms: dustUniforms,
        transparent: true,
        depthWrite: false,
      });
      dustScene.add(new THREE.Points(dustGeo, dustMat));

      // Celebration burst pool
      const MAX_BURST = 420;
      const bPos = new Float32Array(MAX_BURST * 3);
      const bSize = new Float32Array(MAX_BURST);
      const bAlpha = new Float32Array(MAX_BURST);
      const bCol = new Float32Array(MAX_BURST * 3);

      const burstGeo = new THREE.BufferGeometry();
      burstGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
      burstGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
      burstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bAlpha, 1));
      burstGeo.setAttribute('aColor', new THREE.BufferAttribute(bCol, 3));
      burstGeo.setDrawRange(0, 0);

      const burstMat = new THREE.ShaderMaterial({
        vertexShader: BURST_VERT,
        fragmentShader: BURST_FRAG,
        uniforms: { uDpr: { value: dpr } },
        transparent: true,
        depthWrite: false,
      });
      dustScene.add(new THREE.Points(burstGeo, burstMat));

      // Pass 2: Persistent 3D Flowing Crimson-and-Gold Silk Ribbon (Sợi Lụa K48)
      const ribbonScene = new THREE.Scene();
      const ribbonCam = new THREE.PerspectiveCamera(
        40,
        window.innerWidth / Math.max(1, window.innerHeight),
        0.1,
        20
      );
      ribbonCam.position.set(0, 0, 5);

      const vertCount = RIBBON_SAMPLES * 2;
      const rPos = new Float32Array(vertCount * 3);
      const rNorm = new Float32Array(vertCount * 3);
      const rUv = new Float32Array(vertCount * 2);
      const rIndices: number[] = [];

      for (let i = 0; i < RIBBON_SAMPLES; i++) {
        const u = i / RIBBON_SEGS;
        rUv[i * 4 + 0] = u;
        rUv[i * 4 + 1] = 0;
        rUv[i * 4 + 2] = u;
        rUv[i * 4 + 3] = 1;
        if (i < RIBBON_SEGS) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          rIndices.push(a, c, b, b, c, d);
        }
      }

      const ribbonGeo = new THREE.BufferGeometry();
      ribbonGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      ribbonGeo.setAttribute('normal', new THREE.BufferAttribute(rNorm, 3));
      ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
      ribbonGeo.setIndex(rIndices);
      ribbonGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);

      const ribbonMat = new THREE.ShaderMaterial({
        vertexShader: SILK_VERT,
        fragmentShader: SILK_FRAG,
        uniforms: {
          uDarkMix: { value: 0 },
          uCelebratePulse: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
      ribbonMesh.frustumCulled = false;
      ribbonScene.add(ribbonMesh);

      // Pre-allocated scratch arrays/vectors for ZERO per-frame allocations
      const spineX = new Float32Array(RIBBON_SAMPLES);
      const spineY = new Float32Array(RIBBON_SAMPLES);
      const spineZ = new Float32Array(RIBBON_SAMPLES);
      const tmpT = new THREE.Vector3();
      const tmpS = new THREE.Vector3();
      const tmpN = new THREE.Vector3();
      const tmpAxis = new THREE.Vector3();

      const updateRibbonGeometry = (time: number, scrollP: number, smoothVel: number, px: number, py: number, pulse: number) => {
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const halfH = Math.tan(THREE.MathUtils.degToRad(20)) * 5;
        const halfW = halfH * aspect;
        const baseRibbonW = isMobile ? 0.022 : 0.042;
        const ptrWorldX = px * halfW;
        const ptrWorldY = py * halfH;
        const velWave = THREE.MathUtils.clamp(Math.abs(smoothVel) * 0.0055, 0, 0.14);

        // Anchor gracefully in the quiet left gutter (symmetrical to right-edge ScrollSpine)
        // — ZERO chance of EVER crossing a face, shoulder, stole, or portrait on any screen!
        const anchorX = isMobile ? -halfW * 0.945 : -halfW * 0.915;
        const swayAmp = isMobile ? halfW * 0.022 : halfW * 0.032;

        for (let i = 0; i < RIBBON_SAMPLES; i++) {
          const t = i / RIBBON_SEGS;
          const phase = t + scrollP * 2.2;

          let x = anchorX + Math.sin(phase * Math.PI * 2.6 + 0.5) * swayAmp;
          let y = (0.5 - t) * halfH * 2.12;
          let z = Math.cos(phase * Math.PI * 2.4 + 0.3) * 0.22;

          if (!prefersReduced) {
            x += Math.sin(t * 13.0 - time * 3.0) * (0.018 + velWave * 0.32);
            x += Math.sin(t * 16.0 - time * 8.5) * pulse * 0.055;
            z += Math.sin(t * 8.5 + time * 1.4) * 0.08;

            // Gentle pointer air-current pull, strictly clamped inside the left gutter
            const dx = ptrWorldX - x;
            const dy = ptrWorldY - y;
            const d2 = dx * dx + dy * dy;
            const pull = Math.exp(-d2 * 1.6) * (0.14 + pulse * 0.08);
            x = Math.min(anchorX + (isMobile ? halfW * 0.06 : halfW * 0.085), x + dx * pull);
            y += dy * pull * 0.18;
          }

          spineX[i] = x;
          spineY[i] = y;
          spineZ[i] = z;
        }

        const pAttr = ribbonGeo.getAttribute('position') as THREE.BufferAttribute;
        const nAttr = ribbonGeo.getAttribute('normal') as THREE.BufferAttribute;
        const pArr = pAttr.array as Float32Array;
        const nArr = nAttr.array as Float32Array;

        for (let i = 0; i < RIBBON_SAMPLES; i++) {
          const t = i / RIBBON_SEGS;
          const iNext = Math.min(RIBBON_SAMPLES - 1, i + 1);
          const iPrev = Math.max(0, i - 1);

          tmpT.set(
            spineX[iNext] - spineX[iPrev],
            spineY[iNext] - spineY[iPrev],
            spineZ[iNext] - spineZ[iPrev]
          );
          if (tmpT.lengthSq() < 1e-6) tmpT.set(0, -1, 0);
          else tmpT.normalize();

          const twist = t * Math.PI * 2.6 + (prefersReduced ? 0 : time * 0.85) + scrollP * 2.4;
          tmpAxis.set(Math.sin(twist) * 0.42, 0.15 * Math.cos(twist), Math.cos(twist));
          tmpS.crossVectors(tmpT, tmpAxis);
          if (tmpS.lengthSq() < 1e-6) tmpS.set(1, 0, 0);
          else tmpS.normalize();

          tmpN.crossVectors(tmpS, tmpT).normalize();

          // Couture width tapered to sharp silk points at both ends
          const halfRib = baseRibbonW * Math.sin(t * Math.PI) * (1.0 + pulse * 0.24) * 0.5;
          const ptr = i * 6;
          pArr[ptr + 0] = spineX[i] + tmpS.x * halfRib;
          pArr[ptr + 1] = spineY[i] + tmpS.y * halfRib;
          pArr[ptr + 2] = spineZ[i] + tmpS.z * halfRib;
          pArr[ptr + 3] = spineX[i] - tmpS.x * halfRib;
          pArr[ptr + 4] = spineY[i] - tmpS.y * halfRib;
          pArr[ptr + 5] = spineZ[i] - tmpS.z * halfRib;

          nArr[ptr + 0] = tmpN.x;
          nArr[ptr + 1] = tmpN.y;
          nArr[ptr + 2] = tmpN.z;
          nArr[ptr + 3] = tmpN.x;
          nArr[ptr + 4] = tmpN.y;
          nArr[ptr + 5] = tmpN.z;
        }

        pAttr.needsUpdate = true;
        nAttr.needsUpdate = true;
      };

      const targetPointer = { x: 0, y: 0 };
      const smoothPointer = { x: 0, y: 0 };
      let smoothDark = 0;
      let smoothVel = 0;

      const onPointerMove = (e: PointerEvent) => {
        targetPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        targetPointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      };

      const onResize = () => {
        isMobile = window.innerWidth < 768;
        const nextDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
        renderer.setPixelRatio(nextDpr);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        ribbonCam.aspect = window.innerWidth / Math.max(1, window.innerHeight);
        ribbonCam.updateProjectionMatrix();
        dustUniforms.uDpr.value = nextDpr;
        burstMat.uniforms.uDpr.value = nextDpr;
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('resize', onResize);

      // Render calm initial frame immediately
      updateRibbonGeometry(0, scrollRef.current.progress, 0, 0, 0, 0);

      let rafId = 0;
      let lastTime = performance.now();

      const animate = (now: number) => {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const sec = prefersReduced ? 0 : now * 0.001;

        smoothPointer.x += (targetPointer.x - smoothPointer.x) * 0.05;
        smoothPointer.y += (targetPointer.y - smoothPointer.y) * 0.05;
        smoothDark += (darkMixRef.current - smoothDark) * 0.06;
        smoothVel += (scrollRef.current.velocity - smoothVel) * 0.08;

        if (celebratePulseRef.current > 0) {
          celebratePulseRef.current = Math.max(0, celebratePulseRef.current - dt / 1.4);
        }

        dustUniforms.uTime.value = sec;
        dustUniforms.uVelocity.value = smoothVel;
        dustUniforms.uPointer.value.set(smoothPointer.x, smoothPointer.y);
        dustUniforms.uDarkMix.value = smoothDark;

        ribbonMat.uniforms.uDarkMix.value = smoothDark;
        ribbonMat.uniforms.uCelebratePulse.value = celebratePulseRef.current;

        updateRibbonGeometry(
          sec,
          scrollRef.current.progress,
          smoothVel,
          smoothPointer.x,
          smoothPointer.y,
          celebratePulseRef.current
        );

        // Update transient celebration burst particles
        const active = burstListRef.current;
        if (active.length > 0) {
          for (let i = active.length - 1; i >= 0; i--) {
            const p = active[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
              active.splice(i, 1);
              continue;
            }
            p.vx *= 0.985;
            p.vy -= 0.78 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
          }
          const drawCount = Math.min(active.length, MAX_BURST);
          for (let i = 0; i < drawCount; i++) {
            const p = active[i];
            const prog = p.life / p.maxLife;
            bPos[i * 3] = p.x;
            bPos[i * 3 + 1] = p.y;
            bPos[i * 3 + 2] = 0;
            bSize[i] = p.size * (1.0 - prog * 0.35);
            bAlpha[i] = Math.pow(1.0 - prog, 1.35) * 0.95;
            bCol[i * 3] = p.r;
            bCol[i * 3 + 1] = p.g;
            bCol[i * 3 + 2] = p.b;
          }
          burstGeo.attributes.position.needsUpdate = true;
          burstGeo.attributes.aSize.needsUpdate = true;
          burstGeo.attributes.aAlpha.needsUpdate = true;
          burstGeo.attributes.aColor.needsUpdate = true;
          burstGeo.setDrawRange(0, drawCount);
        } else if (burstGeo.drawRange.count !== 0) {
          burstGeo.setDrawRange(0, 0);
        }

        renderer.clear(true, true, false);
        renderer.render(dustScene, orthoCam);
        renderer.clearDepth();
        renderer.render(ribbonScene, ribbonCam);

        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        dustGeo.dispose();
        dustMat.dispose();
        burstGeo.dispose();
        burstMat.dispose();
        ribbonGeo.dispose();
        ribbonMat.dispose();
        renderer.dispose();
      };
    }, [scrollRef, darkMixRef]);

    return <canvas ref={canvasRef} className="ambient-canvas" aria-hidden="true" />;
  }
);

AmbientStage.displayName = 'AmbientStage';
