import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { DepthScene } from '../data/monograph';

interface DepthPortraitCanvasProps {
  sceneData: DepthScene;
}

const CUTOUT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CUTOUT_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uLightDir;
  uniform float uOpacity;
  uniform float uRimStrength;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.01) discard;

    // Sample alpha neighbors to detect portrait silhouette edges
    float offset = 0.0045;
    float aL = texture2D(uMap, vUv + vec2(-offset, 0.0)).a;
    float aR = texture2D(uMap, vUv + vec2(offset, 0.0)).a;
    float aU = texture2D(uMap, vUv + vec2(0.0, offset)).a;
    float aD = texture2D(uMap, vUv + vec2(0.0, -offset)).a;

    vec2 edgeNormal = vec2(aL - aR, aD - aU);
    float edgeMag = clamp(length(edgeNormal) * 1.4, 0.0, 1.0);
    float directional = max(0.0, dot(normalize(edgeNormal + vec2(0.0001)), normalize(uLightDir)));

    // Daylight golden rim kiss (capped subtly, never neon glow)
    vec3 champagneRim = vec3(0.92, 0.80, 0.56);
    vec3 col = tex.rgb + champagneRim * edgeMag * directional * uRimStrength;

    gl_FragColor = vec4(col, tex.a * uOpacity);
  }
`;

const BG_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    gl_FragColor = vec4(tex.rgb, uOpacity);
  }
`;

