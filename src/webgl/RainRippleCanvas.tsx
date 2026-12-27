import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface RainRippleCanvasProps {
  imageSrc: string;
  alt: string;
}

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uPlaneRes;
  uniform vec2 uImageRes;
  uniform float uTime;
  // Ring buffer of 5 ripples: xy = uv center, z = startTime, w = strength
  uniform vec4 uRipples[5];

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 planeRes, vec2 imgRes) {
    float pA = planeRes.x / max(planeRes.y, 1.0);
    float iA = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = vec2(1.0);
    if (pA > iA) {
      scale.y = iA / pA;
    } else {
      scale.x = pA / iA;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 uv = coverUv(vUv, uPlaneRes, uImageRes);

    // Bias ripples STRICTLY to the wet courtyard concrete reflections below her
    float groundMask = smoothstep(0.32, 0.72, 1.0 - vUv.y);
    float aspect = uPlaneRes.x / max(uPlaneRes.y, 1.0);

    vec2 totalDisp = vec2(0.0);
    float crestLight = 0.0;

    for (int i = 0; i < 5; i++) {
      vec4 rip = uRipples[i];
      if (rip.w <= 0.001) continue;
      float age = uTime - rip.z;
      if (age < 0.0 || age > 3.2) continue;

      vec2 diff = vUv - rip.xy;
      vec2 diffAspect = vec2(diff.x * aspect, diff.y);
      float dist = length(diffAspect);
      float radius = age * 0.22;
      float ringEnv = exp(-pow((dist - radius) * 18.0, 2.0)) * exp(-age * 1.15);
      float wave = sin((dist - radius) * 58.0) * ringEnv * rip.w;

      totalDisp += normalize(diffAspect + vec2(0.0001)) * wave * 0.0062;
      crestLight += max(0.0, wave) * 0.11;
    }

    vec2 finalUv = clamp(uv + totalDisp * groundMask, 0.002, 0.998);
    vec3 col = texture2D(uMap, finalUv).rgb;

    // Warm ivory/gold specular crest on wet pavement — zero cyan
    col += vec3(0.95, 0.88, 0.74) * crestLight * groundMask;

    // Subtle obsidian vignette to unite seamlessly into Act V backdrop
    float vig = smoothstep(1.12, 0.35, length((vUv - 0.5) * vec2(1.1, 1.05)));
    col *= mix(0.76, 1.0, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function RainRippleCanvas({ imageSrc, alt }: RainRippleCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  const [glFailed, setGlFailed] = useState(false);
  const isVisibleRef = useRef(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) setInView(true);
      },
      { rootMargin: '400px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const isMobile = window.innerWidth < 768;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setGlFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const rippleUniforms = Array.from({ length: 5 }, () => new THREE.Vector4(0.5, 0.25, -10, 0));
    let rippleCursor = 0;

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uMap: { value: null },
        uPlaneRes: { value: new THREE.Vector2(800, 1200) },
        uImageRes: { value: new THREE.Vector2(1067, 1600) },
        uTime: { value: 0 },
        uRipples: { value: rippleUniforms },
      },
    });

    const geo = new THREE.PlaneGeometry(2, 2);
    scene.add(new THREE.Mesh(geo, mat));

    const updateSize = () => {
      const r = wrap.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      renderer.setSize(r.width, r.height, false);
      mat.uniforms.uPlaneRes.value.set(r.width, r.height);
    };
    updateSize();

    let tex: THREE.Texture | null = null;
    new THREE.TextureLoader().load(
      imageSrc,
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.minFilter = THREE.LinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        loaded.generateMipmaps = false;
        tex = loaded;
        mat.uniforms.uMap.value = loaded;
        const img = loaded.image as HTMLImageElement;
        if (img && img.naturalWidth > 0) {
          mat.uniforms.uImageRes.value.set(img.naturalWidth, img.naturalHeight);
        }
        setReady(true);
      },
      undefined,
      () => setGlFailed(true)
    );

    const startTime = performance.now();
    const getSec = () => (performance.now() - startTime) * 0.001;

    const pushRipple = (nx: number, ny: number, strength = 1.0) => {
      rippleUniforms[rippleCursor].set(nx, ny, getSec(), strength);
      rippleCursor = (rippleCursor + 1) % 5;
    };

    let lastMovePush = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (isMobile || prefersReduced) return;
      const now = performance.now();
      if (now - lastMovePush < 260) return;
      lastMovePush = now;
      const r = wrap.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      if (ny < 0.65) pushRipple(nx, ny, 0.9);
    };

    const onPointerDown = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      pushRipple(nx, ny, 1.15);
    };

    wrap.addEventListener('pointermove', onPointerMove, { passive: true });
    wrap.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('resize', updateSize);

    let nextAmbientDrop = 0.8;
    let rafId = 0;

    const animate = () => {
      if (isVisibleRef.current) {
        const sec = getSec();
        mat.uniforms.uTime.value = sec;
        if (!prefersReduced && sec >= nextAmbientDrop) {
          pushRipple(0.18 + Math.random() * 0.64, 0.08 + Math.random() * 0.42, 0.72);
          nextAmbientDrop = sec + 1.85 + Math.random() * 0.65;
        }
        renderer.render(scene, camera);
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', updateSize);
      geo.dispose();
      mat.dispose();
      tex?.dispose();
      renderer.dispose();
    };
  }, [inView, imageSrc]);

  return (
    <div ref={wrapRef} className="rain-ripple-frame">
      <img
        src={imageSrc}
        alt={alt}
        className={`rain-ripple-fallback ${ready && !glFailed ? 'is-hidden' : ''}`}
      />
      {!glFailed && <canvas ref={canvasRef} className="rain-ripple-canvas" />}
    </div>
  );
}
