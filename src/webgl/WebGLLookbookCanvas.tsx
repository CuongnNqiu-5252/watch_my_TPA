import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { LookbookPhoto, OriginRect } from '../data/monograph';

export interface WebGLLookbookCanvasHandle {
  getActiveRect: () => OriginRect | undefined;
}

interface WebGLLookbookCanvasProps {
  photos: LookbookPhoto[];
  progressRef: React.MutableRefObject<number>;
  moodColorRef: React.MutableRefObject<string>;
  onSelectSideCard: (index: number) => void;
  onOpenActivePhoto: (index: number, originRect: OriginRect) => void;
  onHoverChange?: (index: number | null) => void;
}

const ARC_RADIUS = 8.4;
const ARC_GAP = 0.56;
const CAMERA_Z = 5.8;
const CAMERA_LOOK = new THREE.Vector3(0, 0, -0.25);

const CARD_DIMS: Record<LookbookPhoto['aspect'], [number, number]> = {
  portrait: [1.56, 2.34],
  tall: [1.64, 2.46],
  landscape: [2.66, 1.78],
};

const PRINT_VERT = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PRINT_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uPlaneRes;
  uniform vec2 uImageRes;
  uniform vec2 uAnchor;
  uniform float uDeltaS;
  uniform float uFocus;
  uniform float uHover;
  uniform float uSweep;
  uniform vec3 uMoodColor;
  uniform float uOpacity;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 planeRes, vec2 imgRes, vec2 anchor) {
    float planeAspect = planeRes.x / max(planeRes.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = vec2(1.0);
    if (planeAspect > imgAspect) {
      scale.y = imgAspect / planeAspect;
    } else {
      scale.x = planeAspect / imgAspect;
    }
    vec2 a = vec2(anchor.x, 1.0 - anchor.y);
    return (uv - 0.5) * scale + 0.5 + (a - 0.5) * (1.0 - scale);
  }

  void main() {
    vec2 uv = coverUv(vUv, uPlaneRes, uImageRes, uAnchor);

    // Subtle inward zoom buffer (0.92 rest, ~3.5% deeper on hover)
    float zoom = 0.92 * (1.0 - 0.035 * uHover);
    uv = (uv - 0.5) * zoom + 0.5;

    // Gentle inner-frame parallax inside strictly rectangular card outline
    uv.x += clamp(uDeltaS * 0.015, -0.045, 0.045);

    vec3 col = texture2D(uMap, clamp(uv, 0.002, 0.998)).rgb;

    // Focus-driven aerial perspective: side cards gently calm toward mood tint
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, 0.72 + 0.28 * uFocus);
    col = mix(col, uMoodColor, 0.14 * (1.0 - uFocus));

    // Diagonal daylight champagne specular sweep (capped <= 0.14)
    float diag = vUv.x * 0.72 + vUv.y * 0.68;
    float sweepPos = mix(-0.22, 1.52, uSweep);
    float band = smoothstep(0.24, 0.0, abs(diag - sweepPos));
    float sweepStrength = min(0.14, 0.055 * uFocus + 0.085 * uHover);
    col += vec3(0.96, 0.89, 0.74) * band * sweepStrength;

    // Delicate ~1px warm gallery hairline inner border
    vec2 edge = min(vUv, 1.0 - vUv);
    vec2 inner = smoothstep(vec2(0.0), vec2(0.0048), edge);
    float border = 1.0 - (inner.x * inner.y);
    col = mix(col, vec3(0.97, 0.94, 0.89), border * (0.42 + 0.36 * uFocus));

    gl_FragColor = vec4(col, uOpacity);
  }
`;

const SHADOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADOW_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Soft rounded-rect / radial shadow falloff vanishing before quad edges
    vec2 p = abs(vUv - 0.5) * 2.0;
    vec2 d = max(p - vec2(0.76, 0.76), 0.0);
    float dist = length(d) / 0.24;
    float radial = length((vUv - 0.5) * vec2(1.15, 1.08));
    float rectFade = 1.0 - smoothstep(0.0, 1.0, dist);
    float softCore = smoothstep(0.95, 0.15, radial);
    float alpha = rectFade * mix(0.65, 1.0, softCore) * uOpacity;
    gl_FragColor = vec4(0.09, 0.07, 0.08, alpha);
  }
`;