export function DepthPortraitCanvas({ sceneData }: DepthPortraitCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(false);
  const [fallbackReady, setFallbackReady] = useState(false);
  const [glFailed, setGlFailed] = useState(false);
  const isVisibleRef = useRef(false);

  const stateRef = useRef<{
    bgMat?: THREE.ShaderMaterial;
    fgMat?: THREE.ShaderMaterial;
    frameMat?: THREE.LineBasicMaterial;
    bgTex?: THREE.Texture;
    fgTex?: THREE.Texture;
    renderer?: THREE.WebGLRenderer;
    loadedId?: string;
    isSwitching: boolean;
  }>({ isSwitching: false });

  // Gate WebGL mount & pause rAF when off-screen (WebGL context & GPU budget)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          setInView(true);
        }
      },
      { rootMargin: '360px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Initialize Three.js scene once in view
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
    renderer.setClearColor('#ede5da', 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    stateRef.current.renderer = renderer;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, sceneData.aspect, 0.1, 20);
    camera.position.z = 3.0;

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
    };
    updateSize();

    // Base plane fills frustum cleanly at z = 0
    const planeHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.position.z;
    const planeWidth = planeHeight * sceneData.aspect;

    // Background clean plate at z = -0.52, scaled up 1.24x to prevent any edge gap on orbit
    const bgGeo = new THREE.PlaneGeometry(planeWidth * 1.28, planeHeight * 1.28);
    const bgMat = new THREE.ShaderMaterial({
      vertexShader: CUTOUT_VERT,
      fragmentShader: BG_FRAG,
      uniforms: {
        uMap: { value: null },
        uOpacity: { value: 0 },
      },
      transparent: true,
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgMesh.position.z = -0.52;
    scene.add(bgMesh);

    // Subtle delicate gold hairline frame floating between bg & cutout
    const frameW = planeWidth * 0.86;
    const frameH = planeHeight * 0.90;
    const framePoints = [
      new THREE.Vector3(-frameW / 2, -frameH / 2, 0),
      new THREE.Vector3(frameW / 2, -frameH / 2, 0),
      new THREE.Vector3(frameW / 2, frameH / 2, 0),
      new THREE.Vector3(-frameW / 2, frameH / 2, 0),
      new THREE.Vector3(-frameW / 2, -frameH / 2, 0),
    ];
    const frameGeo = new THREE.BufferGeometry().setFromPoints(framePoints);
    const frameMat = new THREE.LineBasicMaterial({
      color: '#c4973b',
      transparent: true,
      opacity: 0,
    });
    const frameLine = new THREE.Line(frameGeo, frameMat);
    frameLine.position.z = 0.05;
    scene.add(frameLine);
    stateRef.current.frameMat = frameMat;

    // Micro gold motes hovering between bg and cutout for tangible depth
    const moteCount = isMobile ? 16 : 32;
    const mPos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      mPos[i * 3] = (Math.random() - 0.5) * planeWidth * 1.05;
      mPos[i * 3 + 1] = (Math.random() - 0.5) * planeHeight * 1.05;
      mPos[i * 3 + 2] = -0.22 + Math.random() * 0.34;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#d9b86c',
      size: 0.024,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Foreground Python RGBA cutout at z = +0.20 (slightly scaled to match frustum perspective)
    const fgScale = (camera.position.z - 0.20) / camera.position.z;
    const fgGeo = new THREE.PlaneGeometry(planeWidth * fgScale * 1.02, planeHeight * fgScale * 1.02);
    const fgMat = new THREE.ShaderMaterial({
      vertexShader: CUTOUT_VERT,
      fragmentShader: CUTOUT_FRAG,
      uniforms: {
        uMap: { value: null },
        uLightDir: { value: new THREE.Vector2(0.4, 0.5) },
        uOpacity: { value: 0 },
        uRimStrength: { value: 0.22 },
      },
      transparent: true,
    });
    const fgMesh = new THREE.Mesh(fgGeo, fgMat);
    fgMesh.position.z = 0.20;
    scene.add(fgMesh);

    stateRef.current.bgMat = bgMat;
    stateRef.current.fgMat = fgMat;

    // Gallery-restrained pointer parallax using gsap.quickTo
    const rig = { rotX: 0, rotY: 0, px: 0, py: 0 };
    const qRotX = gsap.quickTo(rig, 'rotX', { duration: 0.9, ease: 'power3.out' });
    const qRotY = gsap.quickTo(rig, 'rotY', { duration: 0.9, ease: 'power3.out' });
    const qPx = gsap.quickTo(rig, 'px', { duration: 0.9, ease: 'power3.out' });
    const qPy = gsap.quickTo(rig, 'py', { duration: 0.9, ease: 'power3.out' });

    const onPointerMove = (e: PointerEvent) => {
      if (isMobile || prefersReduced) return;
      const rect = wrap.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      const cx = Math.max(-1.2, Math.min(1.2, nx));
      const cy = Math.max(-1.2, Math.min(1.2, ny));
      qRotY(cx * 0.048); // ~2.7 deg
      qRotX(-cy * 0.032); // ~1.8 deg
      qPx(cx * 0.08);
      qPy(-cy * 0.05);
      fgMat.uniforms.uLightDir.value.set(cx * 0.8 + 0.2, -cy * 0.8 + 0.35);
    };

    const onPointerLeave = () => {
      qRotX(0);
      qRotY(0);
      qPx(0);
      qPy(0);
    };

    wrap.addEventListener('pointermove', onPointerMove, { passive: true });
    wrap.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', updateSize);

    let rafId = 0;
    const animate = (now: number) => {
      if (isVisibleRef.current) {
        const t = now * 0.001;
        const idleY = isMobile && !prefersReduced ? Math.sin(t * 0.7) * 0.025 : Math.sin(t * 0.45) * 0.006;
        const idleX = isMobile && !prefersReduced ? Math.cos(t * 0.5) * 0.012 : Math.cos(t * 0.35) * 0.004;

        camera.position.x = rig.px + idleY * 1.4;
        camera.position.y = rig.py + idleX * 1.1;
        camera.rotation.y = rig.rotY + idleY;
        camera.rotation.x = rig.rotX + idleX;

        motes.rotation.z = Math.sin(t * 0.18) * 0.04;
        renderer.render(scene, camera);
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', updateSize);
      bgGeo.dispose();
      bgMat.dispose();
      fgGeo.dispose();
      fgMat.dispose();
      frameGeo.dispose();
      frameMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      stateRef.current.bgTex?.dispose();
      stateRef.current.fgTex?.dispose();
      renderer.dispose();
      stateRef.current = { isSwitching: false };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  // Swap textures cleanly with crossfade & explicit GPU dispose
  useEffect(() => {
    if (!inView || glFailed) return;
    const { bgMat, fgMat } = stateRef.current;
    if (!bgMat || !fgMat || stateRef.current.loadedId === sceneData.id) return;

    let cancelled = false;
    const loader = new THREE.TextureLoader();

    const loadTex = (url: string) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    Promise.all([loadTex(sceneData.bgSrc), loadTex(sceneData.cutoutSrc)])
      .then(([newBg, newFg]) => {
        if (cancelled) {
          newBg.dispose();
          newFg.dispose();
          return;
        }

        const isFirst = !stateRef.current.loadedId;
        stateRef.current.loadedId = sceneData.id;

        const swap = () => {
          const oldBg = stateRef.current.bgTex;
          const oldFg = stateRef.current.fgTex;
          bgMat.uniforms.uMap.value = newBg;
          fgMat.uniforms.uMap.value = newFg;
          stateRef.current.bgTex = newBg;
          stateRef.current.fgTex = newFg;
          oldBg?.dispose();
          oldFg?.dispose();
          setFallbackReady(true);

          gsap.to([bgMat.uniforms.uOpacity, fgMat.uniforms.uOpacity], {
            value: 1,
            duration: isFirst ? 0.85 : 0.48,
            ease: 'power2.out',
          });
          if (stateRef.current.frameMat) {
            gsap.to(stateRef.current.frameMat, {
              opacity: 0.42,
              duration: isFirst ? 0.9 : 0.45,
              ease: 'power2.out',
            });
          }
        };

        if (isFirst) {
          swap();
        } else {
          gsap.to([bgMat.uniforms.uOpacity, fgMat.uniforms.uOpacity], {
            value: 0,
            duration: 0.28,
            ease: 'power2.inOut',
            onComplete: swap,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setGlFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [inView, sceneData, glFailed]);

  return (
    <div
      ref={wrapRef}
      className="depth-stage-frame"
      style={{ aspectRatio: String(sceneData.aspect) }}
      aria-label={`Khung hình 3D tương tác: ${sceneData.label}`}
    >
      {/* Instant fallback image while WebGL texture decodes */}
      <img
        src={sceneData.bgSrc}
        alt=""
        className={`depth-fallback-bg ${fallbackReady && !glFailed ? 'is-hidden' : ''}`}
      />
      <img
        src={sceneData.cutoutSrc}
        alt={sceneData.label}
        className={`depth-fallback-fg ${fallbackReady && !glFailed ? 'is-hidden' : ''}`}
      />

      {!glFailed && <canvas ref={canvasRef} className="depth-canvas" />}
    </div>
  );
}
