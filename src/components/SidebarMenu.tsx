import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Camera,
  Layers,
  Palette,
  Sliders,
  Sun,
  Download,
  X,
  Upload,
  RefreshCw,
  Play,
  Pause,
  Box,
  Circle,
  Cylinder,
  Triangle,
  Diamond,
  Donut,
  Pill,
  Hexagon,
  Eye,
  Check,
  RotateCcw,
  Video,
  Image as ImageIcon,
  Volume2,
  Mic,
  Music,
  Trash2,
  Plus,
  Bomb,
  Eraser,
  Flame,
  Aperture,
  Film,
  FileCode,
  ExternalLink
} from 'lucide-react';
import {
  PixelPopperConfig,
  PrimitiveShape,
  MaterialType,
  ColorPalette,
  CameraPreset,
  DepthGradientPalette,
  CustomModelMeta,
  ExportedMediaItem
} from '../types';
import { PRESETS } from '../utils/presets';
import { SAMPLE_IMAGES, PROCEDURAL_MODES, MediaFeedManager } from '../utils/mediaFeeds';
import { loadCustomPresets, saveCustomPreset, deleteCustomPreset, CustomPreset } from '../utils/customPresets';
import { AudioReactiveManager } from '../utils/audioReactive';
import { DEPTH_GRADIENT_PALETTES } from '../utils/depthGradients';

interface SidebarMenuProps {
  isOpen: boolean;
  onClose: () => void;
  config: PixelPopperConfig;
  onChangeConfig: (newConfig: Partial<PixelPopperConfig>) => void;
  mediaFeed: MediaFeedManager;
  audioManager?: AudioReactiveManager;
  onSnapshot: (multiplier: number) => void;
  onStartRecord: (seconds: number) => void;
  isRecording: boolean;
  onResetDefaults: () => void;
  onCaptureThumbnail?: () => Promise<string>;
  onTriggerBomb?: () => void;
  onResetBomb?: () => void;
  isBombExploded?: boolean;
  onRestoreErased?: () => void;
  erasedCount?: number;
  onExport3D?: (format: 'obj' | 'fbx') => Promise<void> | void;
  isExporting3D?: boolean;
  exportedMediaList?: ExportedMediaItem[];
  onDeleteExportedMedia?: (id: string) => void;
  onClearAllExportedMedia?: () => void;
  cachedCustomModels?: CustomModelMeta[];
  onImportCustomModel?: (file: File) => Promise<void>;
  onDeleteCustomModel?: (id: string) => void;
  onSelectCustomModel?: (id: string) => void;
}

type TabType = 'presets' | 'interactive' | 'input' | 'grid' | 'audio' | 'motion' | 'materials' | 'colors' | 'scene' | 'export';

