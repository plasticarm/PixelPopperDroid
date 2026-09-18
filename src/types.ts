export type InputSourceType = 'procedural' | 'camera' | 'image' | 'video';

export type PrimitiveShape = 
  | 'cube' 
  | 'sphere' 
  | 'cylinder' 
  | 'pyramid' 
  | 'octahedron' 
  | 'torus' 
  | 'capsule' 
  | 'dodecahedron'
  | 'lego_brick'
  | 'lego_stud_single'
  | 'beveled_cube'
  | 'imported_custom';

export type DepthGradientPalette = 
  | 'turbo' 
  | 'viridis' 
  | 'magma' 
  | 'thermal' 
  | 'cyber' 
  | 'sunset' 
  | 'ocean' 
  | 'neon';

export interface CustomModelMeta {
  id: string;
  name: string;
  format: 'obj' | 'fbx';
  vertexCount: number;
  timestamp: number;
  sizeBytes: number;
  fileSize?: number;
}

export interface ExportedMediaItem {
  id: string;
  type: 'image' | 'video' | '3d';
  title: string;
  name: string;
  format: 'png' | 'webm' | 'obj' | 'fbx';
  url: string;
  dataUrl: string;
  sizeBytes: number;
  fileSize: number;
  timestamp: number;
  thumbnailUrl?: string;
  resolution?: string;
}

export type MaterialType = 'glass' | 'metal' | 'plastic' | 'matte' | 'neon' | 'chrome';

export type ColorPalette = 
  | 'original' 
  | 'cyberpunk' 
  | 'synthwave' 
  | 'emerald_matrix' 
  | 'liquid_gold' 
  | 'thermal' 
  | 'vaporwave' 
  | 'sunset' 
  | 'monochrome';

export type CameraPreset = 'perspective_iso' | 'front' | 'top' | 'cinematic' | 'side';

export interface LightConfig {
  x: number;
  y: number;
  z: number;
  intensity: number;
  color: string;
}

export interface PixelPopperConfig {
  // Input Settings
  inputSource: InputSourceType;
  selectedSample: string;
  isMediaPlaying: boolean;
  cameraFacingMode: 'user' | 'environment';
  
  // Grid and Geometry
  density: number; // grid size e.g. 24, 32, 48, 64
  matchInputAspect: boolean; // dynamically matches grid aspect ratio to input source (prevents cropping & distortion)
  spacing: number;
  shape: PrimitiveShape;
  customModelId?: string; // id of imported custom 3D model when shape is 'imported_custom'
  stagger: boolean;
  faceUp: boolean;
  centeredMotion: boolean;

  // Shading & Material
  materialType: MaterialType;
  roughness: number;
  metalness: number;
  transmission: number; // for glass
  ior: number; // index of refraction
  clearcoat: number;
  wireframe: boolean;

  // Displacement & Motion
  posStrengthY: number;
  posStrengthX: number;
  posStrengthZ: number;
  invertPos: boolean;
  posDeltaType: 'linear' | 'stepped' | 'exponential';
  posStep: number;
  
  // Speed, Drift & Decay
  speed: number;
  driftX: number;
  driftY: number;
  driftZ: number;
  turbulence: number;
  colorDecay: number; // 0 (instant) to 0.95 (ghostly persistence trails)
  
  // Motion Trails (Light-painting 3D paths)
  motionTrails: boolean;
  trailLength: number; // 1 to 6 historical steps
  trailDecay: number; // 0.1 to 0.95 fade rate
  trailGlow: boolean; // additive light-painting luminescence

  // Audio Reactivity
  audioEnabled: boolean;
  audioSource: 'microphone' | 'procedural_beat' | 'audio_file';
  audioSensitivity: number; // 0.2 to 3.0
  audioFrequencyBand: 'all' | 'bass' | 'mids' | 'treble';
  audioDriveHeight: boolean;
  audioHeightFactor: number; // 0 to 3.0
  audioDriveScale: boolean;
  audioScaleFactor: number; // 0 to 3.0
  audioDriveColor: boolean;
  audioColorMode: 'hue_cycle' | 'brightness_pulse' | 'saturation_boost' | 'palette_shift';
  audioColorFactor: number; // 0 to 2.0
  audioDriveTurbulence: boolean;
  audioTurbulenceFactor: number;

