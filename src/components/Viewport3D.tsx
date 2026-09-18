import React, { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PixelPopperConfig, PrimitiveShape, MaterialType, CameraPreset } from '../types';
import { MediaFeedManager, PixelSampleData } from '../utils/mediaFeeds';
import { rgbToHsv, hsvToRgb, getPaletteColor } from '../utils/colorPalettes';
import { getDepthGradientRgb } from '../utils/depthGradients';
import { getCustomModelGeometry } from '../utils/customModels';
import { AudioReactiveManager } from '../utils/audioReactive';
import { exportToOBJ, exportToFBX, Export3DResult } from '../utils/export3D';

interface Viewport3DProps {
  config: PixelPopperConfig;
  mediaFeed: MediaFeedManager;
  audioManager?: AudioReactiveManager;
  onFpsUpdate?: (fps: number, voxelCount: number) => void;
  isRecording?: boolean;
  onRecordingComplete?: (blob: Blob) => void;
  recordingSeconds?: number;
  onBombStateChange?: (exploded: boolean) => void;
  onErasedCountChange?: (count: number) => void;
}

export interface ViewportHandle {
  takeSnapshot: (multiplier?: number) => Promise<string>;
  resetCamera: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  triggerBombExplosion: () => void;
  resetBombExplosion: () => void;
  restoreErasedPixels: () => void;
  export3DSnapshot: (format?: 'obj' | 'fbx', customFilename?: string) => Promise<Export3DResult | null>;
}

interface RigidVoxel {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  vRotX: number;
  vRotY: number;
  vRotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  colliderRadius: number;
  active: boolean;
}