function parseObjectPosition(pos?: string): [number, number] {
  if (!pos) return [0.5, 0.5];
  const parts = pos.trim().split(/\s+/);
  const parsePart = (p: string | undefined, fallback: number) => {
    if (!p) return fallback;
    if (p.endsWith('%')) return parseFloat(p) / 100;
    if (p === 'left' || p === 'top') return 0;
    if (p === 'right' || p === 'bottom') return 1;
    if (p === 'center') return 0.5;
    return fallback;
  };
  return [parsePart(parts[0], 0.5), parsePart(parts[1], 0.5)];
}

interface ArcCardEntry {
  index: number;
  width: number;
  height: number;
  group: THREE.Group;
  photoMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  hoverVal: number;
  ready: boolean;
  tex?: THREE.Texture;
}

export const WebGLLookbookCanvas = forwardRef<WebGLLookbookCanvasHandle, WebGLLookbookCanvasProps>(
  function WebGLLookbookCanvas(
    { photos, progressRef, moodColorRef, onSelectSideCard, onOpenActivePhoto, onHoverChange },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const isVisibleRef = useRef(true);
    const smoothProgressRef = useRef(0);

    const callbacksRef = useRef({ onSelectSideCard, onOpenActivePhoto, onHoverChange });
    callbacksRef.current = { onSelectSideCard, onOpenActivePhoto, onHoverChange };

    const sceneApiRef = useRef<{
      getActiveRect: () => OriginRect | undefined;
    }>({ getActiveRect: () => undefined });

    useImperativeHandle(
      ref,
      () => ({
        getActiveRect: () => sceneApiRef.current.getActiveRect(),
      }),
      []
    );

    // Pause GPU rendering completely whenever Act IV stage leaves viewport
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          isVisibleRef.current = entry.isIntersecting;
        },
        { rootMargin: '180px 0px' }
      );
      obs.observe(canvas);
      return () => obs.disconnect();
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || photos.length === 0) return;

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

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 40);
      camera.position.set(0, 0, CAMERA_Z);
      camera.lookAt(CAMERA_LOOK);

      const updateSize = () => {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(2, rect.width || window.innerWidth);
        const h = Math.max(2, rect.height || window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      updateSize();

      // Precompute zero-overlap cumulative arc spacing posS[]
      const widths = photos.map((p) => CARD_DIMS[p.aspect][0]);
      const posS: number[] = new Array(photos.length).fill(0);
      for (let i = 1; i < photos.length; i++) {
        posS[i] = posS[i - 1] + (widths[i - 1] + widths[i]) * 0.5 + ARC_GAP;
      }

      const sampleCurrentS = (p: number) => {
        const clamped = THREE.MathUtils.clamp(p, 0, Math.max(0, photos.length - 1));
        const lo = Math.floor(clamped);
        const hi = Math.min(photos.length - 1, lo + 1);
        const t = clamped - lo;
        return posS[lo] + (posS[hi] - posS[lo]) * t;
      };

      const loader = new THREE.TextureLoader();
      const entries: ArcCardEntry[] = [];
      const photoMeshes: THREE.Object3D[] = [];
      const currentMoodColor = new THREE.Color(moodColorRef.current || '#F7EFE1');
      const targetMoodColor = new THREE.Color(moodColorRef.current || '#F7EFE1');

      photos.forEach((photo, idx) => {
        const [w, h] = CARD_DIMS[photo.aspect];
        const [ax, ay] = parseObjectPosition(photo.objectPosition);

        const group = new THREE.Group();
        scene.add(group);

        // Soft 3D drop-shadow plane behind photo for tangible museum floating depth
        const shadowGeo = new THREE.PlaneGeometry(w * 1.12, h * 1.12, 1, 1);
        const shadowMat = new THREE.ShaderMaterial({
          vertexShader: SHADOW_VERT,
          fragmentShader: SHADOW_FRAG,
          uniforms: {
            uOpacity: { value: 0 },
          },
          transparent: true,
          depthWrite: false,
        });
        const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
        shadowMesh.position.set(0, -0.055, -0.04);
        shadowMesh.renderOrder = 0;
        group.add(shadowMesh);

        // Strictly rectangular photographic print plane (ZERO vertex warping)
        const photoGeo = new THREE.PlaneGeometry(w, h, 1, 1);
        const photoMat = new THREE.ShaderMaterial({
          vertexShader: PRINT_VERT,
          fragmentShader: PRINT_FRAG,
          uniforms: {
            uMap: { value: null },
            uPlaneRes: { value: new THREE.Vector2(w, h) },
            uImageRes: { value: new THREE.Vector2(photo.width, photo.height) },
            uAnchor: { value: new THREE.Vector2(ax, ay) },
            uDeltaS: { value: 0 },
            uFocus: { value: idx === 0 ? 1 : 0 },
            uHover: { value: 0 },
            uSweep: { value: 0.5 },
            uMoodColor: { value: currentMoodColor.clone() },
            uOpacity: { value: 0 },
          },
          transparent: true,
        });
        const photoMesh = new THREE.Mesh(photoGeo, photoMat);
        photoMesh.userData = { cardIndex: idx };
        photoMesh.renderOrder = 1;
        group.add(photoMesh);
        photoMeshes.push(photoMesh);

        const entry: ArcCardEntry = {
          index: idx,
          width: w,
          height: h,
          group,
          photoMesh,
          shadowMesh,
          hoverVal: 0,
          ready: false,
        };
        entries.push(entry);

        loader.load(photo.src, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          entry.tex = tex;
          entry.ready = true;
          photoMat.uniforms.uMap.value = tex;
          const img = tex.image as HTMLImageElement;
          if (img && img.naturalWidth > 0) {
            photoMat.uniforms.uImageRes.value.set(img.naturalWidth, img.naturalHeight);
          }
          gsap.to(photoMat.uniforms.uOpacity, { value: 1, duration: 0.55, ease: 'power2.out' });
          gsap.to(shadowMat.uniforms.uOpacity, { value: 0.24, duration: 0.65, ease: 'power2.out' });
        });
      });

      // Corner-projection helper returning exact viewport OriginRect for seamless Lightbox FLIP
      const cornerVec = new THREE.Vector3();
      const projectEntryRect = (entry: ArcCardEntry | undefined): OriginRect | undefined => {
        if (!entry || !entry.group.visible) return undefined;
        const canvasRect = canvas.getBoundingClientRect();
        if (canvasRect.width < 2 || canvasRect.height < 2) return undefined;

        camera.updateMatrixWorld();
        entry.group.updateMatrixWorld(true);
        const hw = entry.width * 0.5;
        const hh = entry.height * 0.5;
        const corners = [
          [-hw, -hh, 0],
          [hw, -hh, 0],
          [hw, hh, 0],
          [-hw, hh, 0],
        ] as const;

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;

        for (let i = 0; i < 4; i++) {
          cornerVec.set(corners[i][0], corners[i][1], corners[i][2]);
          cornerVec.applyMatrix4(entry.photoMesh.matrixWorld);
          cornerVec.project(camera);
          const sx = canvasRect.left + (cornerVec.x * 0.5 + 0.5) * canvasRect.width;
          const sy = canvasRect.top + (-cornerVec.y * 0.5 + 0.5) * canvasRect.height;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }

        return {
          left: minX,
          top: minY,
          width: Math.max(1, maxX - minX),
          height: Math.max(1, maxY - minY),
        };
      };

      sceneApiRef.current.getActiveRect = () => {
        const activeIdx = THREE.MathUtils.clamp(
          Math.round(smoothProgressRef.current),
          0,
          entries.length - 1
        );
        return projectEntryRect(entries[activeIdx]);
      };

      // Interactive camera orbit via gsap.quickTo
      const camRig = { x: 0, y: 0 };
      const qCamX = gsap.quickTo(camRig, 'x', { duration: 0.85, ease: 'power3.out' });
      const qCamY = gsap.quickTo(camRig, 'y', { duration: 0.85, ease: 'power3.out' });

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2(99, 99);
      let hoveredIdx: number | null = null;

      const setHovered = (next: number | null) => {
        if (hoveredIdx === next) return;
        hoveredIdx = next;
        canvas.style.cursor = next !== null ? 'pointer' : 'default';
        callbacksRef.current.onHoverChange?.(next);
      };

      const updateRay = (clientX: number, clientY: number) => {
        const r = canvas.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return null;
        pointerNdc.set(
          ((clientX - r.left) / r.width) * 2 - 1,
          -((clientY - r.top) / r.height) * 2 + 1
        );
        raycaster.setFromCamera(pointerNdc, camera);
        const visibleMeshes = photoMeshes.filter((m) => m.parent?.visible);
        const hits = raycaster.intersectObjects(visibleMeshes, false);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.cardIndex;
          return typeof hitIdx === 'number' ? hitIdx : null;
        }
        return null;
      };

      const onPointerMove = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        qCamX(THREE.MathUtils.clamp(nx, -1, 1) * 0.38);
        qCamY(THREE.MathUtils.clamp(-ny, -1, 1) * 0.2);

        const hitIdx = updateRay(e.clientX, e.clientY);
        setHovered(hitIdx);
      };

      const onPointerLeave = () => {
        qCamX(0);
        qCamY(0);
        setHovered(null);
      };

      const onClick = (e: MouseEvent) => {
        const hitIdx = updateRay(e.clientX, e.clientY);
        if (hitIdx === null) return;
        const closestIdx = THREE.MathUtils.clamp(
          Math.round(smoothProgressRef.current),
          0,
          entries.length - 1
        );
        const isActiveCard =
          Math.abs(hitIdx - smoothProgressRef.current) <= 0.42 || hitIdx === closestIdx;
        if (isActiveCard) {
          const originRect = projectEntryRect(entries[hitIdx]);
          if (originRect) {
            callbacksRef.current.onOpenActivePhoto(hitIdx, originRect);
          }
        } else {
          callbacksRef.current.onSelectSideCard(hitIdx);
        }
      };

      canvas.addEventListener('pointermove', onPointerMove, { passive: true });
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('click', onClick);
      window.addEventListener('resize', updateSize);

      smoothProgressRef.current = progressRef.current;

      const renderTick = () => {
        if (!isVisibleRef.current) return;

        // Smooth continuous arc progress via lerp 0.12
        const targetP = THREE.MathUtils.clamp(progressRef.current, 0, Math.max(0, photos.length - 1));
        smoothProgressRef.current += (targetP - smoothProgressRef.current) * 0.12;
        const currentS = sampleCurrentS(smoothProgressRef.current);

        // Smoothly blend aerial perspective tint color
        if (moodColorRef.current) {
          targetMoodColor.set(moodColorRef.current);
        }
        currentMoodColor.lerp(targetMoodColor, 0.06);

        // Gentle camera orbit always anchored on gallery center
        camera.position.set(camRig.x, camRig.y, CAMERA_Z);
        camera.lookAt(CAMERA_LOOK);

        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          const deltaS = posS[i] - currentS;
          const angle = deltaS / ARC_RADIUS;

          if (Math.abs(angle) > 1.35) {
            entry.group.visible = false;
            continue;
          }

          entry.group.visible = true;
          const targetHover = hoveredIdx === i ? 1 : 0;
          entry.hoverVal += (targetHover - entry.hoverVal) * 0.12;

          const focus = Math.exp(-deltaS * deltaS * 0.34);
          const hoverLift = entry.hoverVal * 0.16;

          const x = Math.sin(angle) * ARC_RADIUS;
          const z = (Math.cos(angle) - 1.0) * ARC_RADIUS * 1.2 + focus * 0.28 + hoverLift;
          const y = Math.sin(i * 1.6) * 0.06 - Math.abs(angle) * 0.12;
          const scale = 0.9 + focus * 0.12 + entry.hoverVal * 0.03;

          entry.group.position.set(x, y, z);
          entry.group.rotation.y = angle * 0.76;
          entry.group.scale.setScalar(scale);

          const u = entry.photoMesh.material.uniforms;
          u.uDeltaS.value = deltaS;
          u.uFocus.value = focus;
          u.uHover.value = entry.hoverVal;
          u.uSweep.value = THREE.MathUtils.clamp(0.5 - deltaS * 0.26 + entry.hoverVal * 0.18, 0, 1);
          u.uMoodColor.value.copy(currentMoodColor);

          const su = entry.shadowMesh.material.uniforms;
          if (entry.ready) {
            su.uOpacity.value = 0.18 + focus * 0.12 + entry.hoverVal * 0.06;
          }
        }

        renderer.render(scene, camera);
      };

      gsap.ticker.add(renderTick);

      return () => {
        gsap.ticker.remove(renderTick);
        window.removeEventListener('resize', updateSize);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('click', onClick);
        sceneApiRef.current.getActiveRect = () => undefined;
        entries.forEach((e) => {
          e.photoMesh.geometry.dispose();
          e.photoMesh.material.dispose();
          e.shadowMesh.geometry.dispose();
          e.shadowMesh.material.dispose();
          e.tex?.dispose();
        });
        renderer.dispose();
      };
    }, [photos, progressRef, moodColorRef]);

    return <canvas ref={canvasRef} className="lookbook-arc-canvas" aria-label="Triển lãm ảnh 3D cong" />;
  }
);