  // Rotation
  rotStrengthX: number;
  rotStrengthY: number;
  rotStrengthZ: number;
  voxelRotationIntensity: number; // Overall voxel rotation intensity factor (0.0 to 5.0)
  autoSpin: boolean;
  rotStep: number;
  rotDeltaType: 'linear' | 'stepped';

  // Scale
  doScale: boolean;
  scaleStrength: number;
  minScale: number;
  maxScale: number;
  scaleYOnly: boolean;
  invertScale: boolean;

  // Smoothing
  smoothMotion: boolean;
  smoothSpeed: number;
  smoothColors: boolean;
  smoothColorSpeed: number;

  // Color & HSV Adjustments
  useColors: boolean;
  palette: ColorPalette;
  depthColorMode: boolean; // Visualize voxel depth / displacement as a rich mathematical color gradient instead of source colors
  depthGradientPalette: DepthGradientPalette; // Turbo, Viridis, Magma, Thermal, Cyber, Sunset, Ocean, Neon
  depthGradientInvert: boolean; // Invert gradient direction (near-to-far or far-to-near)
  depthGradientCycle: number; // 0.5 to 3.0 frequency / range scale
  useHSV: boolean;
  hueShift: number;
  satMultiplier: number;
  valMultiplier: number;
  brightness: number;
  contrast: number;
  invertLightness: boolean;
  clipLow: number;
  clipHigh: number;

  // Stacking (Voxel Towers / Lego Bricks)
  stackUp: boolean;
  stackFactor: number;
  maxStackLayers: number;
  randomStackRemoval: boolean;
  stackRemovalChance: number;

  // Scene & Lighting
  cameraPreset: CameraPreset;
  cameraFov: number;
  keyLight: LightConfig;
  fillLight: LightConfig;
  ambientIntensity: number;
  shadows: boolean;
  groundGrid: boolean;
  groundReflection: boolean;
  backgroundTheme: 'dark' | 'midnight' | 'studio' | 'cyber' | 'white' | 'grey' | 'yellow' | 'custom' | 'transparent';
  customBgColor: string; // e.g. '#64748b'
  customBgR: number; // 0-255
  customBgG: number; // 0-255
  customBgB: number; // 0-255

  // Post-Processing Bloom & Light Bleed
  bloomEnabled: boolean;
  bloomThreshold: number; // 0.0 to 1.0 (luminance cutoff above which voxels bleed light)
  bloomIntensity: number; // 0.0 to 3.0 (light bleed and glow strength)
  bloomRadius: number; // 0.0 to 1.5 (diffusion spread radius of the bloom)

  // Depth of Field (DoF Bokeh)
  dofEnabled: boolean;
  dofFocus: number; // 1.0 to 60.0 (focal distance in world units)
  dofAperture: number; // 0.0001 to 0.04 (lens blur strength)
  dofMaxblur: number; // 0.001 to 0.04 (maximum blur radius)

  // Interactive Elements
  interactiveBombEnabled: boolean;
  interactiveBombExploded: boolean;
  bombForce: number; // explosive impulse strength
  bombUpwardBias: number; // upward lift multiplier
  bombBounciness: number; // ground restitution
  bombFriction: number; // ground friction decay
  interactiveEraseEnabled: boolean;
  eraseRadius: number; // 1 to 4 voxels radius

  // UI Auto-Hide
  uiTimeout: number; // seconds (0 = never hide, 3, 5, 10, 20)
}

export interface Preset {
  id: string;
  name: string;
  category: string;
  description: string;
  badge: string;
  config: Partial<PixelPopperConfig>;
}

export interface SampleMedia {
  id: string;
  name: string;
  type: 'image' | 'video';
  url: string;
  thumb: string;
  aspectRatio: number;
}
