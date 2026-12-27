import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { assetUrl } from '../data/monograph';

const BG_URL = assetUrl('assets/cutouts/flying-stole-bg-clean.webp');
const CUTOUT_URL = assetUrl('assets/cutouts/flying-stole-cutout.png');
const CARD_W = 3.6;
const CARD_H = 2.4;

const BG_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BG_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uCutoutMap;
  uniform float uCutoutReady;
  uniform float uExplode;
  uniform vec2 uPointer;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    // Slightly zoom inward (1.04) when flat so camera parallax never shows blank borders
    float invZoom = mix(1.0 / 1.04, 1.0, uExplode);
    vec2 uv = (vUv - 0.5) * invZoom + 0.5;
    vec3 col = texture2D(uMap, clamp(uv, 0.002, 0.998)).rgb;

    // Subtle warm golden afternoon sunlight & diagonal column caustics (max +0.09 warmth)
    float diagCoord = vUv.x * 0.85 + vUv.y * 0.52 - uPointer.x * 0.06;
    float caustic = 0.5 + 0.5 * sin(diagCoord * 16.0 - uTime * 0.35);
    float sunGrad = smoothstep(0.0, 1.0, vUv.x * 0.55 + vUv.y * 0.65);
    vec3 warmKiss = vec3(1.0, 0.93, 0.78);
    col += warmKiss * (0.045 * sunGrad + 0.045 * caustic * sunGrad);

    // Soft cast silhouette shadow of Phương Anh ONLY when exploded in 3D
    if (uCutoutReady > 0.5 && uExplode > 0.001) {
      vec2 shUv = vUv + vec2(0.035, -0.025);
      float shAlpha = texture2D(uCutoutMap, clamp(shUv, 0.002, 0.998)).a;
      // Soft feather via 4 neighbor samples
      float sL = texture2D(uCutoutMap, clamp(shUv + vec2(-0.012, 0.0), 0.002, 0.998)).a;
      float sR = texture2D(uCutoutMap, clamp(shUv + vec2(0.012, 0.0), 0.002, 0.998)).a;
      float sU = texture2D(uCutoutMap, clamp(shUv + vec2(0.0, 0.015), 0.002, 0.998)).a;
      float sD = texture2D(uCutoutMap, clamp(shUv + vec2(0.0, -0.015), 0.002, 0.998)).a;
      float softMask = (shAlpha * 0.4 + (sL + sR + sU + sD) * 0.15);
      col *= mix(1.0, 1.0 - 0.38 * softMask, clamp(uExplode * 0.37, 0.0, 0.14));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const DROP_SHADOW_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 p = abs(vUv - 0.5) * 2.0;
    vec2 d = max(p - vec2(0.76, 0.72), 0.0);
    float edgeDist = length(d) / 0.24;
    float alpha = (1.0 - smoothstep(0.0, 1.0, edgeDist)) * uOpacity;
    gl_FragColor = vec4(0.10, 0.08, 0.09, alpha);
  }