export const Viewport3D = React.forwardRef<ViewportHandle, Viewport3DProps>(({
  config,
  mediaFeed,
  audioManager,
  onFpsUpdate,
  isRecording,
  onRecordingComplete,
  recordingSeconds = 5,
  onBombStateChange,
  onErasedCountChange
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Three.js instances
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const instancedMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const trailMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const shadowPlaneRef = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial> | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const envMapRef = useRef<THREE.Texture | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const bokehPassRef = useRef<BokehPass | null>(null);

  // Dynamic simulation buffers
  const prevColorsRef = useRef<Float32Array | null>(null);
  const prevPositionsYRef = useRef<Float32Array | null>(null);
  const trailHistoryPosRef = useRef<Float32Array | null>(null);
  const trailHistoryColRef = useRef<Float32Array | null>(null);
  const audioHueStateRef = useRef<number>(0);
  const animationFrameIdRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Interactive Physics & Eraser State
  const rigidBodiesRef = useRef<RigidVoxel[]>([]);
  const isExplodedRef = useRef<boolean>(false);
  const bombCenterRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.5, 0));
  const shockwaveMeshRef = useRef<THREE.Mesh | null>(null);
  const shockwaveProgressRef = useRef<number>(1.0);
  const bombGroupRef = useRef<THREE.Group | null>(null);
  const erasedCellsRef = useRef<Set<number>>(new Set());
  const cameraShakeRef = useRef<number>(0);

  // FPS tracking
  const fpsFramesRef = useRef<number>(0);
  const lastFpsTimeRef = useRef<number>(performance.now());
  const simTimeRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(performance.now());

  // Helper to calculate grid columns and rows matching media aspect ratio while maintaining overall density
  const getGridDimensions = useCallback((density: number, matchAspect: boolean, mediaAspect: number) => {
    if (!matchAspect || !mediaAspect || !isFinite(mediaAspect) || mediaAspect <= 0) {
      return { cols: density, rows: density, aspect: 1.0 };
    }
    const clampedAspect = Math.max(0.15, Math.min(6.0, mediaAspect));
    const sqrtA = Math.sqrt(clampedAspect);
    const cols = Math.max(4, Math.round(density * sqrtA));
    const rows = Math.max(4, Math.round(density / sqrtA));
    return { cols, rows, aspect: clampedAspect };
  }, []);

  const gridDimensionsRef = useRef<{ cols: number; rows: number; aspect: number }>({
    cols: config.density,
    rows: config.density,
    aspect: 1.0
  });

  // Helper to create geometries based on config.shape
  const createGeometry = useCallback((shape: PrimitiveShape): THREE.BufferGeometry => {
    switch (shape) {
      case 'sphere':
        return new THREE.SphereGeometry(0.5, 16, 16);
      case 'cylinder':
        return new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
      case 'pyramid':
        return new THREE.ConeGeometry(0.55, 1, 4);
      case 'octahedron':
        return new THREE.OctahedronGeometry(0.55, 0);
      case 'torus':
        return new THREE.TorusGeometry(0.4, 0.16, 12, 24);
      case 'capsule':
        return new THREE.CapsuleGeometry(0.35, 0.4, 8, 16);
      case 'dodecahedron':
        return new THREE.DodecahedronGeometry(0.52, 0);
      case 'beveled_cube':
        return new RoundedBoxGeometry(0.88, 0.88, 0.88, 4, 0.14);
      case 'lego_stud_single': {
        // Single stud 1x1 Lego brick with seamless zero-gap interlocking dimensions
        const baseBox = new THREE.BoxGeometry(1.0, 0.8, 1.0);
        const studRadius = 0.28;
        const studHeight = 0.18;
        const studGeo = new THREE.CylinderGeometry(studRadius, studRadius, studHeight, 20);
        studGeo.translate(0, 0.4 + studHeight / 2, 0);
        const merged = BufferGeometryUtils.mergeGeometries([baseBox, studGeo]);
        baseBox.dispose();
        studGeo.dispose();
        return merged;
      }
      case 'lego_brick': {
        const baseBox = new THREE.BoxGeometry(0.88, 0.65, 0.88);
        const studRadius = 0.15;
        const studHeight = 0.16;
        const studGeo = new THREE.CylinderGeometry(studRadius, studRadius, studHeight, 16);
        const studY = 0.325 + studHeight / 2;
        const offset = 0.22;

        const s1 = studGeo.clone().translate(-offset, studY, -offset);
        const s2 = studGeo.clone().translate(offset, studY, -offset);
        const s3 = studGeo.clone().translate(-offset, studY, offset);
        const s4 = studGeo.clone().translate(offset, studY, offset);

        const merged = BufferGeometryUtils.mergeGeometries([baseBox, s1, s2, s3, s4]);
        baseBox.dispose();
        studGeo.dispose();
        s1.dispose();
        s2.dispose();
        s3.dispose();
        s4.dispose();
        return merged;
      }
      case 'imported_custom': {
        const customGeo = getCustomModelGeometry(config.customModelId);
        if (customGeo) {
          return customGeo.clone();
        }
        return new THREE.BoxGeometry(0.9, 0.9, 0.9);
      }
      case 'cube':
      default:
        return new THREE.BoxGeometry(0.9, 0.9, 0.9);
    }
  }, [config.customModelId]);

  // Helper to create materials based on config.materialType
  const createMaterial = useCallback((matType: MaterialType, envMap: THREE.Texture | null, wireframe: boolean): THREE.Material => {
    switch (matType) {
      case 'glass':
        return new THREE.MeshPhysicalMaterial({
          roughness: Math.max(0.02, config.roughness),
          metalness: config.metalness,
          transmission: config.transmission,
          ior: config.ior,
          thickness: 1.2,
          transparent: true,
          opacity: 0.95,
          reflectivity: 0.9,
          clearcoat: config.clearcoat,
          clearcoatRoughness: 0.1,
          envMap: envMap,
          envMapIntensity: 1.6,
          wireframe
        });
      case 'metal':
        return new THREE.MeshStandardMaterial({
          roughness: config.roughness,
          metalness: Math.max(0.85, config.metalness),
          envMap: envMap,
          envMapIntensity: 1.8,
          wireframe
        });
      case 'chrome':
        return new THREE.MeshStandardMaterial({
          roughness: 0.02,
          metalness: 1.0,
          envMap: envMap,
          envMapIntensity: 2.5,
          wireframe
        });
      case 'neon':
        return new THREE.MeshStandardMaterial({
          roughness: 0.25,
          metalness: 0.15,
          emissiveIntensity: 0.4,
          wireframe
        });
      case 'matte':
        return new THREE.MeshStandardMaterial({
          roughness: 0.9,
          metalness: 0.0,
          wireframe
        });
      case 'plastic':
      default:
        return new THREE.MeshStandardMaterial({
          roughness: Math.max(0.15, config.roughness),
          metalness: Math.min(0.25, config.metalness),
          envMap: envMap,
          envMapIntensity: 1.0,
          wireframe
        });
    }
  }, [config.roughness, config.metalness, config.transmission, config.ior, config.clearcoat]);

  // Generate procedural studio environment map for reflections & refractions
  const generateEnvMap = (renderer: THREE.WebGLRenderer): THREE.Texture => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d')!;

    // Gradient studio backdrop with soft warm key and cool rim highlight
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#1a2236');
    grad.addColorStop(0.5, '#0a0d16');
    grad.addColorStop(1, '#020408');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Soft overhead softbox highlight
    const radGrad = ctx.createRadialGradient(size * 0.5, size * 0.15, 0, size * 0.5, size * 0.15, size * 0.25);
    radGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    radGrad.addColorStop(0.5, 'rgba(200, 220, 255, 0.4)');
    radGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  };

  // Set camera preset position
  const setCameraPreset = useCallback((preset: CameraPreset) => {
    if (!cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    controls.target.set(0, 0.8, 0);

    switch (preset) {
      case 'front':
        camera.position.set(0, 1.5, 18);
        break;
      case 'top':
        camera.position.set(0, 22, 0.1);
        break;
      case 'cinematic':
        camera.position.set(13, 3.5, 13);
        break;
      case 'side':
        camera.position.set(18, 2, 0);
        break;
      case 'perspective_iso':
      default:
        camera.position.set(14, 14, 16);
        break;
    }
    camera.lookAt(controls.target);
    controls.update();
  }, []);

  // Rebuild InstancedMesh and TrailMesh when density, shape, stacking, or trails change
  const rebuildInstancedMesh = useCallback(() => {
    if (!sceneRef.current || !rendererRef.current) return;
    const scene = sceneRef.current;

    // Remove existing main mesh
    if (instancedMeshRef.current) {
      scene.remove(instancedMeshRef.current);
      instancedMeshRef.current.geometry.dispose();
      if (Array.isArray(instancedMeshRef.current.material)) {
        instancedMeshRef.current.material.forEach(m => m.dispose());
      } else {
        instancedMeshRef.current.material.dispose();
      }
      instancedMeshRef.current = null;
    }

    // Remove existing trail mesh
    if (trailMeshRef.current) {
      scene.remove(trailMeshRef.current);
      trailMeshRef.current.geometry.dispose();
      if (Array.isArray(trailMeshRef.current.material)) {
        trailMeshRef.current.material.forEach(m => m.dispose());
      } else {
        trailMeshRef.current.material.dispose();
      }
      trailMeshRef.current = null;
    }

    const mediaAspect = (config.matchInputAspect !== false) ? mediaFeed.getAspectRatio() : 1.0;
    const { cols, rows, aspect } = getGridDimensions(config.density, config.matchInputAspect !== false, mediaAspect);
    gridDimensionsRef.current = { cols, rows, aspect };

    const count = cols * rows;
    const maxStackLayers = config.stackUp ? Math.max(1, Math.min(8, config.maxStackLayers || 4)) : 1;
    const totalCount = count * maxStackLayers;

    const geometry = createGeometry(config.shape);
    const material = createMaterial(config.materialType, envMapRef.current, config.wireframe);

    const instMesh = new THREE.InstancedMesh(geometry, material, totalCount);
    instMesh.castShadow = config.shadows;
    instMesh.receiveShadow = config.shadows;
    instMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Initial color buffer
    const colors = new Float32Array(totalCount * 3);
    colors.fill(1.0);
    instMesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    instMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

    scene.add(instMesh);
    instancedMeshRef.current = instMesh;

    // Reset smooth buffers
    prevColorsRef.current = new Float32Array(count * 3);
    prevPositionsYRef.current = new Float32Array(count);

    // Create Motion Trail Mesh if enabled
    if (config.motionTrails) {
      const trailLength = Math.max(1, Math.min(6, config.trailLength || 3));
      const totalTrailCount = count * trailLength;

      const trailGeo = createGeometry(config.shape);
      const trailMat = new THREE.MeshStandardMaterial({
        roughness: 0.25,
        metalness: 0.1,
        transparent: true,
        opacity: 0.7,
        blending: config.trailGlow ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        wireframe: config.wireframe
      });

      const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, totalTrailCount);
      trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      const trailColors = new Float32Array(totalTrailCount * 3);
      trailColors.fill(0.0);
      trailMesh.instanceColor = new THREE.InstancedBufferAttribute(trailColors, 3);
      trailMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

      scene.add(trailMesh);
      trailMeshRef.current = trailMesh;

      trailHistoryPosRef.current = new Float32Array(count * trailLength * 3);
      trailHistoryColRef.current = new Float32Array(count * trailLength * 3);
    } else {
      trailHistoryPosRef.current = null;
      trailHistoryColRef.current = null;
    }
  }, [
    config.density,
    config.matchInputAspect,
    mediaFeed,
    getGridDimensions,
    config.shape,
    config.materialType,
    config.wireframe,
    config.shadows,
    config.stackUp,
    config.maxStackLayers,
    config.motionTrails,
    config.trailLength,
    config.trailGlow,
    createGeometry,
    createMaterial
  ]);

  // Initial Scene Setup
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(config.cameraFov, container.clientWidth / container.clientHeight, 0.1, 200);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;

    // Environment map
    const envTexture = generateEnvMap(renderer);
    envMapRef.current = envTexture;

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxDistance = 70;
    controls.minDistance = 3;
    controls.maxPolarAngle = Math.PI / 2 + 0.05; // allow looking down to ground
    controlsRef.current = controls;

    // Lighting
    const ambient = new THREE.AmbientLight('#ffffff', config.ambientIntensity);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const keyLight = new THREE.DirectionalLight(config.keyLight.color, config.keyLight.intensity);
    keyLight.position.set(config.keyLight.x, config.keyLight.y, config.keyLight.z);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 60;
    const d = 16;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const fillLight = new THREE.DirectionalLight(config.fillLight.color, config.fillLight.intensity);
    fillLight.position.set(config.fillLight.x, config.fillLight.y, config.fillLight.z);
    scene.add(fillLight);
    fillLightRef.current = fillLight;

    // Ground Grid Helper
    const grid = new THREE.GridHelper(36, 36, 0x4f46e5, 0x1e293b);
    grid.position.y = -0.01;
    scene.add(grid);
    gridHelperRef.current = grid;

    // Ground shadow receiver plane
    const planeGeo = new THREE.PlaneGeometry(80, 80);
    const planeMat = new THREE.ShadowMaterial({ opacity: 0.35 });
    const shadowPlane = new THREE.Mesh(planeGeo, planeMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.02;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
    shadowPlaneRef.current = shadowPlane;

    // Interactive 3D Bomb Object (Sphere, Brass Collar, Fuse, Spark Light)
    const bombGroup = new THREE.Group();
    bombGroup.name = 'interactiveBombObject';

    const bombBodyGeo = new THREE.SphereGeometry(0.85, 24, 24);
    const bombBodyMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.85,
      roughness: 0.28,
      envMap: envTexture,
      envMapIntensity: 1.2
    });
    const bombBodyMesh = new THREE.Mesh(bombBodyGeo, bombBodyMat);
    bombBodyMesh.castShadow = true;
    bombGroup.add(bombBodyMesh);

    const collarGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.22, 16);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.9,
      roughness: 0.3
    });
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.position.y = 0.9;
    bombGroup.add(collarMesh);

    const fuseCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, 1.0, 0),
      new THREE.Vector3(0.1, 1.2, 0),
      new THREE.Vector3(0.25, 1.35, 0),
      new THREE.Vector3(0.35, 1.45, 0)
    );
    const fuseGeo = new THREE.TubeGeometry(fuseCurve, 12, 0.05, 8, false);
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    const fuseMesh = new THREE.Mesh(fuseGeo, fuseMat);
    bombGroup.add(fuseMesh);

    const sparkGeo = new THREE.SphereGeometry(0.12, 12, 12);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });
    const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
    sparkMesh.position.set(0.35, 1.45, 0);
    bombGroup.add(sparkMesh);

    const sparkLight = new THREE.PointLight(0xff6600, 1.8, 5);
    sparkLight.position.set(0.35, 1.45, 0);
    bombGroup.add(sparkLight);

    bombGroup.position.set(0, 1.3, 0);
    bombGroup.visible = config.interactiveBombEnabled && !isExplodedRef.current;
    scene.add(bombGroup);
    bombGroupRef.current = bombGroup;

    // Shockwave Mesh (expanding sphere ring on explosion)
    const shockGeo = new THREE.SphereGeometry(1, 32, 16);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xff7700,
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const shockwave = new THREE.Mesh(shockGeo, shockMat);
    shockwave.visible = false;
    scene.add(shockwave);
    shockwaveMeshRef.current = shockwave;

    // Initial camera placement
    setCameraPreset(config.cameraPreset);

    // Post-Processing Bloom Pipeline (EffectComposer + RenderPass + UnrealBloomPass + OutputPass)
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      config.bloomIntensity ?? 0.125,
      config.bloomRadius ?? 0.45,
      config.bloomThreshold ?? 0.25
    );
    bloomPass.enabled = config.bloomEnabled ?? true;
    composer.addPass(bloomPass);

    const bokehPass = new BokehPass(scene, camera, {
      focus: config.dofFocus ?? 18.0,
      aperture: config.dofAperture ?? 0.005,
      maxblur: config.dofMaxblur ?? 0.012
    });
    bokehPass.enabled = config.dofEnabled ?? false;
    composer.addPass(bokehPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    composerRef.current = composer;
    bloomPassRef.current = bloomPass;
    bokehPassRef.current = bokehPass;

    // Rebuild initial voxel mesh
    rebuildInstancedMesh();

    // Resize observer
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height);
          if (composerRef.current) {
            composerRef.current.setSize(width, height);
          }
          if (bloomPassRef.current) {
            bloomPassRef.current.resolution.set(width, height);
          }
          if (bokehPassRef.current) {
            bokehPassRef.current.setSize(width, height);
            const uniforms = (bokehPassRef.current as any).uniforms;
            if (uniforms && uniforms['aspect']) {
              uniforms['aspect'].value = camera.aspect;
            }
          }
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      controls.dispose();
      if (composerRef.current) {
        composerRef.current.dispose();
        composerRef.current = null;
      }
      bloomPassRef.current = null;
      bokehPassRef.current = null;
      renderer.dispose();
    };
  }, []);

  // Dynamically update Bloom Post-Processing Parameters without recreating the scene
  useEffect(() => {
    if (bloomPassRef.current) {
      bloomPassRef.current.enabled = config.bloomEnabled ?? true;
      bloomPassRef.current.threshold = Math.max(0.0, Math.min(1.0, config.bloomThreshold ?? 0.25));
      bloomPassRef.current.strength = Math.max(0.0, Math.min(4.0, config.bloomIntensity ?? 0.125));
      bloomPassRef.current.radius = Math.max(0.0, Math.min(2.0, config.bloomRadius ?? 0.45));
    }
  }, [config.bloomEnabled, config.bloomThreshold, config.bloomIntensity, config.bloomRadius]);

  // Dynamically update Depth of Field (DoF) Bokeh Parameters
  useEffect(() => {
    if (bokehPassRef.current) {
      bokehPassRef.current.enabled = config.dofEnabled ?? false;
      const uniforms = (bokehPassRef.current as any).uniforms;
      if (uniforms) {
        if (uniforms['focus']) {
          uniforms['focus'].value = config.dofFocus ?? 18.0;
        }
        if (uniforms['aperture']) {
          uniforms['aperture'].value = config.dofAperture ?? 0.005;
        }
        if (uniforms['maxblur']) {
          uniforms['maxblur'].value = config.dofMaxblur ?? 0.012;
        }
      }
    }
  }, [config.dofEnabled, config.dofFocus, config.dofAperture, config.dofMaxblur]);

  // Update theme background and shadow/grid styling
  useEffect(() => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;
    const shadowMat = shadowPlaneRef.current?.material as THREE.ShadowMaterial | undefined;

    switch (config.backgroundTheme) {
      case 'yellow':
        scene.background = new THREE.Color('#facc15'); // vibrant LEGO yellow
        if (shadowMat) shadowMat.opacity = 0.22;
        break;
      case 'white':
        scene.background = new THREE.Color('#f8fafc');
        if (shadowMat) shadowMat.opacity = 0.18;
        break;
      case 'grey':
        scene.background = new THREE.Color('#64748b');
        if (shadowMat) shadowMat.opacity = 0.24;
        break;
      case 'custom': {
        const customColor = new THREE.Color(
          config.customBgColor || `rgb(${config.customBgR}, ${config.customBgG}, ${config.customBgB})`
        );
        scene.background = customColor;
        // Approximate luminance
        const lum = 0.299 * customColor.r + 0.587 * customColor.g + 0.114 * customColor.b;
        if (shadowMat) {
          shadowMat.opacity = lum > 0.5 ? 0.2 : 0.35;
        }
        break;
      }
      case 'dark':
        scene.background = new THREE.Color('#0a0c12');
        if (shadowMat) shadowMat.opacity = 0.35;
        break;
      case 'midnight':
        scene.background = new THREE.Color('#030610');
        if (shadowMat) shadowMat.opacity = 0.38;
        break;
      case 'studio':
        scene.background = new THREE.Color('#131620');
        if (shadowMat) shadowMat.opacity = 0.32;
        break;
      case 'cyber':
        scene.background = new THREE.Color('#020b12');
        if (shadowMat) shadowMat.opacity = 0.36;
        break;
      case 'transparent':
        scene.background = null;
        if (shadowMat) shadowMat.opacity = 0.3;
        break;
    }
  }, [config.backgroundTheme, config.customBgColor, config.customBgR, config.customBgG, config.customBgB]);

  // Synchronize 3D bomb visibility with config
  useEffect(() => {
    if (bombGroupRef.current) {
      bombGroupRef.current.visible = config.interactiveBombEnabled && !isExplodedRef.current;
    }
  }, [config.interactiveBombEnabled]);

  // Update lighting when config changes
  useEffect(() => {
    if (keyLightRef.current) {
      keyLightRef.current.position.set(config.keyLight.x, config.keyLight.y, config.keyLight.z);
      keyLightRef.current.intensity = config.keyLight.intensity;
      keyLightRef.current.color.set(config.keyLight.color);
      keyLightRef.current.castShadow = config.shadows;
    }
    if (fillLightRef.current) {
      fillLightRef.current.position.set(config.fillLight.x, config.fillLight.y, config.fillLight.z);
      fillLightRef.current.intensity = config.fillLight.intensity;
      fillLightRef.current.color.set(config.fillLight.color);
    }
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = config.ambientIntensity;
    }
    if (gridHelperRef.current) {
      gridHelperRef.current.visible = config.groundGrid;
    }
    if (cameraRef.current) {
      cameraRef.current.fov = config.cameraFov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [config.keyLight, config.fillLight, config.ambientIntensity, config.groundGrid, config.shadows, config.cameraFov]);

  // Rebuild mesh when density, shape, or material parameters change
  useEffect(() => {
    rebuildInstancedMesh();
  }, [rebuildInstancedMesh]);

  // Rebuild mesh when media aspect ratio changes and matchInputAspect is enabled
  useEffect(() => {
    mediaFeed.onAspectRatioChange = (newAspect: number) => {
      if (config.matchInputAspect !== false) {
        if (Math.abs(newAspect - gridDimensionsRef.current.aspect) > 0.02) {
          rebuildInstancedMesh();
        }
      }
    };
    return () => {
      mediaFeed.onAspectRatioChange = undefined;
    };
  }, [mediaFeed, config.matchInputAspect, rebuildInstancedMesh]);

  // Interactive Bomb detonation logic
  const triggerBombExplosion = useCallback(() => {
    const instMesh = instancedMeshRef.current;
    if (!instMesh) return;
    const count = instMesh.count;
    const dummyMatrix = new THREE.Matrix4();
    const dummyPos = new THREE.Vector3();
    const dummyRot = new THREE.Quaternion();
    const dummyScale = new THREE.Vector3();
    const dummyEuler = new THREE.Euler();

    const bombPos = bombCenterRef.current;
    const bodies: RigidVoxel[] = [];

    for (let i = 0; i < count; i++) {
      instMesh.getMatrixAt(i, dummyMatrix);
      dummyMatrix.decompose(dummyPos, dummyRot, dummyScale);
      dummyEuler.setFromQuaternion(dummyRot);

      // If instance is hidden or erased
      if (dummyScale.x < 0.01 || dummyPos.y < -500) {
        bodies.push({
          x: dummyPos.x, y: -9999, z: dummyPos.z,
          vx: 0, vy: 0, vz: 0,
          rotX: 0, rotY: 0, rotZ: 0,
          vRotX: 0, vRotY: 0, vRotZ: 0,
          scaleX: 0.0001, scaleY: 0.0001, scaleZ: 0.0001,
          colliderRadius: 0.1,
          active: false
        });
        continue;
      }

      const dx = dummyPos.x - bombPos.x;
      const dy = dummyPos.y - bombPos.y;
      const dz = dummyPos.z - bombPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.1;
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;

      const baseForce = config.bombForce || 45;
      const falloff = 1 / (1 + dist * 0.07);
      const impulse = baseForce * falloff * (0.8 + Math.random() * 0.45);
      const upward = (config.bombUpwardBias !== undefined ? config.bombUpwardBias : 1.4);

      bodies.push({
        x: dummyPos.x,
        y: dummyPos.y,
        z: dummyPos.z,
        vx: nx * impulse + (Math.random() - 0.5) * 6,
        vy: Math.max(6, (ny + upward) * impulse * 0.75 + Math.random() * 9),
        vz: nz * impulse + (Math.random() - 0.5) * 6,
        rotX: dummyEuler.x,
        rotY: dummyEuler.y,
        rotZ: dummyEuler.z,
        vRotX: (Math.random() - 0.5) * 22,
        vRotY: (Math.random() - 0.5) * 22,
        vRotZ: (Math.random() - 0.5) * 22,
        scaleX: dummyScale.x,
        scaleY: dummyScale.y,
        scaleZ: dummyScale.z,
        colliderRadius: Math.max(0.2, (dummyScale.x + dummyScale.y + dummyScale.z) / 6),
        active: true
      });
    }

    rigidBodiesRef.current = bodies;
    isExplodedRef.current = true;
    shockwaveProgressRef.current = 0;
    cameraShakeRef.current = 1.0;

    if (bombGroupRef.current) {
      bombGroupRef.current.visible = false;
    }
    if (trailMeshRef.current) {
      trailMeshRef.current.visible = false;
    }

    onBombStateChange?.(true);
  }, [config.bombForce, config.bombUpwardBias, onBombStateChange]);

  // Reset bomb back to normal state
  const resetBombExplosion = useCallback(() => {
    isExplodedRef.current = false;
    if (bombGroupRef.current && config.interactiveBombEnabled) {
      bombGroupRef.current.visible = true;
    }
    if (trailMeshRef.current && config.motionTrails) {
      trailMeshRef.current.visible = true;
    }
    onBombStateChange?.(false);
  }, [config.interactiveBombEnabled, config.motionTrails, onBombStateChange]);

  // Restore all erased pixel objects
  const restoreErasedPixels = useCallback(() => {
    erasedCellsRef.current.clear();
    onErasedCountChange?.(0);
  }, [onErasedCountChange]);

  // Pointer event listeners for clicking 3D bomb and pixel erasing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const eraseAtPointer = (ndc: THREE.Vector2) => {
      if (!cameraRef.current || !instancedMeshRef.current) return;
      raycaster.setFromCamera(ndc, cameraRef.current);
      const hits = raycaster.intersectObject(instancedMeshRef.current);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        const instId = hits[0].instanceId;
        const { cols, rows } = gridDimensionsRef.current;
        const maxStack = config.stackUp ? Math.max(1, Math.min(8, config.maxStackLayers || 4)) : 1;
        const cellIdx = Math.floor(instId / maxStack);
        const row = Math.floor(cellIdx / cols);
        const col = cellIdx % cols;
        const rad = Math.max(1, config.eraseRadius || 1);

        let changed = false;
        for (let dr = -(rad - 1); dr <= (rad - 1); dr++) {
          for (let dc = -(rad - 1); dc <= (rad - 1); dc++) {
            const r = row + dr;
            const c = col + dc;
            if (r >= 0 && r < rows && c >= 0 && c < cols) {
              const idx = r * cols + c;
              if (!erasedCellsRef.current.has(idx)) {
                erasedCellsRef.current.add(idx);
                changed = true;
              }
            }
          }
        }
        if (changed) {
          onErasedCountChange?.(erasedCellsRef.current.size);
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!cameraRef.current || !sceneRef.current) return;
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, cameraRef.current);

      // 1. Check if user clicked on 3D Bomb
      if (config.interactiveBombEnabled && !isExplodedRef.current && bombGroupRef.current?.visible) {
        const bombHits = raycaster.intersectObjects(bombGroupRef.current.children, true);
        if (bombHits.length > 0) {
          triggerBombExplosion();
          return;
        }
      }

      // 2. Check if Erase mode is active
      if (config.interactiveEraseEnabled && !isExplodedRef.current && instancedMeshRef.current) {
        eraseAtPointer(mouse);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.buttons !== 1) return;
      if (config.interactiveEraseEnabled && !isExplodedRef.current && instancedMeshRef.current) {
        const rect = canvas.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        eraseAtPointer(mouse);
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);

    return () => {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
    };
  }, [
    config.interactiveBombEnabled,
    config.interactiveEraseEnabled,
    config.density,
    config.stackUp,
    config.maxStackLayers,
    config.eraseRadius,
    triggerBombExplosion,
    onErasedCountChange
  ]);

  // Animation Loop: Updates pixels, matrix transforms, colors, and renders
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const tempColor = new THREE.Color();

    const animate = (now: number) => {
      animationFrameIdRef.current = requestAnimationFrame(animate);

      const delta = Math.min((now - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = now;

      // Update simulation time
      simTimeRef.current += delta * config.speed;
      const t = simTimeRef.current;

      // Animate 3D bomb gentle bobbing & spark pulsing if visible
      if (bombGroupRef.current && bombGroupRef.current.visible) {
        bombGroupRef.current.position.y = 1.25 + Math.sin(t * 3.5) * 0.1;
        bombGroupRef.current.rotation.y = t * 0.7;
        const spark = bombGroupRef.current.children[3];
        if (spark) {
          const s = 1.0 + Math.sin(t * 18) * 0.35;
          spark.scale.set(s, s, s);
        }
      }

      // Animate explosion shockwave and camera shake
      if (shockwaveProgressRef.current < 1.0 && shockwaveMeshRef.current) {
        shockwaveProgressRef.current += delta * 2.2;
        const p = Math.min(1.0, shockwaveProgressRef.current);
        const shockScale = p * 35;
        shockwaveMeshRef.current.scale.set(shockScale, shockScale, shockScale);
        shockwaveMeshRef.current.visible = p < 0.98;
        const mat = shockwaveMeshRef.current.material as THREE.MeshBasicMaterial;
        if (mat) {
          mat.opacity = (1.0 - p) * 0.85;
        }
      }

      if (cameraShakeRef.current > 0.01 && cameraRef.current) {
        cameraShakeRef.current = Math.max(0, cameraShakeRef.current - delta * 3.2);
        const shakeAmp = cameraShakeRef.current * 0.45;
        cameraRef.current.position.x += (Math.random() - 0.5) * shakeAmp;
        cameraRef.current.position.y += (Math.random() - 0.5) * shakeAmp;
        cameraRef.current.position.z += (Math.random() - 0.5) * shakeAmp;
      }

      // Audio reactivity sampling
      const audioLevels = (config.audioEnabled && audioManager)
        ? audioManager.getLevels(config.audioSensitivity)
        : { overall: 0, bass: 0, mids: 0, treble: 0, peak: false };

      const bandValue = config.audioFrequencyBand === 'bass'
        ? audioLevels.bass
        : config.audioFrequencyBand === 'mids'
        ? audioLevels.mids
        : config.audioFrequencyBand === 'treble'
        ? audioLevels.treble
        : audioLevels.overall;

      const audioHeightMod = (config.audioEnabled && config.audioDriveHeight)
        ? 1.0 + (bandValue * config.audioHeightFactor * 2.2) + (audioLevels.peak ? 0.35 : 0)
        : 1.0;

      const audioScaleMod = (config.audioEnabled && config.audioDriveScale)
        ? 1.0 + (audioLevels.overall * config.audioScaleFactor * 1.5) + (audioLevels.peak ? 0.25 : 0)
        : 1.0;

      if (config.audioEnabled && config.audioDriveColor && config.audioColorMode === 'hue_cycle') {
        audioHueStateRef.current = (audioHueStateRef.current + delta * (0.05 + audioLevels.bass * config.audioColorFactor * 1.8)) % 1.0;
      }

      const audioTurbMod = (config.audioEnabled && config.audioDriveTurbulence)
        ? 1.0 + (audioLevels.mids * config.audioTurbulenceFactor * 2.5)
        : 1.0;

      // Controls update
      if (controlsRef.current) {
        controlsRef.current.update();
      }

      const instMesh = instancedMeshRef.current;
      if (instMesh) {
        if (isExplodedRef.current && rigidBodiesRef.current.length > 0) {
          // Rigidbody Physics Simulation: Pixels collide with ground plane
          const bodies = rigidBodiesRef.current;
          const dt = Math.min(delta, 0.033);
          const gravity = -28;
          const bounciness = config.bombBounciness !== undefined ? config.bombBounciness : 0.45;
          const friction = Math.pow(config.bombFriction !== undefined ? config.bombFriction : 0.92, dt * 60);

          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i];
            if (!b.active) continue;

            b.vy += gravity * dt;
            b.vx *= friction;
            b.vz *= friction;

            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;

            b.rotX += b.vRotX * dt;
            b.rotY += b.vRotY * dt;
            b.rotZ += b.vRotZ * dt;

            // Ground collider collision (ground plane at y = 0)
            const groundFloor = b.colliderRadius;
            if (b.y <= groundFloor) {
              b.y = groundFloor;
              if (Math.abs(b.vy) > 0.4) {
                b.vy = -b.vy * bounciness;
                b.vx *= 0.82;
                b.vz *= 0.82;
                b.vRotX *= 0.7;
                b.vRotY *= 0.7;
                b.vRotZ *= 0.7;
              } else {
                b.vy = 0;
                b.vx *= 0.88;
                b.vz *= 0.88;
                b.vRotX *= 0.85;
                b.vRotY *= 0.85;
                b.vRotZ *= 0.85;
              }
            }

            dummy.position.set(b.x, b.y, b.z);
            dummy.rotation.set(b.rotX, b.rotY, b.rotZ);
            dummy.scale.set(b.scaleX, b.scaleY, b.scaleZ);
            dummy.updateMatrix();
            instMesh.setMatrixAt(i, dummy.matrix);
          }

          instMesh.instanceMatrix.needsUpdate = true;
        } else {
          // Normal sampling and rendering
          const { cols, rows } = gridDimensionsRef.current;
          const mediaAspect = (config.matchInputAspect !== false) ? mediaFeed.getAspectRatio() : 1.0;
          if (Math.abs(mediaAspect - gridDimensionsRef.current.aspect) > 0.03) {
            rebuildInstancedMesh();
            return;
          }

          const sample: PixelSampleData = mediaFeed.sampleFrame(cols, rows, delta, config.speed);
          const pixelData = sample.data;

          if (pixelData) {
            const spacing = config.spacing;
            const halfDimX = ((cols - 1) * spacing) / 2;
            const halfDimZ = ((rows - 1) * spacing) / 2;
            const count = cols * rows;
            const maxStackLayers = config.stackUp ? Math.max(1, Math.min(8, config.maxStackLayers || 4)) : 1;
            const brickHeight = (config.shape === 'lego_stud_single')
              ? 0.8
              : (config.shape === 'lego_brick' ? 0.65 : (config.shape === 'cylinder' ? 0.95 : 0.88));

            if (!prevColorsRef.current || prevColorsRef.current.length !== count * 3) {
              prevColorsRef.current = new Float32Array(count * 3);
              prevPositionsYRef.current = new Float32Array(count);
            }

            const prevColors = prevColorsRef.current;
            const prevPosY = prevPositionsYRef.current!;
            const trailMesh = trailMeshRef.current;
            const trailSteps = (config.motionTrails && trailMesh && trailHistoryPosRef.current)
              ? Math.max(1, Math.min(6, config.trailLength || 3))
              : 0;
            const trailPosHist = trailHistoryPosRef.current;
            const trailColHist = trailHistoryColRef.current;

            let cellIndex = 0;

            for (let row = 0; row < rows; row++) {
              const staggerOffset = (config.stagger && row % 2 === 1) ? spacing * 0.5 : 0;
              const zPos = row * spacing - halfDimZ;

              for (let col = 0; col < cols; col++) {
                const xPos = col * spacing - halfDimX + staggerOffset;
                const pIdx = (row * cols + col) * 4;

                let r = pixelData[pIdx] / 255;
                let g = pixelData[pIdx + 1] / 255;
                let b = pixelData[pIdx + 2] / 255;

                // Calculate lightness and HSV
                let [hue, sat, val] = rgbToHsv(r, g, b);
                let lightness = val;

                // Audio color modulation
                if (config.audioEnabled && config.audioDriveColor) {
                  if (config.audioColorMode === 'hue_cycle') {
                    hue = (hue + audioHueStateRef.current) % 1.0;
                  } else if (config.audioColorMode === 'brightness_pulse') {
                    val = Math.min(1.0, val + (audioLevels.peak ? 0.35 : audioLevels.bass * 0.25) * config.audioColorFactor);
                  } else if (config.audioColorMode === 'saturation_boost') {
                    sat = Math.min(1.0, sat * (1.0 + audioLevels.bass * config.audioColorFactor * 0.9));
                  }
                }

                // Apply HSV and Color settings from script
                if (config.useHSV) {
                  if (config.hueShift !== 0) {
                    hue = (hue + config.hueShift) % 1.0;
                    if (hue < 0) hue += 1.0;
                  }
                  sat = Math.max(0, Math.min(1.0, sat * config.satMultiplier));
                  val = Math.max(0, Math.min(1.0, val * config.valMultiplier + config.brightness));

                  if (config.contrast !== 0) {
                    if (val < 0.5) {
                      val = Math.max(0, val - config.contrast * 0.5);
                    } else {
                      val = Math.min(1, val + config.contrast * 0.5);
                    }
                  }

                  const [nr, ng, nb] = hsvToRgb(hue, sat, val);
                  r = nr; g = ng; b = nb;
                  lightness = val;
                }

                if (config.invertLightness) {
                  lightness = 1.0 - lightness;
                }

                // Clipping and Erased check
                const isClipped = lightness < config.clipLow || lightness > config.clipHigh;
                const isErased = erasedCellsRef.current.has(cellIndex);

                // 3D Drift & Motion dynamics
                const nx = col / cols;
                const nz = row / rows;
                const waveTurbulence = (config.turbulence * audioTurbMod) * (
                  Math.sin(nx * 6 + t * 1.5) * Math.cos(nz * 6 + t * 1.2) +
                  Math.sin((nx + nz) * 8 + t * 2.0) * 0.5
                );

                const driftXPos = Math.sin(t * 0.8 + nz * 4) * config.driftX * 0.8;
                const driftYPos = Math.sin(t * 1.2 + nx * 5) * config.driftY * 0.8 + waveTurbulence;
                const driftZPos = Math.cos(t * 0.9 + nx * 4) * config.driftZ * 0.8;

                // Target Position Y (modulated by audio reactivity)
                let targetY = lightness * config.posStrengthY * audioHeightMod + driftYPos;
                if (config.invertPos) {
                  targetY = (1.0 - lightness) * config.posStrengthY * audioHeightMod + driftYPos;
                }

                if (config.centeredMotion) {
                  targetY -= (config.posStrengthY * 0.5);
                }

                if (config.posDeltaType === 'stepped') {
                  const step = Math.max(0.1, config.posStep);
                  targetY = Math.round(targetY / step) * step;
                } else if (config.posDeltaType === 'exponential') {
                  targetY = Math.pow(lightness, 2.2) * config.posStrengthY * audioHeightMod + driftYPos;
                }

                // Smooth Motion interpolation
                let currentY = targetY;
                if (config.smoothMotion) {
                  const smoothFactor = Math.min(1.0, delta * config.smoothSpeed);
                  currentY = prevPosY[cellIndex] + (targetY - prevPosY[cellIndex]) * smoothFactor;
                }
                prevPosY[cellIndex] = currentY;

                // Scale calculations (modulated by audio reactivity)
                let scaleVal = lightness * config.scaleStrength * audioScaleMod;
                if (config.invertScale) {
                  scaleVal = (1.0 - lightness) * config.scaleStrength * audioScaleMod;
                }
                scaleVal = Math.max(config.minScale, Math.min(config.maxScale * 1.5, scaleVal));

                if (isClipped || isErased) {
                  scaleVal = 0.0001; // hidden
                }

                const finalPosX = xPos + driftXPos + (config.posStrengthX * lightness);
                const finalPosZ = zPos + driftZPos + (config.posStrengthZ * lightness);

                // Rotation Dynamics (scaled by voxelRotationIntensity)
                const rotIntensity = config.voxelRotationIntensity !== undefined ? config.voxelRotationIntensity : 1.0;
                let rotX = config.rotStrengthX * lightness * Math.PI * rotIntensity;
                let rotY = config.rotStrengthY * lightness * Math.PI * 2 * rotIntensity;
                let rotZ = config.rotStrengthZ * lightness * Math.PI * rotIntensity;

                if (config.autoSpin) {
                  rotY += t * 1.5 * rotIntensity;
                }

                if (config.rotDeltaType === 'stepped') {
                  const stepRad = (config.rotStep * Math.PI) / 180;
                  rotY = Math.round(rotY / stepRad) * stepRad;
                }

                // Color Palette & Color Decay over time
                let targetR = 1.0, targetG = 1.0, targetB = 1.0;
                if (config.depthColorMode) {
                  let depthT = lightness;
                  if (config.depthGradientCycle && config.depthGradientCycle !== 1.0) {
                    depthT = (depthT * config.depthGradientCycle) % 1.0;
                  }
                  if (config.depthGradientInvert) {
                    depthT = 1.0 - depthT;
                  }
                  [targetR, targetG, targetB] = getDepthGradientRgb(depthT, config.depthGradientPalette);
                } else if (config.useColors) {
                  [targetR, targetG, targetB] = getPaletteColor(config.palette, lightness, r, g, b);
                }

                const cIdx = cellIndex * 3;
                let finalR = targetR;
                let finalG = targetG;
                let finalB = targetB;

                if (config.colorDecay > 0) {
                  const decayBlend = Math.min(1.0, (1.0 - config.colorDecay * 0.95) * (delta * 30));
                  finalR = prevColors[cIdx] + (targetR - prevColors[cIdx]) * decayBlend;
                  finalG = prevColors[cIdx + 1] + (targetG - prevColors[cIdx + 1]) * decayBlend;
                  finalB = prevColors[cIdx + 2] + (targetB - prevColors[cIdx + 2]) * decayBlend;
                } else if (config.smoothColors) {
                  const colBlend = Math.min(1.0, delta * config.smoothColorSpeed);
                  finalR = prevColors[cIdx] + (targetR - prevColors[cIdx]) * colBlend;
                  finalG = prevColors[cIdx + 1] + (targetG - prevColors[cIdx + 1]) * colBlend;
                  finalB = prevColors[cIdx + 2] + (targetB - prevColors[cIdx + 2]) * colBlend;
                }

                prevColors[cIdx] = finalR;
                prevColors[cIdx + 1] = finalG;
                prevColors[cIdx + 2] = finalB;

                // Stacking vs Standard Matrix Placement
                if (config.stackUp) {
                  const numLayers = (isClipped || isErased) ? 0 : Math.max(1, Math.min(maxStackLayers, Math.round(lightness * config.stackFactor * maxStackLayers)));
                  for (let layer = 0; layer < maxStackLayers; layer++) {
                    const instIdx = cellIndex * maxStackLayers + layer;
                    if (layer < numLayers) {
                      const isRemoved = (layer > 0 && config.randomStackRemoval) &&
                        (((col * 43 + row * 19 + layer * 11) % 100) / 100 < (config.stackRemovalChance || 0.2));

                      if (isRemoved) {
                        dummy.position.set(finalPosX, -9999, finalPosZ);
                        dummy.scale.set(0.0001, 0.0001, 0.0001);
                        dummy.updateMatrix();
                        instMesh.setMatrixAt(instIdx, dummy.matrix);
                      } else {
                        dummy.position.set(finalPosX, currentY + (layer * brickHeight), finalPosZ);
                        dummy.rotation.set(rotX, rotY, rotZ);
                        if (config.scaleYOnly) {
                          dummy.scale.set(1.0, scaleVal, 1.0);
                        } else {
                          dummy.scale.set(scaleVal, scaleVal, scaleVal);
                        }
                        dummy.updateMatrix();
                        instMesh.setMatrixAt(instIdx, dummy.matrix);

                        // Slight shading difference between stacked layers to accent 3D bricks
                        const layerShade = 1.0 - (layer * 0.04);
                        tempColor.setRGB(finalR * layerShade, finalG * layerShade, finalB * layerShade);
                        instMesh.setColorAt(instIdx, tempColor);
                      }
                    } else {
                      dummy.position.set(finalPosX, -9999, finalPosZ);
                      dummy.scale.set(0.0001, 0.0001, 0.0001);
                      dummy.updateMatrix();
                      instMesh.setMatrixAt(instIdx, dummy.matrix);
                    }
                  }
                } else {
                  dummy.position.set(finalPosX, currentY, finalPosZ);
                  dummy.rotation.set(rotX, rotY, rotZ);
                  if (config.scaleYOnly) {
                    dummy.scale.set(1.0, scaleVal, 1.0);
                  } else {
                    dummy.scale.set(scaleVal, scaleVal, scaleVal);
                  }
                  dummy.updateMatrix();
                  instMesh.setMatrixAt(cellIndex, dummy.matrix);

                  tempColor.setRGB(finalR, finalG, finalB);
                  instMesh.setColorAt(cellIndex, tempColor);
                }

                // Motion Trails processing for dynamic light-painting visuals
                if (trailSteps > 0 && trailMesh && trailPosHist && trailColHist) {
                  const baseHistIdx = cellIndex * trailSteps * 3;

                  for (let s = 0; s < trailSteps; s++) {
                    const trailInstIdx = cellIndex * trailSteps + s;
                    const hIdx = baseHistIdx + s * 3;
                    const hx = trailPosHist[hIdx];
                    const hy = trailPosHist[hIdx + 1];
                    const hz = trailPosHist[hIdx + 2];
                    const hr = trailColHist[hIdx];
                    const hg = trailColHist[hIdx + 1];
                    const hb = trailColHist[hIdx + 2];

                    const fade = Math.pow(config.trailDecay, s + 1);

                    if ((hx === 0 && hy === 0 && hz === 0) || isClipped || isErased) {
                      dummy.position.set(finalPosX, -9999, finalPosZ);
                      dummy.scale.set(0.0001, 0.0001, 0.0001);
                      dummy.updateMatrix();
                      trailMesh.setMatrixAt(trailInstIdx, dummy.matrix);
                    } else {
                      dummy.position.set(hx, hy, hz);
                      dummy.rotation.set(rotX, rotY, rotZ);
                      const trailScale = Math.max(0.001, scaleVal * fade * (1.0 - (s * 0.12)));
                      dummy.scale.set(trailScale, trailScale, trailScale);
                      dummy.updateMatrix();
                      trailMesh.setMatrixAt(trailInstIdx, dummy.matrix);

                      tempColor.setRGB(hr * fade, hg * fade, hb * fade);
                      trailMesh.setColorAt(trailInstIdx, tempColor);
                    }
                  }

                  // Shift history backwards and record current position at front
                  for (let s = trailSteps - 1; s > 0; s--) {
                    trailPosHist[baseHistIdx + s * 3] = trailPosHist[baseHistIdx + (s - 1) * 3];
                    trailPosHist[baseHistIdx + s * 3 + 1] = trailPosHist[baseHistIdx + (s - 1) * 3 + 1];
                    trailPosHist[baseHistIdx + s * 3 + 2] = trailPosHist[baseHistIdx + (s - 1) * 3 + 2];
                    trailColHist[baseHistIdx + s * 3] = trailColHist[baseHistIdx + (s - 1) * 3];
                    trailColHist[baseHistIdx + s * 3 + 1] = trailColHist[baseHistIdx + (s - 1) * 3 + 1];
                    trailColHist[baseHistIdx + s * 3 + 2] = trailColHist[baseHistIdx + (s - 1) * 3 + 2];
                  }
                  trailPosHist[baseHistIdx] = finalPosX;
                  trailPosHist[baseHistIdx + 1] = currentY;
                  trailPosHist[baseHistIdx + 2] = finalPosZ;
                  trailColHist[baseHistIdx] = finalR;
                  trailColHist[baseHistIdx + 1] = finalG;
                  trailColHist[baseHistIdx + 2] = finalB;
                }

                cellIndex++;
              }
            }

            instMesh.instanceMatrix.needsUpdate = true;
            if (instMesh.instanceColor) {
              instMesh.instanceColor.needsUpdate = true;
            }

            if (trailMesh && trailSteps > 0) {
              trailMesh.instanceMatrix.needsUpdate = true;
              if (trailMesh.instanceColor) {
                trailMesh.instanceColor.needsUpdate = true;
              }
            }
          }
        }
      }

      // Render Scene (Direct or via Post-Processing Composer for Bloom & DoF)
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        if ((config.bloomEnabled || config.dofEnabled) && composerRef.current) {
          composerRef.current.render();
        } else {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
      }

      // FPS tracking calculation
      fpsFramesRef.current++;
      if (now - lastFpsTimeRef.current >= 1000) {
        const currentFps = Math.round((fpsFramesRef.current * 1000) / (now - lastFpsTimeRef.current));
        const stackMult = config.stackUp ? Math.max(1, Math.min(8, config.maxStackLayers || 4)) : 1;
        const totalVoxels = gridDimensionsRef.current.cols * gridDimensionsRef.current.rows * stackMult;
        onFpsUpdate?.(currentFps, totalVoxels);
        fpsFramesRef.current = 0;
        lastFpsTimeRef.current = now;
      }
    };

    animationFrameIdRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
    };
  }, [config, mediaFeed, audioManager, onFpsUpdate]);

  // Video Recording handler
  useEffect(() => {
    if (isRecording && canvasRef.current && onRecordingComplete) {
      const stream = canvasRef.current.captureStream(60);
      recordedChunksRef.current = [];

      try {
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : 'video/mp4';

        const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12000000 });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            recordedChunksRef.current.push(e.data);
          }
        };

        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: mimeType });
          onRecordingComplete(blob);
        };

        recorder.start();

        const timer = setTimeout(() => {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }, recordingSeconds * 1000);

        return () => {
          clearTimeout(timer);
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        };
      } catch (err) {
        console.error('Failed to initialize MediaRecorder:', err);
      }
    }
  }, [isRecording, recordingSeconds, onRecordingComplete]);

  // Expose handles to parent via ref
  React.useImperativeHandle(ref, () => ({
    takeSnapshot: async (multiplier = 2): Promise<string> => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return '';

      const originalSize = new THREE.Vector2();
      renderer.getSize(originalSize);

      const targetW = Math.round(originalSize.x * multiplier);
      const targetH = Math.round(originalSize.y * multiplier);

      renderer.setSize(targetW, targetH, false);
      camera.aspect = targetW / targetH;
      camera.updateProjectionMatrix();

      if ((config.bloomEnabled || config.dofEnabled) && composerRef.current) {
        composerRef.current.setSize(targetW, targetH);
        if (bloomPassRef.current) {
          bloomPassRef.current.resolution.set(targetW, targetH);
        }
        if (bokehPassRef.current) {
          bokehPassRef.current.setSize(targetW, targetH);
        }
        composerRef.current.render();
      } else {
        renderer.render(scene, camera);
      }
      const dataUrl = renderer.domElement.toDataURL('image/png', 1.0);

      // Restore original resolution
      renderer.setSize(originalSize.x, originalSize.y, false);
      camera.aspect = originalSize.x / originalSize.y;
      camera.updateProjectionMatrix();
      if ((config.bloomEnabled || config.dofEnabled) && composerRef.current) {
        composerRef.current.setSize(originalSize.x, originalSize.y);
        if (bloomPassRef.current) {
          bloomPassRef.current.resolution.set(originalSize.x, originalSize.y);
        }
        if (bokehPassRef.current) {
          bokehPassRef.current.setSize(originalSize.x, originalSize.y);
        }
        composerRef.current.render();
      } else {
        renderer.render(scene, camera);
      }

      return dataUrl;
    },
    export3DSnapshot: async (format: 'obj' | 'fbx' = 'obj', customFilename?: string): Promise<Export3DResult | null> => {
      const instMesh = instancedMeshRef.current;
      if (!instMesh) return null;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = customFilename || `pixel_popper_snapshot_${timestamp}.${format}`;
      if (format === 'fbx') {
        return exportToFBX(instMesh, filename);
      } else {
        return exportToOBJ(instMesh, filename);
      }
    },
    resetCamera: () => {
      setCameraPreset(config.cameraPreset);
    },
    setCameraPreset,
    triggerBombExplosion,
    resetBombExplosion,
    restoreErasedPixels
  }));

  return (
    <div ref={containerRef} id="viewport-3d-container" className="relative w-full h-full overflow-hidden select-none touch-none">
      <canvas
        ref={canvasRef}
        id="viewport-canvas"
        className={`w-full h-full block ${config.interactiveEraseEnabled ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />
    </div>
  );
});

Viewport3D.displayName = 'Viewport3D';
