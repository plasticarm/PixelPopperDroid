import React from 'react';
import {
  Menu,
  Camera,
  Download,
  RotateCcw,
  Play,
  Pause,
  Video,
  Eye,
  Sliders,
  Sparkles,
  Bomb,
  Eraser,
  Sun
} from 'lucide-react';
import { PixelPopperConfig, CameraPreset } from '../types';

interface FloatingControlsProps {
  onToggleMenu: () => void;
  config: PixelPopperConfig;
  onChangeConfig: (newConfig: Partial<PixelPopperConfig>) => void;
  onResetCamera: () => void;
  onQuickSnapshot: () => void;
  onQuickRecord: () => void;
  isRecording: boolean;
  fps: number;
  voxelCount: number;
  visible?: boolean;
  onTriggerBomb?: () => void;
  onResetBomb?: () => void;
  isBombExploded?: boolean;
  onRestoreErased?: () => void;
  erasedCount?: number;
}

export const FloatingControls: React.FC<FloatingControlsProps> = ({
  onToggleMenu,
  config,
  onChangeConfig,
  onResetCamera,
  onQuickSnapshot,
  onQuickRecord,
  isRecording,
  fps,
  voxelCount,
  visible = true,
  onTriggerBomb,
  onResetBomb,
  isBombExploded = false,
  onRestoreErased,
  erasedCount = 0
}) => {
  const cameraPresets: { id: CameraPreset; label: string }[] = [
    { id: 'perspective_iso', label: 'Iso 3D' },
    { id: 'front', label: 'Front' },
    { id: 'top', label: 'Top' },
    { id: 'cinematic', label: 'Cine' }
  ];

  const densityPresets = [24, 36, 48, 60];

  return (
    <div
      className={`transition-opacity duration-500 ease-in-out ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Top Header Floating Bar */}
      <header className="absolute top-4 left-4 right-4 z-30 pointer-events-none flex items-center justify-between">
        {/* Left branding & menu toggle */}
        <div className="flex items-center gap-3 pointer-events-auto">
          <button
            id="open-menu-button"
            onClick={onToggleMenu}
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-neutral-950/80 hover:bg-neutral-900 text-neutral-100 border border-neutral-800/80 backdrop-blur-xl shadow-xl transition-all active:scale-95 group"
          >
            <div className="w-6 h-6 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Menu className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold tracking-wide">Studio Controls</span>
          </button>

          {/* Source indicator pill */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-950/70 border border-neutral-800/80 backdrop-blur-xl text-neutral-300 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="capitalize font-medium text-neutral-200">
              {config.inputSource === 'camera' ? 'Live Camera' : config.inputSource}
            </span>
            <span className="text-neutral-500">•</span>
            <span className="text-neutral-400 capitalize">{config.shape}</span>
            <span className="text-neutral-500">•</span>
            <span className="text-neutral-400 capitalize">{config.materialType}</span>
          </div>
        </div>

        {/* Right Stats & Quick Export Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Live Engine Telemetry badge */}
          <div className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-neutral-950/70 border border-neutral-800/80 backdrop-blur-xl text-[11px] font-mono text-neutral-400">
            <span className="text-indigo-400 font-semibold">{voxelCount.toLocaleString()} Voxels</span>
            <span className="text-neutral-600">|</span>
            <span className={fps >= 50 ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>{fps} FPS</span>
          </div>

          {/* Quick Snapshot button */}
          <button
            id="quick-snapshot-button"
            onClick={onQuickSnapshot}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-950/80 hover:bg-neutral-900 text-neutral-200 border border-neutral-800/80 backdrop-blur-xl shadow-lg text-xs font-medium transition-all active:scale-95"
            title="Take High-Resolution Snapshot"
          >
            <Camera className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Snapshot</span>
          </button>

          {/* Quick Video Record button */}
          <button
            id="quick-record-button"
            onClick={onQuickRecord}
            disabled={isRecording}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border backdrop-blur-xl shadow-lg text-xs font-medium transition-all active:scale-95 ${
              isRecording
                ? 'bg-red-600/90 border-red-500 text-white animate-pulse'
                : 'bg-neutral-950/80 hover:bg-neutral-900 text-neutral-200 border-neutral-800/80'
            }`}
            title="Record 5s Video Loop"
          >
            <Video className={`w-3.5 h-3.5 ${isRecording ? 'text-white' : 'text-emerald-400'}`} />
            <span className="hidden sm:inline">{isRecording ? 'Rec...' : 'Record'}</span>
          </button>
        </div>
      </header>

      {/* Bottom Floating Quick Control Dock */}
      <nav className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[95vw]">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-2xl bg-neutral-950/85 border border-neutral-800/90 backdrop-blur-2xl shadow-2xl overflow-x-auto no-scrollbar">
          {/* Camera View Switcher */}
          <div className="flex items-center gap-1 pr-1.5 border-r border-neutral-800">
            {cameraPresets.map((cam) => (
              <button
                key={cam.id}
                id={`dock-cam-${cam.id}`}
                onClick={() => onChangeConfig({ cameraPreset: cam.id })}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  config.cameraPreset === cam.id
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                {cam.label}
              </button>
            ))}
            <button
              id="dock-reset-camera"
              onClick={onResetCamera}
              className="p-1.5 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-900 transition-colors"
              title="Reset Camera View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Density Switcher */}
          <div className="flex items-center gap-1 pr-1.5 border-r border-neutral-800 hidden sm:flex">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-500 pl-1">Grid:</span>
            {densityPresets.map((d) => (
              <button
                key={d}
                id={`dock-density-${d}`}
                onClick={() => onChangeConfig({ density: d })}
                className={`px-2 py-1 rounded-lg text-xs font-mono transition-all ${
                  config.density === d
                    ? 'bg-neutral-800 text-indigo-400 font-semibold border border-indigo-500/40'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Palette Quick Select preview icon */}
          <button
            id="dock-palette-menu"
            onClick={onToggleMenu}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-300 hover:text-white hover:bg-neutral-900 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="capitalize hidden md:inline">{config.palette.replace('_', ' ')}</span>
          </button>

          {/* Bloom / Voxel Glow Quick Toggle */}
          <button
            id="dock-bloom-toggle"
            onClick={() => onChangeConfig({ bloomEnabled: !config.bloomEnabled })}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
              config.bloomEnabled
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm shadow-amber-500/20'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900 border border-transparent'
            }`}
            title={`Toggle Voxel Bloom Glow (Currently ${config.bloomEnabled ? 'ON' : 'OFF'})`}
          >
            <Sun className={`w-3.5 h-3.5 ${config.bloomEnabled ? 'text-amber-400 animate-pulse' : 'text-neutral-500'}`} />
            <span className="hidden lg:inline">Glow</span>
          </button>

          {/* Interactive Elements (Only included if enabled in config) */}
          {config.interactiveBombEnabled && (
            <div className="pl-1.5 border-l border-neutral-800 flex items-center">
              {!isBombExploded ? (
                <button
                  id="dock-bomb-detonate-button"
                  onClick={onTriggerBomb}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-semibold text-xs shadow-md shadow-red-950/40 border border-red-400/40 transition-all active:scale-95 animate-pulse whitespace-nowrap"
                  title="Detonate 3D Bomb (Blow up pixels into physical rigidbodies)"
                >
                  <Bomb className="w-3.5 h-3.5" />
                  <span>Detonate Bomb</span>
                </button>
              ) : (
                <button
                  id="dock-bomb-reset-button"
                  onClick={onResetBomb}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-semibold text-xs shadow-md shadow-emerald-950/40 border border-emerald-400/40 transition-all active:scale-95 whitespace-nowrap"
                  title="Reset Pixels back to normal generative grid"
                >
                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  <span>Reset Pixels</span>
                </button>
              )}
            </div>
          )}

          {config.interactiveEraseEnabled && (
            <div className="pl-1.5 border-l border-neutral-800 flex items-center gap-1.5">
              <div
                id="dock-eraser-indicator"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-300 whitespace-nowrap"
                title="Click or drag across pixels in 3D viewport to erase them"
              >
                <Eraser className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Erase Mode</span>
              </div>
              {erasedCount > 0 && (
                <button
                  id="dock-restore-erased-button"
                  onClick={onRestoreErased}
                  className="text-[11px] px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-medium transition-colors whitespace-nowrap"
                  title="Restore all erased pixels"
                >
                  Restore ({erasedCount})
                </button>
              )}
            </div>
          )}
        </div>
      </nav>
    </div>
  );
};