`;

const SUNBEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uScroll;
  varying vec2 vUv;

  void main() {
    // 5 soft diagonal afternoon sun shafts slanting from top-right through the white columns
    float tilt = 0.58 + uPointer.x * 0.055;
    float xRot = (vUv.x - 0.92) + (vUv.y - 0.98) * tilt;
    float drift = uTime * 0.055 + uScroll * 0.22;

    float r1 = exp(-pow((xRot + 0.16 + sin(drift) * 0.025) * 7.8, 2.0));
    float r2 = exp(-pow((xRot + 0.42 + cos(drift * 0.85) * 0.03) * 6.5, 2.0)) * 0.85;
    float r3 = exp(-pow((xRot + 0.68 + sin(drift * 0.7 + 1.2) * 0.028) * 5.8, 2.0)) * 0.72;
    float r4 = exp(-pow((xRot + 0.96 + cos(drift * 0.9 + 2.4) * 0.02) * 7.2, 2.0)) * 0.55;
    float r5 = exp(-pow((xRot + 1.20 + sin(drift * 0.6 + 0.6) * 0.022) * 8.0, 2.0)) * 0.4;

    float rays = r1 + r2 + r3 + r4 + r5;
    // Fade gracefully downward from top-right source
    float topFall = smoothstep(0.02, 0.95, vUv.y * 0.75 + vUv.x * 0.42);

    // Smooth rectangular vignette so shafts stay cleanly inside the 3:2 frame
    float vigX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    float vigY = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
    float vig = vigX * vigY;

    float alpha = clamp(rays * topFall * vig * 0.16, 0.0, 0.18);
    vec3 champagne = vec3(1.0, 0.949, 0.839); // #FFF2D6
    gl_FragColor = vec4(champagne, alpha);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aKind;
  attribute float aSeed;

  uniform float uPixelRatio;
  uniform float uTime;

  varying float vKind;
  varying float vSeed;
  varying float vEdgeFade;

  void main() {
    vKind = aKind;
    vSeed = aSeed;

    // Soft edge fade near card borders so particles materialize/vanish gracefully
    float fx = smoothstep(-1.76, -1.35, position.x) * smoothstep(1.76, 1.35, position.x);
    float fy = smoothstep(-1.16, -0.82, position.y) * smoothstep(1.16, 0.82, position.y);
    vEdgeFade = fx * fy;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float pulse = 0.88 + 0.12 * sin(uTime * 1.8 + aSeed * 12.0);
    gl_PointSize = aSize * pulse * uPixelRatio * (5.2 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vKind;
  varying float vSeed;
  varying float vEdgeFade;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    vec3 col;
    float alpha = 0.0;

    if (vKind < 0.5) {
      // Whisper-fine champagne sun dust (~72%)
      col = mix(vec3(0.98, 0.91, 0.72), vec3(1.0, 0.97, 0.88), vSeed);
      alpha = smoothstep(0.5, 0.08, d) * 0.54;
    } else {
      // Tiny drifting crimson silk / botanical flecks (~28%)
      float cs = cos(uTime * 2.0 + vSeed * 8.0);
      float sn = sin(uTime * 2.0 + vSeed * 8.0);
      vec2 q = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
      float ellipse = length(vec2(q.x * 1.1, q.y * 2.1));
      if (ellipse > 0.48) discard;
      col = vSeed > 0.4 ? vec3(0.52, 0.12, 0.19) : vec3(0.62, 0.68, 0.46);
      alpha = smoothstep(0.48, 0.18, ellipse) * 0.58;
    }

    gl_FragColor = vec4(col, alpha * vEdgeFade);
  }
`;

const FG_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uGust;
  uniform float uWindPhase;
  uniform float uPointerY;

  varying vec2 vUv;
  varying float vTailMask;
  varying float vPhase;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // EXACT Verified Stole-Tail UV Isolation (flying-stole-cutout.png 1800x1200):
    // Face, hair, mortarboard & torso sit at u >= 0.56 -> strictly 0.0 displacement!
    // Airborne crimson stole tail extends across u in [0.20, 0.56], v in [0.24, 0.66].
    float tailX = smoothstep(0.565, 0.205, uv.x);
    float tailY = smoothstep(0.22, 0.34, uv.y) * smoothstep(0.68, 0.54, uv.y);
    float tailMask = pow(tailX, 1.35) * tailY;

    float breeze = 1.0 + uGust * 1.45;
    float phase = uv.x * 16.0 + uTime * 3.1 + uWindPhase;
    float waveY = sin(phase) * 0.036 * breeze;
    float waveZ = cos(phase * 0.85 - 0.6) * 0.058 * breeze;

    pos.y += waveY * tailMask + uPointerY * 0.04 * tailMask;
    pos.z += waveZ * tailMask;

    vTailMask = tailMask;
    vPhase = phase;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FG_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uGust;
  uniform vec2 uSunDir;

  varying vec2 vUv;
  varying float vTailMask;
  varying float vPhase;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.02) discard;

    vec3 col = tex.rgb;

    // Subtle sunlit crimson silk sheen rippling along the airborne stole tail
    float breeze = 1.0 + uGust * 1.45;
    float foldGlint = cos(vPhase) * vTailMask * 0.08 * breeze;
    col += vec3(0.95, 0.72, 0.56) * max(0.0, foldGlint);
    col *= 1.0 + min(0.0, foldGlint) * 0.55;

    // Delicate sunlit rim kiss (<= 0.14) along silhouette hair/shoulder edges
    float off = 0.0042;
    float aL = texture2D(uMap, clamp(vUv + vec2(-off, 0.0), 0.001, 0.999)).a;
    float aR = texture2D(uMap, clamp(vUv + vec2(off, 0.0), 0.001, 0.999)).a;
    float aU = texture2D(uMap, clamp(vUv + vec2(0.0, off), 0.001, 0.999)).a;
    float aD = texture2D(uMap, clamp(vUv + vec2(0.0, -off), 0.001, 0.999)).a;
    vec2 edgeNormal = vec2(aL - aR, aD - aU);
    float edgeMag = clamp(length(edgeNormal) * 1.3, 0.0, 1.0);
    float dirDot = max(0.0, dot(normalize(edgeNormal + vec2(0.0001)), normalize(uSunDir)));
    col += vec3(1.0, 0.92, 0.76) * edgeMag * dirDot * 0.135;

    gl_FragColor = vec4(col, tex.a);
  }