export const SidebarMenu: React.FC<SidebarMenuProps> = ({
  isOpen,
  onClose,
  config,
  onChangeConfig,
  mediaFeed,
  audioManager,
  onSnapshot,
  onStartRecord,
  isRecording,
  onResetDefaults,
  onCaptureThumbnail,
  onTriggerBomb,
  onResetBomb,
  isBombExploded = false,
  onRestoreErased,
  erasedCount = 0,
  onExport3D,
  isExporting3D = false,
  exportedMediaList = [],
  onDeleteExportedMedia,
  onClearAllExportedMedia,
  cachedCustomModels = [],
  onImportCustomModel,
  onDeleteCustomModel,
  onSelectCustomModel
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('presets');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [snapshotMultiplier, setSnapshotMultiplier] = useState(2);
  const [recordDuration, setRecordDuration] = useState(5);
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>(() => loadCustomPresets());
  const [newPresetName, setNewPresetName] = useState('');
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetSaveSuccess, setPresetSaveSuccess] = useState(false);
  const [audioMeter, setAudioMeter] = useState({ bass: 0, mids: 0, treble: 0, peak: false });
  const [isImportingModel, setIsImportingModel] = useState(false);
  const [previewMediaModal, setPreviewMediaModal] = useState<ExportedMediaItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const modelFileInputRef = useRef<HTMLInputElement>(null);

  // Live audio frequency meter updates for the Audio Reactive tab
  useEffect(() => {
    if (!config.audioEnabled || !audioManager) return;
    const interval = setInterval(() => {
      const levels = audioManager.getLevels(config.audioSensitivity);
      setAudioMeter({
        bass: levels.bass,
        mids: levels.mids,
        treble: levels.treble,
        peak: levels.peak
      });
    }, 60);
    return () => clearInterval(interval);
  }, [config.audioEnabled, config.audioSensitivity, audioManager]);

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'presets', label: 'Presets', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'interactive', label: 'Interactive Elements', icon: <Bomb className="w-4 h-4" /> },
    { id: 'input', label: 'Input Feed', icon: <Camera className="w-4 h-4" /> },
    { id: 'grid', label: 'Grid & Stacking', icon: <Layers className="w-4 h-4" /> },
    { id: 'audio', label: 'Audio Reactive', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'motion', label: 'Motion & Trails', icon: <Sliders className="w-4 h-4" /> },
    { id: 'materials', label: 'Materials', icon: <Box className="w-4 h-4" /> },
    { id: 'colors', label: 'Colors & Decay', icon: <Palette className="w-4 h-4" /> },
    { id: 'scene', label: 'Scene & Backdrop', icon: <Sun className="w-4 h-4" /> },
    { id: 'export', label: 'Export', icon: <Download className="w-4 h-4" /> }
  ];

  const shapes: { id: PrimitiveShape; label: string; icon: React.ReactNode }[] = [
    { id: 'cube', label: 'Voxel Box', icon: <Box className="w-4 h-4" /> },
    { id: 'beveled_cube', label: 'Beveled Cube', icon: <Box className="w-4 h-4" /> },
    { id: 'lego_brick', label: 'Lego Stud Brick', icon: <Layers className="w-4 h-4" /> },
    { id: 'lego_stud_single', label: 'Single Stud Lego', icon: <Layers className="w-4 h-4" /> },
    { id: 'sphere', label: 'Sphere', icon: <Circle className="w-4 h-4" /> },
    { id: 'cylinder', label: 'Pillar', icon: <Cylinder className="w-4 h-4" /> },
    { id: 'pyramid', label: 'Pyramid', icon: <Triangle className="w-4 h-4" /> },
    { id: 'octahedron', label: 'Diamond', icon: <Diamond className="w-4 h-4" /> },
    { id: 'torus', label: 'Torus', icon: <Donut className="w-4 h-4" /> },
    { id: 'capsule', label: 'Capsule', icon: <Pill className="w-4 h-4" /> },
    { id: 'dodecahedron', label: 'Crystal', icon: <Hexagon className="w-4 h-4" /> }
  ];

  const materials: { id: MaterialType; label: string; desc: string }[] = [
    { id: 'glass', label: 'Optical Glass', desc: 'Refractive transmission, IOR & transparency' },
    { id: 'metal', label: 'Gloss Metal', desc: 'Polished metallic specular reflections' },
    { id: 'chrome', label: 'Mirror Chrome', desc: 'Ultra-reflective 100% specular finish' },
    { id: 'plastic', label: 'Sleek Plastic', desc: 'Glossy sheen with clearcoat' },
    { id: 'matte', label: 'Diffuse Matte', desc: 'Smooth non-reflective chalk/clay' },
    { id: 'neon', label: 'Cyber Neon', desc: 'Emissive core with electric aura' }
  ];

  const palettes: { id: ColorPalette; label: string; colorPreview: string }[] = [
    { id: 'original', label: 'Source RGB', colorPreview: 'bg-gradient-to-r from-red-500 via-green-500 to-blue-500' },
    { id: 'cyberpunk', label: 'Cyberpunk Neon', colorPreview: 'bg-gradient-to-r from-purple-600 via-cyan-400 to-yellow-400' },
    { id: 'synthwave', label: 'Retro Synthwave', colorPreview: 'bg-gradient-to-r from-indigo-900 via-pink-500 to-orange-400' },
    { id: 'emerald_matrix', label: 'Phosphor Matrix', colorPreview: 'bg-gradient-to-r from-emerald-950 via-green-500 to-emerald-200' },
    { id: 'liquid_gold', label: 'Liquid 24K Gold', colorPreview: 'bg-gradient-to-r from-stone-900 via-amber-600 to-amber-200' },
    { id: 'thermal', label: 'Thermal Infrared', colorPreview: 'bg-gradient-to-r from-blue-600 via-green-400 to-red-500' },
    { id: 'vaporwave', label: 'Pastel Dream', colorPreview: 'bg-gradient-to-r from-sky-400 via-purple-300 to-pink-400' },
    { id: 'sunset', label: 'Golden Sunset', colorPreview: 'bg-gradient-to-r from-purple-900 via-rose-500 to-amber-400' },
    { id: 'monochrome', label: 'Obsidian White', colorPreview: 'bg-gradient-to-r from-neutral-900 via-neutral-500 to-neutral-100' }
  ];

  // Camera toggle handler
  const handleToggleCamera = async () => {
    if (cameraActive) {
      mediaFeed.stopCamera();
      setCameraActive(false);
      onChangeConfig({ inputSource: 'procedural' });
    } else {
      const ok = await mediaFeed.startCamera(cameraFacing);
      if (ok) {
        setCameraActive(true);
        onChangeConfig({ inputSource: 'camera' });
      }
    }
  };

  const handleFlipCamera = async () => {
    const nextFacing = cameraFacing === 'user' ? 'environment' : 'user';
    setCameraFacing(nextFacing);
    if (cameraActive) {
      await mediaFeed.startCamera(nextFacing);
    }
  };

  const handleSelectProcedural = (modeId: string) => {
    mediaFeed.setProceduralMode(modeId);
    mediaFeed.setMode('procedural');
    setCameraActive(false);
    onChangeConfig({ inputSource: 'procedural', selectedSample: modeId });
  };

  const handleSelectSampleImage = async (url: string, id: string) => {
    await mediaFeed.loadImageUrl(url);
    setCameraActive(false);
    onChangeConfig({ inputSource: 'image', selectedSample: id });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      await mediaFeed.loadImageFile(file);
      setCameraActive(false);
      onChangeConfig({ inputSource: 'image', selectedSample: file.name });
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      await mediaFeed.loadVideoFile(file);
      setCameraActive(false);
      onChangeConfig({ inputSource: 'video', selectedSample: file.name });
    }
  };

  const handleTogglePlayPause = () => {
    const isPlaying = mediaFeed.togglePlayPause();
    setVideoPlaying(isPlaying);
    onChangeConfig({ isMediaPlaying: isPlaying });
  };

  const handleSaveCustomPreset = async () => {
    if (!newPresetName.trim()) return;
    setIsSavingPreset(true);
    let thumbnail = '';
    if (onCaptureThumbnail) {
      try {
        thumbnail = await onCaptureThumbnail();
      } catch (err) {
        console.warn('Could not generate thumbnail', err);
      }
    }
    saveCustomPreset(newPresetName, config, thumbnail);
    setCustomPresets(loadCustomPresets());
    setNewPresetName('');
    setIsSavingPreset(false);
    setPresetSaveSuccess(true);
    setTimeout(() => setPresetSaveSuccess(false), 3000);
  };

  const handleDeleteCustomPreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteCustomPreset(id);
    setCustomPresets(loadCustomPresets());
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop on mobile */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          />

          {/* Slide-out Drawer Panel */}
          <motion.aside
            id="sidebar-drawer-menu"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed top-0 left-0 bottom-0 w-full sm:w-[460px] bg-neutral-950/95 text-neutral-100 border-r border-neutral-800/80 backdrop-blur-xl z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800/80">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold tracking-wide text-neutral-100">Studio Controls</h2>
                  <p className="text-xs text-neutral-400">Pixel Popper 3D Generative Canvas</p>
                </div>
              </div>
              <button
                id="close-sidebar-button"
                onClick={onClose}
                className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Horizontal Tabs Navigation */}
            <div className="flex items-center overflow-x-auto no-scrollbar px-3 py-2 border-b border-neutral-800/80 bg-neutral-900/50 gap-1">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`tab-button-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 text-sm">
              {/* TAB 1: PRESETS */}
              {activeTab === 'presets' && (
                <div className="space-y-5">
                  {/* Save Current State as Preset */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>Save Current State as Preset</span>
                      </h4>
                      {presetSaveSuccess && (
                        <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1 animate-pulse">
                          <Check className="w-3 h-3" /> Saved!
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Save your active voxel settings, motion trails, audio drivers, and backdrop with an attached snapshot preview.
                    </p>
                    <div className="flex gap-2">
                      <input
                        id="custom-preset-name-input"
                        type="text"
                        placeholder="e.g. Cyber Lego Symphony..."
                        value={newPresetName}
                        onChange={(e) => setNewPresetName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveCustomPreset()}
                        className="flex-1 px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        id="save-custom-preset-button"
                        onClick={handleSaveCustomPreset}
                        disabled={!newPresetName.trim() || isSavingPreset}
                        className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isSavingPreset ? 'Saving...' : 'Save'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Saved Custom User Presets */}
                  {customPresets.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold text-neutral-300">
                        Your Saved Presets ({customPresets.length})
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5 max-h-56 overflow-y-auto pr-1">
                        {customPresets.map((cp) => (
                          <div
                            key={cp.id}
                            id={`user-preset-${cp.id}`}
                            onClick={() => onChangeConfig(cp.config)}
                            className="p-2.5 rounded-xl border border-neutral-800 bg-neutral-900/60 hover:border-indigo-500/50 hover:bg-neutral-850/80 transition-all flex items-center gap-3 cursor-pointer group"
                          >
                            {cp.thumbnail ? (
                              <img
                                src={cp.thumbnail}
                                alt={cp.name}
                                className="w-12 h-12 rounded-lg object-cover bg-neutral-950 border border-neutral-800 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-neutral-800 flex items-center justify-center text-neutral-500 shrink-0">
                                <Box className="w-5 h-5" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-neutral-100 truncate group-hover:text-indigo-400 transition-colors">
                                {cp.name}
                              </div>
                              <div className="text-[10px] text-neutral-500 mt-0.5">
                                {new Date(cp.timestamp).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            </div>
                            <button
                              id={`delete-preset-${cp.id}`}
                              onClick={(e) => handleDeleteCustomPreset(cp.id, e)}
                              className="p-1.5 text-neutral-500 hover:text-red-400 rounded-lg hover:bg-neutral-800 transition-colors"
                              title="Delete preset"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Curated Built-in Presets */}
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Curated Creative Presets</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Instant artistic configurations matching lighting, materials, and physics.</p>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {PRESETS.map((p) => (
                      <button
                        key={p.id}
                        id={`preset-card-${p.id}`}
                        onClick={() => onChangeConfig(p.config)}
                        className="p-3.5 rounded-xl border border-neutral-800 bg-neutral-900/60 hover:bg-neutral-850 hover:border-indigo-500/50 transition-all text-left group flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-neutral-100 group-hover:text-indigo-400 transition-colors">
                            {p.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-neutral-800 text-neutral-300 border border-neutral-700">
                            {p.badge}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-400 leading-relaxed">{p.description}</p>
                      </button>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-neutral-800">
                    <button
                      id="reset-defaults-button"
                      onClick={onResetDefaults}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-neutral-700 text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors text-xs font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset to Clean Studio Defaults</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB: INTERACTIVE ELEMENTS (Bomb, Rigidbody Physics & Eraser) */}
              {activeTab === 'interactive' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200 flex items-center gap-2">
                      <Bomb className="w-4 h-4 text-rose-400" />
                      <span>Interactive Elements & Physics</span>
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Interact with 3D pixels in real time: physics bomb detonation with rigidbodies and ground colliders, or click-to-erase voxels.
                    </p>
                  </div>

                  {/* Master Toggle for Interactive Features */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                          <span>Enable Interactive Features</span>
                        </div>
                        <div className="text-[10px] text-neutral-400 mt-0.5">
                          Include physics bomb & voxel eraser in 3D space and viewport UI
                        </div>
                      </div>
                      <input
                        id="interactive-master-toggle"
                        type="checkbox"
                        checked={config.interactiveBombEnabled || config.interactiveEraseEnabled}
                        onChange={(e) => {
                          const en = e.target.checked;
                          onChangeConfig({
                            interactiveBombEnabled: en,
                            interactiveEraseEnabled: en
                          });
                        }}
                        className="w-4 h-4 accent-rose-500 rounded cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* If interactive features are NOT enabled */}
                  {!(config.interactiveBombEnabled || config.interactiveEraseEnabled) && (
                    <div className="p-4 rounded-xl border border-dashed border-neutral-800 bg-neutral-950/40 text-center space-y-2">
                      <p className="text-xs text-neutral-400">
                        Interactive elements are currently disabled. Turn on the toggle above to activate the 3D bomb, rigidbodies with ground collision, and interactive voxel eraser.
                      </p>
                    </div>
                  )}

                  {/* When interactive features are enabled */}
                  {(config.interactiveBombEnabled || config.interactiveEraseEnabled) && (
                    <>
                      {/* SECTION A: BOMB & RIGIDBODY GROUND COLLIDERS */}
                      <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Bomb className="w-4 h-4 text-rose-400" />
                            <div>
                              <div className="text-xs font-semibold text-neutral-200">Rigidbody Bomb Detonator</div>
                              <div className="text-[10px] text-neutral-500">Rigidbodies with ground collision & explosive force</div>
                            </div>
                          </div>
                          <input
                            id="interactive-bomb-toggle"
                            type="checkbox"
                            checked={config.interactiveBombEnabled}
                            onChange={(e) => onChangeConfig({ interactiveBombEnabled: e.target.checked })}
                            className="w-4 h-4 accent-rose-500 rounded cursor-pointer"
                          />
                        </div>

                        {config.interactiveBombEnabled && (
                          <div className="space-y-3.5 pt-2 border-t border-neutral-800">
                            {/* Detonate Bomb Button OR Reset Button */}
                            {!isBombExploded ? (
                              <button
                                id="bomb-detonate-button"
                                onClick={onTriggerBomb}
                                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-semibold text-xs shadow-lg shadow-red-950/50 transition-all border border-red-400/30 active:scale-[0.98]"
                              >
                                <Bomb className="w-4 h-4 animate-bounce" />
                                <span>Detonate Bomb (Blow Up Pixels)</span>
                              </button>
                            ) : (
                              <button
                                id="bomb-reset-button"
                                onClick={onResetBomb}
                                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs shadow-lg shadow-emerald-950/50 transition-all border border-emerald-400/30 active:scale-[0.98]"
                              >
                                <RotateCcw className="w-4 h-4 animate-spin" />
                                <span>Reset Pixels (Return to Normal State)</span>
                              </button>
                            )}

                            <p className="text-[11px] text-neutral-400 leading-relaxed">
                              {!isBombExploded
                                ? 'Clicking the button (or clicking the 3D bomb object in space) transforms all voxels into rigidbodies with colliders and propels them outward with physics force to collide against the ground plane.'
                                : 'All pixels are currently simulated as physical rigidbodies. Click Reset to return all voxels back to normal generative grid alignment.'}
                            </p>

                            {/* Physics Controls */}
                            <div className="space-y-3 pt-2">
                              <div>
                                <div className="flex justify-between text-xs mb-1.5">
                                  <span className="text-neutral-300">Explosive Force</span>
                                  <span className="font-mono text-rose-400">{config.bombForce}</span>
                                </div>
                                <input
                                  id="bomb-force-slider"
                                  type="range"
                                  min={15}
                                  max={100}
                                  step={5}
                                  value={config.bombForce}
                                  onChange={(e) => onChangeConfig({ bombForce: Number(e.target.value) })}
                                  className="w-full accent-rose-500 cursor-pointer"
                                />
                              </div>

                              <div>
                                <div className="flex justify-between text-xs mb-1.5">
                                  <span className="text-neutral-300">Upward Blast Lift</span>
                                  <span className="font-mono text-neutral-400">{config.bombUpwardBias.toFixed(1)}x</span>
                                </div>
                                <input
                                  id="bomb-upward-bias-slider"
                                  type="range"
                                  min={0.4}
                                  max={2.5}
                                  step={0.1}
                                  value={config.bombUpwardBias}
                                  onChange={(e) => onChangeConfig({ bombUpwardBias: Number(e.target.value) })}
                                  className="w-full accent-rose-500 cursor-pointer"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-neutral-400">Ground Bounce</span>
                                    <span className="font-mono text-neutral-400">{Math.round(config.bombBounciness * 100)}%</span>
                                  </div>
                                  <input
                                    id="bomb-bounciness-slider"
                                    type="range"
                                    min={0.1}
                                    max={0.85}
                                    step={0.05}
                                    value={config.bombBounciness}
                                    onChange={(e) => onChangeConfig({ bombBounciness: Number(e.target.value) })}
                                    className="w-full accent-rose-500 cursor-pointer"
                                  />
                                </div>

                                <div>
                                  <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-neutral-400">Friction Drag</span>
                                    <span className="font-mono text-neutral-400">{Math.round(config.bombFriction * 100)}%</span>
                                  </div>
                                  <input
                                    id="bomb-friction-slider"
                                    type="range"
                                    min={0.80}
                                    max={0.98}
                                    step={0.01}
                                    value={config.bombFriction}
                                    onChange={(e) => onChangeConfig({ bombFriction: Number(e.target.value) })}
                                    className="w-full accent-rose-500 cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SECTION B: INTERACTIVE CLICK-TO-ERASE */}
                      <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Eraser className="w-4 h-4 text-amber-400" />
                            <div>
                              <div className="text-xs font-semibold text-neutral-200">Interactive Pixel Eraser</div>
                              <div className="text-[10px] text-neutral-500">Click or drag over pixel objects to erase them</div>
                            </div>
                          </div>
                          <input
                            id="interactive-erase-toggle"
                            type="checkbox"
                            checked={config.interactiveEraseEnabled}
                            onChange={(e) => onChangeConfig({ interactiveEraseEnabled: e.target.checked })}
                            className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                          />
                        </div>

                        {config.interactiveEraseEnabled && (
                          <div className="space-y-3.5 pt-2 border-t border-neutral-800">
                            <div>
                              <div className="flex justify-between text-xs mb-1.5">
                                <span className="text-neutral-300">Eraser Brush Radius</span>
                                <span className="font-mono text-amber-400">{config.eraseRadius} {config.eraseRadius === 1 ? 'Voxel' : 'Voxels'}</span>
                              </div>
                              <input
                                id="erase-radius-slider"
                                type="range"
                                min={1}
                                max={4}
                                step={1}
                                value={config.eraseRadius}
                                onChange={(e) => onChangeConfig({ eraseRadius: Number(e.target.value) })}
                                className="w-full accent-amber-500 cursor-pointer"
                              />
                            </div>

                            <div className="flex items-center justify-between p-3 rounded-xl border border-neutral-800 bg-neutral-950/60">
                              <div>
                                <span className="text-xs text-neutral-300">Erased Voxels</span>
                                <div className="text-xs font-mono text-amber-400 font-semibold">{erasedCount} Deleted</div>
                              </div>
                              {erasedCount > 0 && (
                                <button
                                  id="restore-erased-button"
                                  onClick={onRestoreErased}
                                  className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs text-white transition-colors border border-neutral-700"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore Erased</span>
                                </button>
                              )}
                            </div>

                            <p className="text-[11px] text-neutral-500">
                              Cursor changes to crosshair in the 3D space when eraser is active. Click or swipe across pixels to selectively carve into the 3D volume.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 2: INPUT FEED */}
              {activeTab === 'input' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Pixel Source Feed</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Translate live cameras, videos, pictures, or procedural waves into voxels.</p>
                  </div>

                  {/* Live Camera Box */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Camera className="w-4 h-4 text-indigo-400" />
                        <span className="font-medium text-xs text-neutral-200">Live Device Camera</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        cameraActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-neutral-800 text-neutral-400'
                      }`}>
                        {cameraActive ? 'Live Streaming' : 'Inactive'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        id="toggle-camera-button"
                        onClick={handleToggleCamera}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                          cameraActive
                            ? 'bg-red-600/80 hover:bg-red-600 text-white'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{cameraActive ? 'Stop Camera' : 'Start Camera'}</span>
                      </button>
                      {cameraActive && (
                        <button
                          id="flip-camera-button"
                          onClick={handleFlipCamera}
                          className="py-2 px-3 rounded-lg border border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium flex items-center gap-1.5"
                          title="Switch Front/Back Camera"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Flip</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Procedural Visual Generators */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-medium text-neutral-300">Procedural Synthetic Feeds</label>
                    <div className="grid grid-cols-2 gap-2">
                      {PROCEDURAL_MODES.map((proc) => {
                        const isSelected = config.inputSource === 'procedural' && config.selectedSample === proc.id;
                        return (
                          <button
                            key={proc.id}
                            id={`proc-feed-${proc.id}`}
                            onClick={() => handleSelectProcedural(proc.id)}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-950/40 text-white'
                                : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-neutral-700'
                            }`}
                          >
                            <div className="font-semibold text-xs text-neutral-200">{proc.name}</div>
                            <div className="text-[10px] text-neutral-500 mt-1 line-clamp-1">{proc.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sample Gallery Images */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-medium text-neutral-300">Sample Visuals</label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {SAMPLE_IMAGES.map((img) => (
                        <button
                          key={img.id}
                          id={`sample-image-${img.id}`}
                          onClick={() => handleSelectSampleImage(img.url, img.id)}
                          className={`group relative rounded-xl overflow-hidden border transition-all text-left ${
                            config.selectedSample === img.id
                              ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                              : 'border-neutral-800 hover:border-neutral-600'
                          }`}
                        >
                          <img
                            src={img.thumb}
                            alt={img.name}
                            className="w-full h-20 object-cover group-hover:scale-105 transition-transform duration-300"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-2">
                            <span className="text-[11px] font-medium text-neutral-200 leading-tight">
                              {img.name}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Upload Buttons */}
                  <div className="pt-2 border-t border-neutral-800 space-y-2">
                    <label className="text-xs font-medium text-neutral-300">Custom Media Upload</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      <button
                        id="upload-image-button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-neutral-700 hover:border-indigo-500 bg-neutral-900/60 hover:bg-neutral-800/80 text-xs font-medium text-neutral-300 transition-colors"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Upload Photo</span>
                      </button>

                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/*"
                        onChange={handleVideoUpload}
                        className="hidden"
                      />
                      <button
                        id="upload-video-button"
                        onClick={() => videoInputRef.current?.click()}
                        className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-neutral-700 hover:border-indigo-500 bg-neutral-900/60 hover:bg-neutral-800/80 text-xs font-medium text-neutral-300 transition-colors"
                      >
                        <Video className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Upload Video</span>
                      </button>
                    </div>

                    {(config.inputSource === 'video') && (
                      <button
                        id="toggle-play-pause-button"
                        onClick={handleTogglePlayPause}
                        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs text-neutral-200 mt-2"
                      >
                        {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{videoPlaying ? 'Pause Video Playback' : 'Resume Video Playback'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: GRID & MODELS */}
              {activeTab === 'grid' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Grid Density & 3D Geometry</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Resize pixel resolution on the fly and choose voxel primitive models.</p>
                  </div>

                  {/* Density Slider */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-neutral-200">Grid Density (Resolution)</label>
                      <span className="text-xs font-mono font-medium text-indigo-400">
                        {config.density} × {config.density} = {(config.density * config.density).toLocaleString()} Voxels
                      </span>
                    </div>
                    <input
                      id="grid-density-slider"
                      type="range"
                      min={16}
                      max={72}
                      step={4}
                      value={config.density}
                      onChange={(e) => onChangeConfig({ density: Number(e.target.value) })}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-neutral-500">
                      <span>16 (Fast)</span>
                      <span>36 (Balanced)</span>
                      <span>52 (High Res)</span>
                      <span>72 (Ultra Detail)</span>
                    </div>
                  </div>

                  {/* Match Input Aspect Ratio Toggle */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-neutral-800 bg-neutral-900/60">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200">Match Input Aspect Ratio</div>
                      <div className="text-[10px] text-neutral-500">Auto-shapes voxel grid to media aspect ratio without cropping</div>
                    </div>
                    <input
                      id="match-input-aspect-toggle"
                      type="checkbox"
                      checked={config.matchInputAspect !== false}
                      onChange={(e) => onChangeConfig({ matchInputAspect: e.target.checked })}
                      className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                    />
                  </div>

                  {/* Voxel Models Selector */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-semibold text-neutral-200">Voxel 3D Model Primitive</label>
                    <div className="grid grid-cols-2 gap-2">
                      {shapes.map((s) => {
                        const isSelected = config.shape === s.id;
                        return (
                          <button
                            key={s.id}
                            id={`shape-button-${s.id}`}
                            onClick={() => onChangeConfig({ shape: s.id })}
                            className={`flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-950/40 text-white font-medium'
                                : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-neutral-700'
                            }`}
                          >
                            <span className={isSelected ? 'text-indigo-400' : 'text-neutral-500'}>{s.icon}</span>
                            <span className="text-xs">{s.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Imported 3D Models (.OBJ / .FBX) */}
                    <div className="p-3.5 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3 mt-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Box className="w-4 h-4 text-cyan-400" />
                          <div>
                            <div className="text-xs font-semibold text-neutral-200">Import Custom 3D Model</div>
                            <div className="text-[10px] text-neutral-400">Use any .OBJ or .FBX file as the 3D voxel primitive</div>
                          </div>
                        </div>
                      </div>

                      <input
                        ref={modelFileInputRef}
                        type="file"
                        accept=".obj,.fbx"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file && onImportCustomModel) {
                            setIsImportingModel(true);
                            try {
                              await onImportCustomModel(file);
                            } finally {
                              setIsImportingModel(false);
                              if (modelFileInputRef.current) modelFileInputRef.current.value = '';
                            }
                          }
                        }}
                      />

                      <button
                        id="import-3d-model-button"
                        type="button"
                        disabled={isImportingModel}
                        onClick={() => modelFileInputRef.current?.click()}
                        className="w-full py-2.5 px-3 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-950/20 hover:bg-cyan-950/40 text-cyan-300 text-xs font-medium flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isImportingModel ? 'Parsing & Conforming Geometry...' : 'Upload .OBJ or .FBX Model'}</span>
                      </button>

                      <div className="text-[10px] text-neutral-400 bg-neutral-950/40 p-2 rounded-lg border border-neutral-800/60 leading-relaxed">
                        ✨ <span className="text-cyan-300 font-medium">Automatic Size Conformation:</span> Imported models are automatically normalized, centered, and scaled to fit inside a 0.9 unit square primitive so all voxels remain conformed in size. Cached locally in browser database.
                      </div>

                      {/* Cached Custom Models List */}
                      {cachedCustomModels.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                            Cached Custom Models ({cachedCustomModels.length})
                          </div>
                          <div className="space-y-1.5">
                            {cachedCustomModels.map((model) => {
                              const isCurrent = config.shape === 'imported_custom' && config.customModelId === model.id;
                              return (
                                <div
                                  key={model.id}
                                  className={`p-2 rounded-lg border text-xs flex items-center justify-between transition-all ${
                                    isCurrent
                                      ? 'border-cyan-500 bg-cyan-950/40 text-white'
                                      : 'border-neutral-800 bg-neutral-900/40 text-neutral-300 hover:border-neutral-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                    <div className="truncate">
                                      <div className="font-medium truncate text-xs">{model.name}</div>
                                      <div className="text-[10px] text-neutral-500 flex gap-2">
                                        <span className="uppercase text-cyan-400 font-semibold">{model.format}</span>
                                        <span>•</span>
                                        <span>{(model.vertexCount || 0).toLocaleString()} verts</span>
                                        <span>•</span>
                                        <span>{(((model.fileSize ?? model.sizeBytes) || 0) / 1024).toFixed(1)} KB</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0 ml-2">
                                    <button
                                      id={`select-custom-model-${model.id}`}
                                      type="button"
                                      onClick={() => {
                                        onSelectCustomModel?.(model.id);
                                        onChangeConfig({ shape: 'imported_custom', customModelId: model.id });
                                      }}
                                      className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                                        isCurrent
                                          ? 'bg-cyan-500 text-black font-semibold'
                                          : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                                      }`}
                                    >
                                      {isCurrent ? 'Active' : 'Use'}
                                    </button>
                                    <button
                                      id={`delete-custom-model-${model.id}`}
                                      type="button"
                                      onClick={() => onDeleteCustomModel?.(model.id)}
                                      title="Delete model from cache"
                                      className="p-1 rounded text-neutral-500 hover:text-red-400 hover:bg-neutral-800 transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Spacing & Layout controls */}
                  <div className="space-y-3.5 pt-2">
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Voxel Spacing Gap</span>
                        <span className="font-mono text-neutral-400">{config.spacing.toFixed(2)}</span>
                      </div>
                      <input
                        id="spacing-slider"
                        type="range"
                        min={0.15}
                        max={0.7}
                        step={0.01}
                        value={config.spacing}
                        onChange={(e) => onChangeConfig({ spacing: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-neutral-800 bg-neutral-900/40">
                      <div>
                        <div className="text-xs font-medium text-neutral-200">Stagger Rows</div>
                        <div className="text-[10px] text-neutral-500">Hexagonal offset on alternate voxel rows</div>
                      </div>
                      <input
                        id="stagger-toggle"
                        type="checkbox"
                        checked={config.stagger}
                        onChange={(e) => onChangeConfig({ stagger: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-neutral-800 bg-neutral-900/40">
                      <div>
                        <div className="text-xs font-medium text-neutral-200">Centered Motion</div>
                        <div className="text-[10px] text-neutral-500">Expand up & down symmetrically from ground</div>
                      </div>
                      <input
                        id="centered-motion-toggle"
                        type="checkbox"
                        checked={config.centeredMotion}
                        onChange={(e) => onChangeConfig({ centeredMotion: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Stacking Pixels (e.g. Lego bricks towers) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Stack Pixels by Height (Lego Bricks)</span>
                        </div>
                        <div className="text-[10px] text-neutral-500">Stack lego bricks or cubes vertically according to pixel luminance</div>
                      </div>
                      <input
                        id="stack-up-toggle"
                        type="checkbox"
                        checked={config.stackUp}
                        onChange={(e) => onChangeConfig({ stackUp: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    {config.stackUp && (
                      <div className="space-y-3 pt-2 border-t border-neutral-800">
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Max Stack Height</span>
                            <span className="font-mono text-indigo-400">{config.maxStackLayers} Bricks High</span>
                          </div>
                          <input
                            id="max-stack-layers-slider"
                            type="range"
                            min={1}
                            max={8}
                            step={1}
                            value={config.maxStackLayers}
                            onChange={(e) => onChangeConfig({ maxStackLayers: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Stack Height Multiplier</span>
                            <span className="font-mono text-neutral-400">{config.stackFactor.toFixed(1)}x</span>
                          </div>
                          <input
                            id="stack-factor-slider"
                            type="range"
                            min={0.2}
                            max={2.0}
                            step={0.1}
                            value={config.stackFactor}
                            onChange={(e) => onChangeConfig({ stackFactor: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div>
                            <div className="text-xs text-neutral-300">Weathered Missing Bricks</div>
                            <div className="text-[10px] text-neutral-500">Creates organic broken architecture ruins</div>
                          </div>
                          <input
                            id="random-stack-removal-toggle"
                            type="checkbox"
                            checked={config.randomStackRemoval}
                            onChange={(e) => onChangeConfig({ randomStackRemoval: e.target.checked })}
                            className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                          />
                        </div>

                        {config.randomStackRemoval && (
                          <div>
                            <div className="flex justify-between text-xs mb-1.5">
                              <span className="text-neutral-300">Missing Brick Probability</span>
                              <span className="font-mono text-neutral-400">{Math.round(config.stackRemovalChance * 100)}%</span>
                            </div>
                            <input
                              id="stack-removal-chance-slider"
                              type="range"
                              min={0.05}
                              max={0.5}
                              step={0.05}
                              value={config.stackRemovalChance}
                              onChange={(e) => onChangeConfig({ stackRemovalChance: Number(e.target.value) })}
                              className="w-full accent-indigo-500 cursor-pointer"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB: AUDIO REACTIVITY */}
              {activeTab === 'audio' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Audio Reactivity</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Drive voxel motion, height displacement, scale size, and colors dynamically with live audio frequencies.
                    </p>
                  </div>

                  {/* Main Master Toggle */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200">Enable Audio Reactivity</div>
                      <div className="text-[10px] text-neutral-500">Modulate 3D voxels with microphone or audio synthesis</div>
                    </div>
                    <input
                      id="audio-enabled-toggle"
                      type="checkbox"
                      checked={config.audioEnabled}
                      onChange={async (e) => {
                        const enabled = e.target.checked;
                        onChangeConfig({ audioEnabled: enabled });
                        if (enabled && audioManager) {
                          if (config.audioSource === 'microphone') {
                            await audioManager.startMicrophone();
                          } else if (config.audioSource === 'procedural_beat') {
                            audioManager.startProceduralBeat();
                          }
                        } else if (!enabled && audioManager) {
                          audioManager.stopMicrophone();
                          audioManager.stopProceduralBeat();
                        }
                      }}
                      className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                    />
                  </div>

                  {/* Audio Source selection */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-semibold text-neutral-200">Audio Input Source</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'microphone', label: 'Microphone', icon: <Mic className="w-3.5 h-3.5" /> },
                        { id: 'procedural_beat', label: 'Procedural Beat', icon: <Music className="w-3.5 h-3.5" /> },
                        { id: 'audio_file', label: 'Audio File', icon: <Upload className="w-3.5 h-3.5" /> }
                      ].map((src) => {
                        const isSel = config.audioSource === src.id;
                        return (
                          <button
                            key={src.id}
                            id={`audio-src-${src.id}`}
                            onClick={async () => {
                              onChangeConfig({ audioSource: src.id as any, audioEnabled: true });
                              if (audioManager) {
                                if (src.id === 'microphone') {
                                  audioManager.stopProceduralBeat();
                                  await audioManager.startMicrophone();
                                } else if (src.id === 'procedural_beat') {
                                  audioManager.stopMicrophone();
                                  audioManager.startProceduralBeat();
                                }
                              }
                            }}
                            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
                              isSel
                                ? 'border-indigo-500 bg-indigo-950/40 text-white font-medium'
                                : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            <span className={isSel ? 'text-indigo-400' : 'text-neutral-500'}>{src.icon}</span>
                            <span className="text-[11px] text-center">{src.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Audio File Upload when selected */}
                  {config.audioSource === 'audio_file' && (
                    <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-2">
                      <input
                        ref={audioFileInputRef}
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file && audioManager) {
                            await audioManager.loadAudioFile(file);
                            onChangeConfig({ audioEnabled: true });
                          }
                        }}
                      />
                      <button
                        onClick={() => audioFileInputRef.current?.click()}
                        className="w-full py-2.5 px-3 rounded-lg border border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium flex items-center justify-center gap-2"
                      >
                        <Upload className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Upload MP3 / WAV Audio Track</span>
                      </button>
                    </div>
                  )}

                  {/* Live Frequency Meter */}
                  {config.audioEnabled && (
                    <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-neutral-200">Live Frequency Levels</span>
                        {audioMeter.peak && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse">
                            BEAT PEAK
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="w-12 text-neutral-400">Bass</span>
                          <div className="flex-1 h-2 bg-neutral-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-75"
                              style={{ width: `${Math.min(100, audioMeter.bass * 100)}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="w-12 text-neutral-400">Mids</span>
                          <div className="flex-1 h-2 bg-neutral-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-75"
                              style={{ width: `${Math.min(100, audioMeter.mids * 100)}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="w-12 text-neutral-400">Treble</span>
                          <div className="flex-1 h-2 bg-neutral-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full transition-all duration-75"
                              style={{ width: `${Math.min(100, audioMeter.treble * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Parameter Drivers */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <h4 className="text-xs font-semibold text-neutral-300">Modulation Parameters</h4>

                    {/* Sensitivity */}
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Audio Gain / Sensitivity</span>
                        <span className="font-mono text-indigo-400">{config.audioSensitivity.toFixed(1)}x</span>
                      </div>
                      <input
                        id="audio-sensitivity-slider"
                        type="range"
                        min={0.5}
                        max={3.0}
                        step={0.1}
                        value={config.audioSensitivity}
                        onChange={(e) => onChangeConfig({ audioSensitivity: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    {/* Frequency Band Selector */}
                    <div>
                      <label className="text-xs text-neutral-300 block mb-1.5">Displacement Frequency Band</label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['bass', 'mids', 'treble', 'all'] as const).map((band) => (
                          <button
                            key={band}
                            onClick={() => onChangeConfig({ audioFrequencyBand: band })}
                            className={`py-1 px-2 rounded-lg text-xs capitalize ${
                              config.audioFrequencyBand === band
                                ? 'bg-indigo-600 text-white font-medium'
                                : 'bg-neutral-800 text-neutral-400 hover:text-white'
                            }`}
                          >
                            {band}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Drive Height */}
                    <div className="pt-2 border-t border-neutral-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-300">Drive Voxel Height</span>
                        <input
                          id="audio-drive-height-toggle"
                          type="checkbox"
                          checked={config.audioDriveHeight}
                          onChange={(e) => onChangeConfig({ audioDriveHeight: e.target.checked })}
                          className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                        />
                      </div>
                      {config.audioDriveHeight && (
                        <div>
                          <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                            <span>Height Modulation Multiplier</span>
                            <span>{config.audioHeightFactor.toFixed(1)}x</span>
                          </div>
                          <input
                            id="audio-height-factor-slider"
                            type="range"
                            min={0.2}
                            max={3.0}
                            step={0.1}
                            value={config.audioHeightFactor}
                            onChange={(e) => onChangeConfig({ audioHeightFactor: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>

                    {/* Drive Scale / Size */}
                    <div className="pt-2 border-t border-neutral-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-300">Drive Pixel Size (Scale) Over Time</span>
                        <input
                          id="audio-drive-scale-toggle"
                          type="checkbox"
                          checked={config.audioDriveScale}
                          onChange={(e) => onChangeConfig({ audioDriveScale: e.target.checked })}
                          className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                        />
                      </div>
                      {config.audioDriveScale && (
                        <div>
                          <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                            <span>Size Scale Multiplier</span>
                            <span>{config.audioScaleFactor.toFixed(1)}x</span>
                          </div>
                          <input
                            id="audio-scale-factor-slider"
                            type="range"
                            min={0.2}
                            max={2.5}
                            step={0.1}
                            value={config.audioScaleFactor}
                            onChange={(e) => onChangeConfig({ audioScaleFactor: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>

                    {/* Drive Color */}
                    <div className="pt-2 border-t border-neutral-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-300">Drive Color Shifts Over Time</span>
                        <input
                          id="audio-drive-color-toggle"
                          type="checkbox"
                          checked={config.audioDriveColor}
                          onChange={(e) => onChangeConfig({ audioDriveColor: e.target.checked })}
                          className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                        />
                      </div>
                      {config.audioDriveColor && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-3 gap-1">
                            {[
                              { id: 'hue_cycle', label: 'Hue Cycle' },
                              { id: 'brightness_pulse', label: 'Pulse Flash' },
                              { id: 'saturation_boost', label: 'Vivid Sat' }
                            ].map((mode) => (
                              <button
                                key={mode.id}
                                onClick={() => onChangeConfig({ audioColorMode: mode.id as any })}
                                className={`py-1 px-1.5 rounded text-[10px] ${
                                  config.audioColorMode === mode.id
                                    ? 'bg-indigo-600 text-white font-medium'
                                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                                }`}
                              >
                                {mode.label}
                              </button>
                            ))}
                          </div>
                          <input
                            id="audio-color-factor-slider"
                            type="range"
                            min={0.2}
                            max={2.5}
                            step={0.1}
                            value={config.audioColorFactor}
                            onChange={(e) => onChangeConfig({ audioColorFactor: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>

                    {/* Drive Turbulence */}
                    <div className="pt-2 border-t border-neutral-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-300">Drive Wave Turbulence</span>
                        <input
                          id="audio-drive-turbulence-toggle"
                          type="checkbox"
                          checked={config.audioDriveTurbulence}
                          onChange={(e) => onChangeConfig({ audioDriveTurbulence: e.target.checked })}
                          className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                        />
                      </div>
                      {config.audioDriveTurbulence && (
                        <div>
                          <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                            <span>Turbulence Multiplier</span>
                            <span>{config.audioTurbulenceFactor.toFixed(1)}x</span>
                          </div>
                          <input
                            id="audio-turbulence-factor-slider"
                            type="range"
                            min={0.2}
                            max={3.0}
                            step={0.1}
                            value={config.audioTurbulenceFactor}
                            onChange={(e) => onChangeConfig({ audioTurbulenceFactor: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: MATERIALS */}
              {activeTab === 'materials' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">High-Fidelity Shaders & Finishes</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Physical optical glass refractions, reflective metals, plastics, and matte finishes.</p>
                  </div>

                  {/* Material Selector */}
                  <div className="grid grid-cols-1 gap-2">
                    {materials.map((m) => {
                      const isSelected = config.materialType === m.id;
                      return (
                        <button
                          key={m.id}
                          id={`material-card-${m.id}`}
                          onClick={() => onChangeConfig({ materialType: m.id })}
                          className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-950/40 text-white'
                              : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-neutral-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold text-neutral-200">{m.label}</div>
                            <div className="text-[11px] text-neutral-400 mt-0.5">{m.desc}</div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-indigo-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Physical Properties Controls */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <h4 className="text-xs font-semibold text-neutral-300">Surface Parameters</h4>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Roughness (Micro-facet Blur)</span>
                        <span className="font-mono text-neutral-400">{config.roughness.toFixed(2)}</span>
                      </div>
                      <input
                        id="roughness-slider"
                        type="range"
                        min={0.0}
                        max={1.0}
                        step={0.02}
                        value={config.roughness}
                        onChange={(e) => onChangeConfig({ roughness: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Metalness (Conductivity)</span>
                        <span className="font-mono text-neutral-400">{config.metalness.toFixed(2)}</span>
                      </div>
                      <input
                        id="metalness-slider"
                        type="range"
                        min={0.0}
                        max={1.0}
                        step={0.02}
                        value={config.metalness}
                        onChange={(e) => onChangeConfig({ metalness: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    {config.materialType === 'glass' && (
                      <>
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Glass Transmission (Transparency)</span>
                            <span className="font-mono text-neutral-400">{config.transmission.toFixed(2)}</span>
                          </div>
                          <input
                            id="transmission-slider"
                            type="range"
                            min={0.2}
                            max={1.0}
                            step={0.02}
                            value={config.transmission}
                            onChange={(e) => onChangeConfig({ transmission: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Index of Refraction (IOR)</span>
                            <span className="font-mono text-neutral-400">{config.ior.toFixed(2)}</span>
                          </div>
                          <input
                            id="ior-slider"
                            type="range"
                            min={1.1}
                            max={2.4}
                            step={0.02}
                            value={config.ior}
                            onChange={(e) => onChangeConfig({ ior: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
                            <span>1.33 (Water)</span>
                            <span>1.52 (Crown Glass)</span>
                            <span>2.42 (Diamond)</span>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-800">
                      <div>
                        <div className="text-xs font-medium text-neutral-200">Wireframe Mesh</div>
                        <div className="text-[10px] text-neutral-500">Render geometric outlines</div>
                      </div>
                      <input
                        id="wireframe-toggle"
                        type="checkbox"
                        checked={config.wireframe}
                        onChange={(e) => onChangeConfig({ wireframe: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: MOTION, SPEED & DRIFT */}
              {activeTab === 'motion' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Motion, Speed & 3D Drift</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Fine-tune vertical displacement, turbulence waves, 3D drift, and rotational kinetics.</p>
                  </div>

                  {/* Height Displacement */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <h4 className="text-xs font-semibold text-neutral-300">Height / Elevation Dynamics</h4>
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Vertical Displacement (Height)</span>
                        <span className="font-mono text-neutral-400">{config.posStrengthY.toFixed(1)}</span>
                      </div>
                      <input
                        id="height-displacement-slider"
                        type="range"
                        min={0.0}
                        max={10.0}
                        step={0.2}
                        value={config.posStrengthY}
                        onChange={(e) => onChangeConfig({ posStrengthY: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-neutral-300">Displacement Interpolation</span>
                      <div className="flex gap-1">
                        {(['linear', 'stepped', 'exponential'] as const).map((mode) => (
                          <button
                            key={mode}
                            id={`disp-mode-${mode}`}
                            onClick={() => onChangeConfig({ posDeltaType: mode })}
                            className={`px-2.5 py-1 rounded text-xs capitalize ${
                              config.posDeltaType === mode
                                ? 'bg-indigo-600 text-white'
                                : 'bg-neutral-800 text-neutral-400 hover:text-white'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    {config.posDeltaType === 'stepped' && (
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-neutral-300">Step Snap Interval</span>
                          <span className="font-mono text-neutral-400">{config.posStep.toFixed(2)}</span>
                        </div>
                        <input
                          id="pos-step-slider"
                          type="range"
                          min={0.1}
                          max={1.5}
                          step={0.05}
                          value={config.posStep}
                          onChange={(e) => onChangeConfig({ posStep: Number(e.target.value) })}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-medium text-neutral-200">Invert Height</div>
                        <div className="text-[10px] text-neutral-500">Dark pixels rise, bright pixels sink</div>
                      </div>
                      <input
                        id="invert-pos-toggle"
                        type="checkbox"
                        checked={config.invertPos}
                        onChange={(e) => onChangeConfig({ invertPos: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Speed & 3D Drift */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <h4 className="text-xs font-semibold text-neutral-300">Kinetic Speed & 3D Drift</h4>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Simulation Speed</span>
                        <span className="font-mono text-neutral-400">{config.speed.toFixed(1)}x</span>
                      </div>
                      <input
                        id="speed-slider"
                        type="range"
                        min={0.0}
                        max={4.0}
                        step={0.1}
                        value={config.speed}
                        onChange={(e) => onChangeConfig({ speed: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Turbulence Waves</span>
                        <span className="font-mono text-neutral-400">{config.turbulence.toFixed(2)}</span>
                      </div>
                      <input
                        id="turbulence-slider"
                        type="range"
                        min={0.0}
                        max={1.5}
                        step={0.05}
                        value={config.turbulence}
                        onChange={(e) => onChangeConfig({ turbulence: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <span className="text-[11px] text-neutral-400 block mb-1">Drift X</span>
                        <input
                          id="drift-x-slider"
                          type="range"
                          min={0.0}
                          max={1.5}
                          step={0.05}
                          value={config.driftX}
                          onChange={(e) => onChangeConfig({ driftX: Number(e.target.value) })}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-[11px] text-neutral-400 block mb-1">Drift Y</span>
                        <input
                          id="drift-y-slider"
                          type="range"
                          min={0.0}
                          max={2.0}
                          step={0.05}
                          value={config.driftY}
                          onChange={(e) => onChangeConfig({ driftY: Number(e.target.value) })}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-[11px] text-neutral-400 block mb-1">Drift Z</span>
                        <input
                          id="drift-z-slider"
                          type="range"
                          min={0.0}
                          max={1.5}
                          step={0.05}
                          value={config.driftZ}
                          onChange={(e) => onChangeConfig({ driftZ: Number(e.target.value) })}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Scale & Rotation */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <h4 className="text-xs font-semibold text-neutral-300">Scale & Rotation Dynamics</h4>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Voxel Scale Intensity</span>
                        <span className="font-mono text-neutral-400">{config.scaleStrength.toFixed(2)}</span>
                      </div>
                      <input
                        id="scale-strength-slider"
                        type="range"
                        min={0.1}
                        max={2.0}
                        step={0.05}
                        value={config.scaleStrength}
                        onChange={(e) => onChangeConfig({ scaleStrength: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-xs text-neutral-300">Scale Y Only (Columns)</div>
                      <input
                        id="scale-y-only-toggle"
                        type="checkbox"
                        checked={config.scaleYOnly}
                        onChange={(e) => onChangeConfig({ scaleYOnly: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-xs text-neutral-300">Continuous Auto-Spin</div>
                      <input
                        id="auto-spin-toggle"
                        type="checkbox"
                        checked={config.autoSpin}
                        onChange={(e) => onChangeConfig({ autoSpin: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    {/* Voxel Rotation Intensity */}
                    <div className="pt-2 border-t border-neutral-800 space-y-3">
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-neutral-300">Voxel Rotation Intensity</span>
                          <span className="font-mono text-indigo-400">
                            {(config.voxelRotationIntensity !== undefined ? config.voxelRotationIntensity : 1.0).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          id="voxel-rotation-intensity-slider"
                          type="range"
                          min={0.0}
                          max={3.0}
                          step={0.05}
                          value={config.voxelRotationIntensity !== undefined ? config.voxelRotationIntensity : 1.0}
                          onChange={(e) => onChangeConfig({ voxelRotationIntensity: Number(e.target.value) })}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px] text-neutral-400 mb-1">
                            <span>Rot X</span>
                            <span>{config.rotStrengthX.toFixed(1)}</span>
                          </div>
                          <input
                            id="rot-x-slider"
                            type="range"
                            min={0.0}
                            max={2.0}
                            step={0.1}
                            value={config.rotStrengthX}
                            onChange={(e) => onChangeConfig({ rotStrengthX: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-neutral-400 mb-1">
                            <span>Rot Y</span>
                            <span>{config.rotStrengthY.toFixed(1)}</span>
                          </div>
                          <input
                            id="rot-y-slider"
                            type="range"
                            min={0.0}
                            max={2.0}
                            step={0.1}
                            value={config.rotStrengthY}
                            onChange={(e) => onChangeConfig({ rotStrengthY: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-neutral-400 mb-1">
                            <span>Rot Z</span>
                            <span>{config.rotStrengthZ.toFixed(1)}</span>
                          </div>
                          <input
                            id="rot-z-slider"
                            type="range"
                            min={0.0}
                            max={2.0}
                            step={0.1}
                            value={config.rotStrengthZ}
                            onChange={(e) => onChangeConfig({ rotStrengthZ: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Motion Trails Effect */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Motion Trails (Light-Painting)</span>
                        </div>
                        <div className="text-[10px] text-neutral-500">Leaves a fading path behind moving voxels to emphasize trajectory</div>
                      </div>
                      <input
                        id="motion-trails-toggle"
                        type="checkbox"
                        checked={config.motionTrails}
                        onChange={(e) => onChangeConfig({ motionTrails: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    {config.motionTrails && (
                      <div className="space-y-3 pt-2 border-t border-neutral-800">
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Trail History Length</span>
                            <span className="font-mono text-cyan-400">{config.trailLength} Steps</span>
                          </div>
                          <input
                            id="trail-length-slider"
                            type="range"
                            min={1}
                            max={6}
                            step={1}
                            value={config.trailLength}
                            onChange={(e) => onChangeConfig({ trailLength: Number(e.target.value) })}
                            className="w-full accent-cyan-500 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Trail Fade Decay Rate</span>
                            <span className="font-mono text-cyan-400">{Math.round(config.trailDecay * 100)}%</span>
                          </div>
                          <input
                            id="trail-decay-slider"
                            type="range"
                            min={0.4}
                            max={0.95}
                            step={0.05}
                            value={config.trailDecay}
                            onChange={(e) => onChangeConfig({ trailDecay: Number(e.target.value) })}
                            className="w-full accent-cyan-500 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div>
                            <div className="text-xs text-neutral-300">Luminous Glow (Additive)</div>
                            <div className="text-[10px] text-neutral-500">Additive phosphor blending for vivid neon light-painting</div>
                          </div>
                          <input
                            id="trail-glow-toggle"
                            type="checkbox"
                            checked={config.trailGlow}
                            onChange={(e) => onChangeConfig({ trailGlow: e.target.checked })}
                            className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 6: COLORS & DECAY */}
              {activeTab === 'colors' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Color Themes & Decay Trails</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Manage color persistence trails over time, palettes, and HSV transformations.</p>
                  </div>

                  {/* Color Decay (Trails) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-xs font-semibold text-neutral-200">Color Decay Over Time</div>
                        <div className="text-[10px] text-neutral-400">Phosphor persistence & ghosting trails</div>
                      </div>
                      <span className="font-mono text-xs text-indigo-400">{(config.colorDecay * 100).toFixed(0)}%</span>
                    </div>
                    <input
                      id="color-decay-slider"
                      type="range"
                      min={0.0}
                      max={0.92}
                      step={0.02}
                      value={config.colorDecay}
                      onChange={(e) => onChangeConfig({ colorDecay: Number(e.target.value) })}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-neutral-500">
                      <span>0% (Instant)</span>
                      <span>50% (Fluid Trails)</span>
                      <span>90% (Long Persistence)</span>
                    </div>
                  </div>

                  {/* Depth-as-Color Gradient Map (Topographic / Elevation Coloring) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                          <Layers className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-neutral-200">Visualize Depth as Color Gradient</div>
                          <div className="text-[10px] text-neutral-400">Color voxels by height/depth displacement instead of source image colors</div>
                        </div>
                      </div>
                      <input
                        id="depth-color-mode-toggle"
                        type="checkbox"
                        checked={config.depthColorMode}
                        onChange={(e) => onChangeConfig({ depthColorMode: e.target.checked })}
                        className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                      />
                    </div>

                    {config.depthColorMode && (
                      <div className="space-y-3.5 pt-2 border-t border-neutral-800">
                        {/* Gradient Palettes Selection */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold text-neutral-300 block">Depth Gradient Palette</label>
                          <div className="grid grid-cols-1 gap-1.5">
                            {DEPTH_GRADIENT_PALETTES.map((palette) => {
                              const isSelected = (config.depthGradientPalette || 'turbo') === palette.id;
                              return (
                                <button
                                  key={palette.id}
                                  id={`depth-gradient-${palette.id}`}
                                  type="button"
                                  onClick={() => onChangeConfig({ depthGradientPalette: palette.id })}
                                  className={`p-2 rounded-lg border transition-all flex items-center justify-between text-left ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-950/40 text-white'
                                      : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-neutral-700'
                                  }`}
                                >
                                  <div className="space-y-1 flex-1 mr-2">
                                    <span className="text-xs font-medium text-neutral-200 block">{palette.name}</span>
                                    <div
                                      className="w-full h-3 rounded-full border border-white/10 shadow-inner"
                                      style={{ background: palette.previewCss }}
                                    />
                                  </div>
                                  {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Invert Gradient and Frequency Controls */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-neutral-300">Invert Depth Direction</span>
                          <input
                            id="depth-gradient-invert-toggle"
                            type="checkbox"
                            checked={config.depthGradientInvert || false}
                            onChange={(e) => onChangeConfig({ depthGradientInvert: e.target.checked })}
                            className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Gradient Cycle Frequency</span>
                            <span className="font-mono text-emerald-400">{(config.depthGradientCycle || 1.0).toFixed(1)}x</span>
                          </div>
                          <input
                            id="depth-gradient-cycle-slider"
                            type="range"
                            min={0.5}
                            max={3.0}
                            step={0.1}
                            value={config.depthGradientCycle || 1.0}
                            onChange={(e) => onChangeConfig({ depthGradientCycle: Number(e.target.value) })}
                            className="w-full accent-emerald-500 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
                            <span>0.5x (Smooth Ramp)</span>
                            <span>1.0x (Standard)</span>
                            <span>3.0x (Contour Bands)</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Color Palettes */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-semibold text-neutral-200">Color Palette</label>
                    <div className="grid grid-cols-1 gap-2">
                      {palettes.map((pal) => {
                        const isSelected = config.palette === pal.id;
                        return (
                          <button
                            key={pal.id}
                            id={`palette-button-${pal.id}`}
                            onClick={() => onChangeConfig({ palette: pal.id, useColors: true })}
                            className={`p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-950/40 text-white'
                                : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-neutral-700'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-4 rounded-full ${pal.colorPreview} border border-white/20`} />
                              <span className="text-xs font-medium text-neutral-200">{pal.label}</span>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* HSV & Clipping */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <h4 className="text-xs font-semibold text-neutral-300">HSV & Lighting Adjustments</h4>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Hue Rotation Shift</span>
                        <span className="font-mono text-neutral-400">{(config.hueShift * 360).toFixed(0)}°</span>
                      </div>
                      <input
                        id="hue-shift-slider"
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.02}
                        value={config.hueShift}
                        onChange={(e) => onChangeConfig({ hueShift: Number(e.target.value), useHSV: true })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Brightness Offset</span>
                        <span className="font-mono text-neutral-400">{config.brightness.toFixed(2)}</span>
                      </div>
                      <input
                        id="brightness-slider"
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.02}
                        value={config.brightness}
                        onChange={(e) => onChangeConfig({ brightness: Number(e.target.value), useHSV: true })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Contrast Boost</span>
                        <span className="font-mono text-neutral-400">{config.contrast.toFixed(2)}</span>
                      </div>
                      <input
                        id="contrast-slider"
                        type="range"
                        min={0.0}
                        max={1.0}
                        step={0.05}
                        value={config.contrast}
                        onChange={(e) => onChangeConfig({ contrast: Number(e.target.value), useHSV: true })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div className="pt-2 border-t border-neutral-800">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Dark Clipping Threshold</span>
                        <span className="font-mono text-neutral-400">{(config.clipLow * 100).toFixed(0)}%</span>
                      </div>
                      <input
                        id="clip-low-slider"
                        type="range"
                        min={0.0}
                        max={0.4}
                        step={0.01}
                        value={config.clipLow}
                        onChange={(e) => onChangeConfig({ clipLow: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                      <p className="text-[10px] text-neutral-500 mt-1">Culls pixels below this lightness to eliminate dark backgrounds.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 7: SCENE & LIGHTS */}
              {activeTab === 'scene' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Scene & Lighting Editor</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Control camera angles, directional key lighting, shadows, and environment backdrop.</p>
                  </div>

                  {/* Camera Presets */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-semibold text-neutral-200">Camera Perspectives</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'perspective_iso', label: 'Isometric 3D' },
                        { id: 'front', label: 'Front Plane' },
                        { id: 'top', label: 'Top Down' },
                        { id: 'cinematic', label: 'Low Cinematic' },
                        { id: 'side', label: 'Side Profile' }
                      ].map((cam) => (
                        <button
                          key={cam.id}
                          id={`cam-preset-${cam.id}`}
                          onClick={() => onChangeConfig({ cameraPreset: cam.id as CameraPreset })}
                          className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all text-center ${
                            config.cameraPreset === cam.id
                              ? 'border-indigo-500 bg-indigo-950/40 text-white'
                              : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-white'
                          }`}
                        >
                          {cam.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Key Light Controls */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-neutral-300">Key Directional Light</h4>
                      <input
                        type="color"
                        value={config.keyLight.color}
                        onChange={(e) => onChangeConfig({
                          keyLight: { ...config.keyLight, color: e.target.value }
                        })}
                        className="w-6 h-6 rounded cursor-pointer border border-neutral-700 bg-transparent"
                        title="Key Light Color"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Light Intensity</span>
                        <span className="font-mono text-neutral-400">{config.keyLight.intensity.toFixed(1)}</span>
                      </div>
                      <input
                        id="key-light-intensity"
                        type="range"
                        min={0.2}
                        max={5.0}
                        step={0.1}
                        value={config.keyLight.intensity}
                        onChange={(e) => onChangeConfig({
                          keyLight: { ...config.keyLight, intensity: Number(e.target.value) }
                        })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-neutral-300">Light Elevation (Y)</span>
                        <span className="font-mono text-neutral-400">{config.keyLight.y.toFixed(0)}</span>
                      </div>
                      <input
                        id="key-light-y"
                        type="range"
                        min={2}
                        max={30}
                        step={1}
                        value={config.keyLight.y}
                        onChange={(e) => onChangeConfig({
                          keyLight: { ...config.keyLight, y: Number(e.target.value) }
                        })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Post-Processing Bloom & Light Bleed (Voxel Glow) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                          <Sun className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-neutral-200">Post-Processing Bloom (Voxel Glow)</div>
                          <div className="text-[10px] text-neutral-500">Optical lens glow and radiant light bleed around bright voxels</div>
                        </div>
                      </div>
                      <input
                        id="bloom-toggle"
                        type="checkbox"
                        checked={config.bloomEnabled}
                        onChange={(e) => onChangeConfig({ bloomEnabled: e.target.checked })}
                        className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </div>

                    {config.bloomEnabled && (
                      <div className="space-y-3.5 pt-2 border-t border-neutral-800">
                        {/* Bloom Intensity / Glow Strength */}
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Glow Intensity (Light Bleed Strength)</span>
                            <span className="font-mono text-amber-400">
                              {(config.bloomIntensity !== undefined ? config.bloomIntensity : 0.125).toFixed(3)}x
                            </span>
                          </div>
                          <input
                            id="bloom-intensity-slider"
                            type="range"
                            min={0.0}
                            max={1.5}
                            step={0.025}
                            value={config.bloomIntensity !== undefined ? config.bloomIntensity : 0.125}
                            onChange={(e) => onChangeConfig({ bloomIntensity: Number(e.target.value) })}
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
                            <span>0.0 (Off)</span>
                            <span>0.125 (10% Balanced Default)</span>
                            <span>0.6 (Vivid)</span>
                            <span>1.5 (Intense)</span>
                          </div>
                        </div>

                        {/* Bloom Threshold */}
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Light Bleed Threshold</span>
                            <span className="font-mono text-amber-400">
                              {(config.bloomThreshold !== undefined ? config.bloomThreshold : 0.25).toFixed(2)}
                            </span>
                          </div>
                          <input
                            id="bloom-threshold-slider"
                            type="range"
                            min={0.0}
                            max={1.0}
                            step={0.02}
                            value={config.bloomThreshold !== undefined ? config.bloomThreshold : 0.25}
                            onChange={(e) => onChangeConfig({ bloomThreshold: Number(e.target.value) })}
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                          <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-1">
                            <span>0.0 (All Voxels Bleed)</span>
                            <span className="text-amber-500/90 font-medium">
                              {config.bloomThreshold < 0.12
                                ? '• Dreamy Overall Bleed'
                                : config.bloomThreshold < 0.45
                                ? '• Bright Voxels Glow'
                                : '• Specular Glints Only'}
                            </span>
                            <span>1.0 (Only Extreme Highlights)</span>
                          </div>
                        </div>

                        {/* Bloom Blur Radius (Diffusion Spread) */}
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Bloom Diffusion Radius</span>
                            <span className="font-mono text-amber-400">
                              {(config.bloomRadius !== undefined ? config.bloomRadius : 0.45).toFixed(2)}
                            </span>
                          </div>
                          <input
                            id="bloom-radius-slider"
                            type="range"
                            min={0.05}
                            max={1.5}
                            step={0.05}
                            value={config.bloomRadius !== undefined ? config.bloomRadius : 0.45}
                            onChange={(e) => onChangeConfig({ bloomRadius: Number(e.target.value) })}
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
                            <span>Sharp Aura</span>
                            <span>Wide Atmospheric Haze</span>
                          </div>
                        </div>

                        {/* Quick Glow Presets */}
                        <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                            Glow Profiles
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { label: 'Subtle Shimmer', intensity: 0.06, threshold: 0.4, radius: 0.3 },
                              { label: 'Natural Glow (Default)', intensity: 0.125, threshold: 0.25, radius: 0.45 },
                              { label: 'Neon Radiance', intensity: 0.25, threshold: 0.16, radius: 0.65 },
                              { label: 'Dreamy Bleed', intensity: 0.40, threshold: 0.08, radius: 0.85 }
                            ].map((preset) => {
                              const isActive =
                                Math.abs(config.bloomIntensity - preset.intensity) < 0.03 &&
                                Math.abs(config.bloomThreshold - preset.threshold) < 0.05;
                              return (
                                <button
                                  key={preset.label}
                                  id={`bloom-preset-${preset.label.toLowerCase().replace(/\s+/g, '-')}`}
                                  onClick={() =>
                                    onChangeConfig({
                                      bloomIntensity: preset.intensity,
                                      bloomThreshold: preset.threshold,
                                      bloomRadius: preset.radius,
                                      bloomEnabled: true
                                    })
                                  }
                                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-left transition-all ${
                                    isActive
                                      ? 'border-amber-500/80 bg-amber-950/40 text-amber-200 shadow-sm shadow-amber-950/40'
                                      : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-white hover:border-neutral-700'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Depth of Field (DoF Bokeh) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                          <Aperture className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-neutral-200">Depth of Field (DoF Bokeh)</div>
                          <div className="text-[10px] text-neutral-500">Cinematic optical focus plane with foreground & background lens blur</div>
                        </div>
                      </div>
                      <input
                        id="dof-toggle"
                        type="checkbox"
                        checked={config.dofEnabled}
                        onChange={(e) => onChangeConfig({ dofEnabled: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    {config.dofEnabled && (
                      <div className="space-y-3.5 pt-2 border-t border-neutral-800">
                        {/* Focus Distance */}
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Focal Plane Distance</span>
                            <span className="font-mono text-indigo-400">
                              {(config.dofFocus !== undefined ? config.dofFocus : 18.0).toFixed(1)}m
                            </span>
                          </div>
                          <input
                            id="dof-focus-slider"
                            type="range"
                            min={2.0}
                            max={45.0}
                            step={0.5}
                            value={config.dofFocus !== undefined ? config.dofFocus : 18.0}
                            onChange={(e) => onChangeConfig({ dofFocus: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
                            <span>Near Foreground</span>
                            <span>Mid-Field Center</span>
                            <span>Deep Background</span>
                          </div>
                        </div>

                        {/* Lens Aperture */}
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Lens Aperture (Blur Strength)</span>
                            <span className="font-mono text-indigo-400">
                              f/{((1 / Math.max(0.0001, config.dofAperture !== undefined ? config.dofAperture : 0.005)) / 100).toFixed(1)} ({(config.dofAperture !== undefined ? config.dofAperture : 0.005).toFixed(4)})
                            </span>
                          </div>
                          <input
                            id="dof-aperture-slider"
                            type="range"
                            min={0.0005}
                            max={0.025}
                            step={0.0005}
                            value={config.dofAperture !== undefined ? config.dofAperture : 0.005}
                            onChange={(e) => onChangeConfig({ dofAperture: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
                            <span>f/8.0 (Sharp Everywhere)</span>
                            <span>f/2.8 (Soft Lens)</span>
                            <span>f/1.2 (Creamy Bokeh)</span>
                          </div>
                        </div>

                        {/* Max Blur Radius */}
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Maximum Blur Radius</span>
                            <span className="font-mono text-indigo-400">
                              {(config.dofMaxblur !== undefined ? config.dofMaxblur : 0.012).toFixed(3)}
                            </span>
                          </div>
                          <input
                            id="dof-maxblur-slider"
                            type="range"
                            min={0.002}
                            max={0.030}
                            step={0.001}
                            value={config.dofMaxblur !== undefined ? config.dofMaxblur : 0.012}
                            onChange={(e) => onChangeConfig({ dofMaxblur: Number(e.target.value) })}
                            className="w-full accent-indigo-500 cursor-pointer"
                          />
                        </div>

                        {/* Quick DoF Bokeh Profiles */}
                        <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                            Lens Bokeh Profiles
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { label: 'Macro Lens', focus: 10.0, aperture: 0.015, maxblur: 0.022 },
                              { label: 'Portrait 50mm', focus: 18.0, aperture: 0.005, maxblur: 0.012 },
                              { label: 'Deep Focus', focus: 22.0, aperture: 0.001, maxblur: 0.005 }
                            ].map((preset) => {
                              const isActive =
                                Math.abs((config.dofFocus ?? 18.0) - preset.focus) < 1.0 &&
                                Math.abs((config.dofAperture ?? 0.005) - preset.aperture) < 0.002;
                              return (
                                <button
                                  key={preset.label}
                                  id={`dof-preset-${preset.label.toLowerCase().replace(/\s+/g, '-')}`}
                                  type="button"
                                  onClick={() =>
                                    onChangeConfig({
                                      dofFocus: preset.focus,
                                      dofAperture: preset.aperture,
                                      dofMaxblur: preset.maxblur,
                                      dofEnabled: true
                                    })
                                  }
                                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-all ${
                                    isActive
                                      ? 'border-indigo-500/80 bg-indigo-950/40 text-indigo-200 font-semibold'
                                      : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-white hover:border-neutral-700'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Environment & Ground */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3">
                    <h4 className="text-xs font-semibold text-neutral-300">Environment & Atmosphere</h4>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-neutral-300">Soft Shadows</span>
                      <input
                        id="shadows-toggle"
                        type="checkbox"
                        checked={config.shadows}
                        onChange={(e) => onChangeConfig({ shadows: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-neutral-300">Ground Grid Overlay</span>
                      <input
                        id="grid-toggle"
                        type="checkbox"
                        checked={config.groundGrid}
                        onChange={(e) => onChangeConfig({ groundGrid: e.target.checked })}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                    </div>

                    <div className="pt-2 border-t border-neutral-800 space-y-3">
                      <label className="text-xs text-neutral-300 block">Backdrop Atmosphere</label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'white', label: 'Plain White' },
                          { id: 'grey', label: 'Medium Grey' },
                          { id: 'yellow', label: 'Lego Classic Yellow' },
                          { id: 'custom', label: 'Custom RGB' },
                          { id: 'midnight', label: 'Midnight Blue' },
                          { id: 'dark', label: 'Deep Obsidian' },
                          { id: 'cyber', label: 'Cyber Teal' },
                          { id: 'studio', label: 'Dark Studio' }
                        ].map((th) => (
                          <button
                            key={th.id}
                            id={`bg-theme-${th.id}`}
                            onClick={() => onChangeConfig({ backgroundTheme: th.id as any })}
                            className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border text-left transition-all ${
                              config.backgroundTheme === th.id
                                ? 'border-indigo-500 bg-indigo-950/40 text-white'
                                : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-white'
                            }`}
                          >
                            {th.label}
                          </button>
                        ))}
                      </div>

                      {/* Custom RGB Background Sliders */}
                      {config.backgroundTheme === 'custom' && (
                        <div className="p-3.5 rounded-xl border border-neutral-800 bg-neutral-950/60 space-y-3 mt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-neutral-200">Custom Background RGB</span>
                            <div className="flex items-center gap-2">
                              <div
                                className="w-5 h-5 rounded-md border border-neutral-700 shadow-inner"
                                style={{ backgroundColor: config.customBgColor }}
                              />
                              <input
                                type="color"
                                value={config.customBgColor.startsWith('#') ? config.customBgColor : '#202020'}
                                onChange={(e) => {
                                  const hex = e.target.value;
                                  const r = parseInt(hex.slice(1, 3), 16);
                                  const g = parseInt(hex.slice(3, 5), 16);
                                  const b = parseInt(hex.slice(5, 7), 16);
                                  onChangeConfig({
                                    customBgColor: hex,
                                    customBgR: r,
                                    customBgG: g,
                                    customBgB: b
                                  });
                                }}
                                className="w-6 h-6 rounded cursor-pointer border border-neutral-700 bg-transparent"
                                title="Pick exact color"
                              />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div>
                              <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                                <span className="text-rose-400">Red (R)</span>
                                <span className="font-mono">{config.customBgR}</span>
                              </div>
                              <input
                                id="custom-bg-r-slider"
                                type="range"
                                min={0}
                                max={255}
                                step={1}
                                value={config.customBgR}
                                onChange={(e) => {
                                  const r = Number(e.target.value);
                                  const color = `rgb(${r}, ${config.customBgG}, ${config.customBgB})`;
                                  onChangeConfig({ customBgR: r, customBgColor: color });
                                }}
                                className="w-full accent-rose-500 cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                                <span className="text-emerald-400">Green (G)</span>
                                <span className="font-mono">{config.customBgG}</span>
                              </div>
                              <input
                                id="custom-bg-g-slider"
                                type="range"
                                min={0}
                                max={255}
                                step={1}
                                value={config.customBgG}
                                onChange={(e) => {
                                  const g = Number(e.target.value);
                                  const color = `rgb(${config.customBgR}, ${g}, ${config.customBgB})`;
                                  onChangeConfig({ customBgG: g, customBgColor: color });
                                }}
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                                <span className="text-blue-400">Blue (B)</span>
                                <span className="font-mono">{config.customBgB}</span>
                              </div>
                              <input
                                id="custom-bg-b-slider"
                                type="range"
                                min={0}
                                max={255}
                                step={1}
                                value={config.customBgB}
                                onChange={(e) => {
                                  const b = Number(e.target.value);
                                  const color = `rgb(${config.customBgR}, ${config.customBgG}, ${b})`;
                                  onChangeConfig({ customBgB: b, customBgColor: color });
                                }}
                                className="w-full accent-blue-500 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* UI Auto-Hide Timeout */}
                    <div className="pt-3 border-t border-neutral-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-neutral-200">UI Auto-Hide Timeout</div>
                          <div className="text-[10px] text-neutral-500">Controls fade away when inactive; touches or mouse move wakes it</div>
                        </div>
                        <span className="text-xs font-mono text-indigo-400">
                          {config.uiTimeout === 0 ? 'Always Visible' : `${config.uiTimeout}s`}
                        </span>
                      </div>
                      <input
                        id="ui-timeout-slider"
                        type="range"
                        min={0}
                        max={30}
                        step={1}
                        value={config.uiTimeout}
                        onChange={(e) => onChangeConfig({ uiTimeout: Number(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-neutral-500">
                        <span>0 (Disabled)</span>
                        <span>5s</span>
                        <span>15s</span>
                        <span>30s</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 8: EXPORT & CAPTURE */}
              {activeTab === 'export' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-200">Export & Media Capture</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">Save ultra high-resolution still images or export looping video animations.</p>
                  </div>

                  {/* Still Image Snapshot */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center gap-2 text-neutral-200">
                      <ImageIcon className="w-4 h-4 text-indigo-400" />
                      <h4 className="text-xs font-semibold">High-Resolution Snapshot</h4>
                    </div>

                    <div className="flex gap-2">
                      {[
                        { label: 'Standard 1080p', mult: 1 },
                        { label: 'Ultra 2K / 4K', mult: 2 }
                      ].map((res) => (
                        <button
                          key={res.mult}
                          onClick={() => setSnapshotMultiplier(res.mult)}
                          className={`flex-1 py-2 rounded-lg text-xs font-medium border ${
                            snapshotMultiplier === res.mult
                              ? 'border-indigo-500 bg-indigo-600/30 text-white'
                              : 'border-neutral-800 bg-neutral-900 text-neutral-400'
                          }`}
                        >
                          {res.label}
                        </button>
                      ))}
                    </div>

                    <button
                      id="download-snapshot-button"
                      onClick={() => onSnapshot(snapshotMultiplier)}
                      className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-indigo-600/30"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download High-Res Snapshot (PNG)</span>
                    </button>
                  </div>

                  {/* Video Animation Recording */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center gap-2 text-neutral-200">
                      <Video className="w-4 h-4 text-indigo-400" />
                      <h4 className="text-xs font-semibold">Animation Video Recording (WebM 60FPS)</h4>
                    </div>

                    <div className="flex gap-2">
                      {[3, 5, 10].map((sec) => (
                        <button
                          key={sec}
                          onClick={() => setRecordDuration(sec)}
                          className={`flex-1 py-2 rounded-lg text-xs font-medium border ${
                            recordDuration === sec
                              ? 'border-indigo-500 bg-indigo-600/30 text-white'
                              : 'border-neutral-800 bg-neutral-900 text-neutral-400'
                          }`}
                        >
                          {sec}s Loop
                        </button>
                      ))}
                    </div>

                    <button
                      id="record-video-button"
                      disabled={isRecording}
                      onClick={() => onStartRecord(recordDuration)}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                        isRecording
                          ? 'bg-red-600 animate-pulse text-white cursor-wait'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <div className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
                          <span>Recording Animation in 60FPS...</span>
                        </>
                      ) : (
                        <>
                          <Video className="w-4 h-4" />
                          <span>Record & Export {recordDuration}s Video</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* 3D Snapshot Model Export (OBJ & FBX with Vertex Colors) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center gap-2 text-neutral-200">
                      <Box className="w-4 h-4 text-cyan-400" />
                      <div>
                        <h4 className="text-xs font-semibold">3D Snapshot Export (OBJ / FBX)</h4>
                        <p className="text-[10px] text-neutral-400">
                          Exports full 3D voxel geometry with baked RGB vertex coloring. Compatible with Blender, Maya, Cinema 4D, and game engines.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        id="export-3d-obj-button"
                        disabled={isExporting3D}
                        onClick={() => onExport3D?.('obj')}
                        className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-md shadow-indigo-600/20 active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isExporting3D ? 'Exporting...' : 'Export .OBJ'}</span>
                      </button>

                      <button
                        id="export-3d-fbx-button"
                        disabled={isExporting3D}
                        onClick={() => onExport3D?.('fbx')}
                        className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-700 hover:from-cyan-500 hover:to-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-md shadow-cyan-600/20 active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isExporting3D ? 'Exporting...' : 'Export .FBX'}</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-neutral-500 pt-1">
                      <span>• Format: Wavefront OBJ (r g b) / ASCII FBX</span>
                      <span>• Colored per-vertex</span>
                    </div>
                  </div>

                  {/* Exported Media Preview Gallery (Images, Videos, 3D Models) */}
                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/60 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Film className="w-4 h-4 text-emerald-400" />
                        <div>
                          <h4 className="text-xs font-semibold text-neutral-200">Exported Media Gallery</h4>
                          <p className="text-[10px] text-neutral-400">Preview and manage saved snapshots and video recordings</p>
                        </div>
                      </div>
                      {exportedMediaList.length > 0 && onClearAllExportedMedia && (
                        <button
                          id="clear-exported-media-button"
                          type="button"
                          onClick={onClearAllExportedMedia}
                          className="text-[11px] text-neutral-400 hover:text-red-400 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear All</span>
                        </button>
                      )}
                    </div>

                    {exportedMediaList.length === 0 ? (
                      <div className="py-8 px-4 rounded-xl border border-dashed border-neutral-800 text-center space-y-1.5 bg-neutral-950/30">
                        <ImageIcon className="w-8 h-8 text-neutral-600 mx-auto" />
                        <div className="text-xs font-medium text-neutral-400">No exported media yet</div>
                        <div className="text-[10px] text-neutral-500 max-w-xs mx-auto">
                          Capture a high-resolution snapshot or record a video loop above to view and manage your exports here.
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                        {exportedMediaList.map((item) => {
                          const dateStr = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          const sizeStr = item.fileSize ? `${(item.fileSize / (1024 * 1024)).toFixed(2)} MB` : '';

                          return (
                            <div
                              key={item.id}
                              className="p-3 rounded-xl border border-neutral-800 bg-neutral-950/50 space-y-2.5 hover:border-neutral-700 transition-all"
                            >
                              {/* Media Player / Preview */}
                              {item.type === 'video' ? (
                                <div className="rounded-lg overflow-hidden border border-neutral-800 bg-black">
                                  <video
                                    src={item.dataUrl}
                                    controls
                                    playsInline
                                    loop
                                    className="w-full max-h-48 object-contain bg-black"
                                  />
                                </div>
                              ) : item.type === 'image' ? (
                                <div className="relative rounded-lg overflow-hidden border border-neutral-800 bg-neutral-900 group">
                                  <img
                                    src={item.dataUrl}
                                    alt={item.name}
                                    className="w-full max-h-48 object-cover cursor-pointer group-hover:scale-105 transition-transform"
                                    onClick={() => setPreviewMediaModal(item)}
                                  />
                                  <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-xs text-[10px] font-mono text-emerald-300 border border-emerald-500/30">
                                    {item.resolution || 'PNG'}
                                  </div>
                                </div>
                              ) : (
                                <div className="p-3 rounded-lg border border-neutral-800 bg-neutral-900/60 flex items-center gap-3">
                                  <Box className="w-6 h-6 text-cyan-400 shrink-0" />
                                  <div className="truncate">
                                    <div className="text-xs font-semibold text-neutral-200 truncate">{item.name}</div>
                                    <div className="text-[10px] text-neutral-500 uppercase">{item.type} 3D Mesh</div>
                                  </div>
                                </div>
                              )}

                              {/* Info and Actions */}
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-800/80">
                                <div className="truncate">
                                  <div className="text-xs font-medium text-neutral-200 truncate">{item.name}</div>
                                  <div className="text-[10px] text-neutral-500 flex items-center gap-2">
                                    <span className="uppercase text-neutral-400 font-semibold">{item.type}</span>
                                    <span>•</span>
                                    <span>{dateStr}</span>
                                    {sizeStr && (
                                      <>
                                        <span>•</span>
                                        <span>{sizeStr}</span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <a
                                    href={item.dataUrl}
                                    download={item.name}
                                    className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white transition-colors"
                                    title="Download File"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                  {onDeleteExportedMedia && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteExportedMedia(item.id)}
                                      className="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-neutral-800 transition-colors"
                                      title="Delete from gallery"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>

          {/* Lightbox / Zoom Modal for Saved Media */}
          {previewMediaModal && (
            <div
              className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
              onClick={() => setPreviewMediaModal(null)}
            >
              <div
                className="relative max-w-4xl max-h-[90vh] bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-3 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/80">
                  <div className="truncate pr-4">
                    <span className="text-xs font-semibold text-neutral-200">{previewMediaModal.name}</span>
                    <span className="text-[10px] text-neutral-500 ml-2">
                      {new Date(previewMediaModal.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={previewMediaModal.dataUrl}
                      download={previewMediaModal.name}
                      className="py-1 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setPreviewMediaModal(null)}
                      className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-2 overflow-auto flex items-center justify-center bg-black/60 min-h-64">
                  {previewMediaModal.type === 'video' ? (
                    <video
                      src={previewMediaModal.dataUrl}
                      controls
                      autoPlay
                      loop
                      className="max-h-[75vh] max-w-full rounded object-contain"
                    />
                  ) : (
                    <img
                      src={previewMediaModal.dataUrl}
                      alt={previewMediaModal.name}
                      className="max-h-[75vh] max-w-full rounded object-contain"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AnimatePresence>
  );
};