`;

interface FlyingStoleCanvasProps {
  exploded: boolean;
  scrollProgressRef: React.MutableRefObject<number>;
}

interface ParticleSim {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  phase: number;
  kind: number;
}

export function FlyingStoleCanvas({ exploded, scrollProgressRef }: FlyingStoleCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(false);
  const [glReady, setGlReady] = useState(false);
  const [glFailed, setGlFailed] = useState(false);
  const isVisibleRef = useRef(false);
  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;

  const animApiRef = useRef<{
    applyExplode: (state: boolean) => void;
  } | null>(null);

  // Lazy mount & pause rAF when off-screen
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) setInView(true);
      },
      { rootMargin: '300px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Trigger GSAP exploded 3D timeline whenever prop changes
  useEffect(() => {
    animApiRef.current?.applyExplode(exploded);
  }, [exploded]);

  // Initialize Three.js scene
  useEffect(() => {
    if (!inView) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const isMobile = window.innerWidth < 768;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setGlFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    let cameraZ = isMobile ? 5.1 : 4.35;
    const camera = new THREE.PerspectiveCamera(32, 3 / 2, 0.1, 30);
    camera.position.set(0, 0, cameraZ);
    camera.lookAt(0, 0, 0);

    const updateSize = () => {
      const r = wrap.getBoundingClientRect();
      const w = Math.max(2, r.width);
      const h = Math.max(2, r.height);
      const mobileNow = window.innerWidth < 768;
      cameraZ = mobileNow ? 5.1 : 4.35;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    updateSize();

    // Master rotating group for cohesive 3D separation
    const cardGroup = new THREE.Group();
    scene.add(cardGroup);

    const bgGroup = new THREE.Group();
    const midGroup = new THREE.Group();
    const fgGroup = new THREE.Group();
    bgGroup.position.z = -0.28;
    midGroup.position.z = 0;
    fgGroup.position.z = 0.24;
    fgGroup.scale.setScalar((cameraZ - 0.24) / cameraZ);
    cardGroup.add(bgGroup, midGroup, fgGroup);

    const disposables: Array<{ dispose: () => void }> = [];
    const textures: THREE.Texture[] = [];
    const explodeState = { val: explodedRef.current ? 1 : 0 };

    // --- Layer 1: Back Plane (Real Sunlit Columns) + Drop Shadow ---
    const dropGeo = new THREE.PlaneGeometry(CARD_W * 1.12, CARD_H * 1.12, 1, 1);
    const dropMat = new THREE.ShaderMaterial({
      vertexShader: BG_VERT,
      fragmentShader: DROP_SHADOW_FRAG,
      uniforms: { uOpacity: { value: 0.14 } },
      transparent: true,
      depthWrite: false,
    });
    const dropMesh = new THREE.Mesh(dropGeo, dropMat);
    dropMesh.position.set(0, -0.05, -0.02);
    bgGroup.add(dropMesh);

    const bgGeo = new THREE.PlaneGeometry(CARD_W, CARD_H, 1, 1);
    const bgMat = new THREE.ShaderMaterial({
      vertexShader: BG_VERT,
      fragmentShader: BG_FRAG,
      uniforms: {
        uMap: { value: null },
        uCutoutMap: { value: null },
        uCutoutReady: { value: 0 },
        uExplode: { value: explodeState.val },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uTime: { value: 0 },
      },
      transparent: true,
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgGroup.add(bgMesh);
    disposables.push(dropGeo, dropMat, bgGeo, bgMat);

    // --- Layer 2: Volumetric Sunbeams + Wind-Swept Particles (NO text) ---
    const beamGeo = new THREE.PlaneGeometry(CARD_W * 0.98, CARD_H * 0.98, 1, 1);
    const beamMat = new THREE.ShaderMaterial({
      vertexShader: BG_VERT,
      fragmentShader: SUNBEAM_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uScroll: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    midGroup.add(beamMesh);
    disposables.push(beamGeo, beamMat);

    // Wind stream particles flowing right -> left between columns and Phương Anh
    const pCount = isMobile ? 36 : 80;
    const pPositions = new Float32Array(pCount * 3);
    const pSizes = new Float32Array(pCount);
    const pKinds = new Float32Array(pCount);
    const pSeeds = new Float32Array(pCount);
    const pSims: ParticleSim[] = [];

    for (let i = 0; i < pCount; i++) {
      const r = i / pCount;
      // ~72% champagne dust (0), ~28% tiny crimson silk / botanical flecks (1) — ZERO bubbles
      const kind = r < 0.72 ? 0 : 1;
      const x = (Math.random() - 0.5) * CARD_W * 0.96;
      const y = (Math.random() - 0.5) * CARD_H * 0.92;
      const z = (Math.random() - 0.5) * 0.12;
      const vx = kind === 1 ? -(0.28 + Math.random() * 0.25) : -(0.14 + Math.random() * 0.22);
      const vy = -0.02 + (Math.random() - 0.5) * 0.06;

      pSims.push({ x, y, z, vx, vy, phase: Math.random() * Math.PI * 2, kind });
      pPositions[i * 3 + 0] = x;
      pPositions[i * 3 + 1] = y;
      pPositions[i * 3 + 2] = z;
      pSizes[i] = kind === 1 ? 8 + Math.random() * 6 : 4.5 + Math.random() * 5.5;
      pKinds[i] = kind;
      pSeeds[i] = Math.random();
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
    pGeo.setAttribute('aKind', new THREE.BufferAttribute(pKinds, 1));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeeds, 1));

    const pMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: {
        uPixelRatio: { value: dpr },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });
    const points = new THREE.Points(pGeo, pMat);
    midGroup.add(points);
    disposables.push(pGeo, pMat);

    // --- Layer 3: Real Cutout + Isolated Cloth-Wind Shader ---
    const fgGeo = new THREE.PlaneGeometry(CARD_W, CARD_H, 56, 36);
    const fgMat = new THREE.ShaderMaterial({
      vertexShader: FG_VERT,
      fragmentShader: FG_FRAG,
      uniforms: {
        uMap: { value: null },
        uTime: { value: 0 },
        uGust: { value: 0 },
        uWindPhase: { value: 0 },
        uPointerY: { value: 0 },
        uSunDir: { value: new THREE.Vector2(0.75, 0.55) },
      },
      transparent: true,
    });
    const fgMesh = new THREE.Mesh(fgGeo, fgMat);
    fgGroup.add(fgMesh);
    disposables.push(fgGeo, fgMat);

    // --- Whisper-Thin Editorial Frame Outlines (Visible ONLY when exploded, zero pills) ---
    const makeFrameLoop = (w: number, h: number, color: string) => {
      const hw = w * 0.5;
      const hh = h * 0.5;
      const pts = [
        new THREE.Vector3(-hw, -hh, 0),
        new THREE.Vector3(hw, -hh, 0),
        new THREE.Vector3(hw, hh, 0),
        new THREE.Vector3(-hw, hh, 0),
      ];
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0 });
      disposables.push(g, m);
      return new THREE.LineLoop(g, m);
    };

    const fgOutline = makeFrameLoop(CARD_W, CARD_H, '#7E1929');
    fgOutline.position.z = 0.01;
    fgGroup.add(fgOutline);

    const midOutline = makeFrameLoop(CARD_W, CARD_H, '#6E655D');
    midGroup.add(midOutline);

    // Load both registered real textures before hiding crisp DOM fallbacks
    let disposed = false;
    let loadedCount = 0;
    const loader = new THREE.TextureLoader();

    const onTexReady = () => {
      loadedCount += 1;
      if (loadedCount === 2 && !disposed) {
        setGlReady(true);
      }
    };

    const loadTex = (url: string, cb: (t: THREE.Texture) => void) => {
      loader.load(
        url,
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          textures.push(tex);
          cb(tex);
          onTexReady();
        },
        undefined,
        () => {
          if (!disposed) setGlFailed(true);
        }
      );
    };

    loadTex(BG_URL, (tex) => {
      bgMat.uniforms.uMap.value = tex;
    });
    loadTex(CUTOUT_URL, (tex) => {
      fgMat.uniforms.uMap.value = tex;
      bgMat.uniforms.uCutoutMap.value = tex;
      bgMat.uniforms.uCutoutReady.value = 1;
    });

    // GSAP Explode / Collapse blend state (smoothly mixes between live scroll 3D angle and deep isometric view)
    const applyExplode = (isExp: boolean) => {
      const dur = prefersReduced ? 0.01 : isExp ? 0.95 : 0.85;
      const ease = 'power4.inOut';

      gsap.killTweensOf([explodeState, fgOutline.material, midOutline.material]);

      if (isExp) {
        gsap.to(explodeState, { val: 1, duration: dur, ease });
        gsap.to(fgOutline.material, { opacity: 0.48, duration: dur * 0.7, delay: 0.14, ease });
        gsap.to(midOutline.material, { opacity: 0.25, duration: dur * 0.7, delay: 0.1, ease });
      } else {
        gsap.to(explodeState, { val: 0, duration: dur, ease });
        gsap.to(fgOutline.material, { opacity: 0, duration: dur * 0.5, ease: 'power2.out' });
        gsap.to(midOutline.material, { opacity: 0, duration: dur * 0.5, ease: 'power2.out' });
      }
    };
    animApiRef.current = { applyExplode };
    if (explodedRef.current) applyExplode(true);

    // Interactive pointer parallax + wind turbulence + click breeze wave
    const camRig = { x: 0, y: 0 };
    const qCamX = gsap.quickTo(camRig, 'x', { duration: 0.85, ease: 'power3.out' });
    const qCamY = gsap.quickTo(camRig, 'y', { duration: 0.85, ease: 'power3.out' });
    const pointer = new THREE.Vector2(0, 0);
    let lastPxX = 0;
    let gust = 0;
    let windPhase = 0;

    const onPointerMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const nx = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      const ny = THREE.MathUtils.clamp(-((e.clientY - r.top) / r.height) * 2 + 1, -1, 1);
      pointer.set(nx, ny);

      const moveDx = Math.abs(e.clientX - lastPxX);
      lastPxX = e.clientX;
      gust = Math.min(1.8, gust + Math.min(0.4, moveDx * 0.008));

      if (!prefersReduced) {
        const rangeX = explodedRef.current ? 0.48 : 0.24;
        const rangeY = explodedRef.current ? 0.22 : 0.12;
        qCamX(nx * rangeX);
        qCamY(ny * rangeY);
      }
    };

    const onPointerLeave = () => {
      pointer.set(0, 0);
      qCamX(0);
      qCamY(0);
    };

    const onClick = () => {
      gust = Math.min(2.2, gust + 1.35);
      windPhase += 1.6;
    };

    wrap.addEventListener('pointermove', onPointerMove, { passive: true });
    wrap.addEventListener('pointerleave', onPointerLeave);
    wrap.addEventListener('click', onClick);
    window.addEventListener('resize', updateSize);

    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      if (!isVisibleRef.current) return;

      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;
      elapsed += prefersReduced ? 0 : dt;

      // Decay wind gust smoothly
      gust *= Math.pow(0.28, dt);

      const scrollP = scrollProgressRef.current;
      const ex = explodeState.val;
      const mobileNow = window.innerWidth < 768;

      // Live scroll-driven sculptural 3D depth blended smoothly with deep isometric explode
      const scrollRotY = prefersReduced ? 0 : (0.5 - scrollP) * 0.34;
      const scrollRotX = prefersReduced ? 0 : Math.abs(scrollP - 0.5) * 0.14;
      const expRotY = mobileNow ? -0.28 : -0.44;
      const expRotX = mobileNow ? 0.1 : 0.14;

      cardGroup.rotation.y = THREE.MathUtils.lerp(scrollRotY, expRotY, ex);
      cardGroup.rotation.x = THREE.MathUtils.lerp(scrollRotX, expRotX, ex);
      const grpScale = THREE.MathUtils.lerp(1.0, 0.8, ex);
      cardGroup.scale.setScalar(grpScale);

      const expDepth = mobileNow ? 0.38 : 0.68;
      bgGroup.position.z = THREE.MathUtils.lerp(-0.28, -expDepth, ex);
      midGroup.position.z = 0;
      fgGroup.position.z = THREE.MathUtils.lerp(0.24, expDepth, ex);

      // Subtle lateral parallax separation between white columns and Phương Anh when scrolling
      bgGroup.position.x = THREE.MathUtils.lerp(-scrollRotY * 0.18, 0, ex);
      fgGroup.position.x = THREE.MathUtils.lerp(scrollRotY * 0.18, 0, ex);

      const flatFgScale = (cameraZ - 0.24) / cameraZ;
      fgGroup.scale.setScalar(THREE.MathUtils.lerp(flatFgScale, 1.0, ex));

      // Gentle camera parallax lookAt
      camera.position.set(camRig.x, camRig.y, cameraZ);
      camera.lookAt(0, 0, 0);

      // Drop shadow fades strictly in when angled in 3D (0.0 when flat)
      const angleMag = Math.hypot(cardGroup.rotation.x, cardGroup.rotation.y);
      dropMat.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(angleMag, 0.02, 0.25) * 0.22;

      bgMat.uniforms.uExplode.value = ex;
      bgMat.uniforms.uPointer.value.copy(pointer);
      bgMat.uniforms.uTime.value = elapsed;

      beamMat.uniforms.uTime.value = elapsed;
      beamMat.uniforms.uPointer.value.copy(pointer);
      beamMat.uniforms.uScroll.value = scrollP;

      pMat.uniforms.uTime.value = elapsed;

      fgMat.uniforms.uTime.value = elapsed;
      fgMat.uniforms.uGust.value = gust + scrollP * 0.22;
      fgMat.uniforms.uWindPhase.value = windPhase;
      fgMat.uniforms.uPointerY.value = THREE.MathUtils.lerp(
        fgMat.uniforms.uPointerY.value,
        pointer.y,
        0.08
      );
      fgMat.uniforms.uSunDir.value.set(0.75 - pointer.x * 0.22, 0.55 + pointer.y * 0.18);

      // Stream wind-swept particles right -> left across frame bounds
      if (!prefersReduced) {
        const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const speedMul = 1.0 + gust * 1.9 + scrollP * 0.3;

        for (let i = 0; i < pCount; i++) {
          const ps = pSims[i];
          ps.x += ps.vx * speedMul * dt;
          ps.y += (ps.vy + Math.sin(elapsed * 1.6 + ps.phase) * 0.055 + pointer.y * 0.04) * dt;

          if (ps.x < -CARD_W * 0.51) {
            ps.x = CARD_W * 0.5;
            ps.y = (Math.random() - 0.5) * CARD_H * 0.9;
          }
          if (ps.y > CARD_H * 0.49) ps.y = -CARD_H * 0.48;
          if (ps.y < -CARD_H * 0.49) ps.y = CARD_H * 0.48;

          arr[i * 3 + 0] = ps.x;
          arr[i * 3 + 1] = ps.y;
          arr[i * 3 + 2] = ps.z;
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      animApiRef.current = null;
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerleave', onPointerLeave);
      wrap.removeEventListener('click', onClick);
      window.removeEventListener('resize', updateSize);

      gsap.killTweensOf([
        camRig,
        cardGroup.rotation,
        cardGroup.scale,
        bgGroup.position,
        midGroup.position,
        fgGroup.position,
        fgGroup.scale,
        explodeState,
        fgOutline.material,
        midOutline.material,
      ]);
      textures.forEach((t) => t.dispose());
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [inView, scrollProgressRef]);

  return (
    <div ref={wrapRef} className="stole-canvas-shell">
      {/* Instant crisp DOM fallback matching flat 3D card size (80.5%) until WebGL decodes */}
      <div className={`stole-fallback-layer ${glReady && !glFailed ? 'is-hidden' : ''}`}>
        <img
          src={BG_URL}
          alt="Hàng cột trắng Đại học Cần Thơ"
          className="stole-fallback-img"
        />
        <img
          src={CUTOUT_URL}
          alt="Tạ Phương Anh với dải băng đỏ K48 tung bay"
          className="stole-fallback-img"
        />
      </div>

      {!glFailed && <canvas ref={canvasRef} className="stole-canvas" />}
    </div>
  );
}
