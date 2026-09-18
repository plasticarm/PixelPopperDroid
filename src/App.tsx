import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { PixelPopperConfig, ExportedMediaItem, CustomModelMeta } from './types';
import { DEFAULT_CONFIG } from './utils/presets';
import { MediaFeedManager } from './utils/mediaFeeds';
import { AudioReactiveManager } from './utils/audioReactive';
import { Viewport3D, ViewportHandle } from './components/Viewport3D';
import { SidebarMenu } from './components/SidebarMenu';
import { FloatingControls } from './components/FloatingControls';
import { Check, Sparkles, Eye } from 'lucide-react';
import { loadSavedSession, saveSession } from './utils/sessionStorage';
import {
  saveExportedMedia,
  getExportedMediaList,
  deleteExportedMedia,
  clearAllExportedMedia
} from './utils/exportedMediaStorage';
import {
  importAndConformModelFile,
  loadCachedCustomModels,
  deleteCustomModel
} from './utils/customModels';

export default function App() {
  // Load saved session by default if present
  const [config, setConfig] = useState<PixelPopperConfig>(() => {
    const saved = loadSavedSession();
    return saved || DEFAULT_CONFIG;
  });

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [fps, setFps] = useState(60);
  const [voxelCount, setVoxelCount] = useState(1600);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(5);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isUiVisible, setIsUiVisible] = useState(true);
  const [isBombExploded, setIsBombExploded] = useState(false);
  const [erasedCount, setErasedCount] = useState(0);
  const [isExporting3D, setIsExporting3D] = useState(false);
  const [exportedMediaList, setExportedMediaList] = useState<ExportedMediaItem[]>([]);
  const [cachedCustomModels, setCachedCustomModels] = useState<CustomModelMeta[]>([]);

  const viewportRef = useRef<ViewportHandle>(null);
  const mediaFeed = useMemo(() => new MediaFeedManager(), []);
  const audioManager = useMemo(() => new AudioReactiveManager(), []);
  const timeoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load saved media history and cached 3D models on mount
  useEffect(() => {
    getExportedMediaList().then(setExportedMediaList).catch(console.error);
    loadCachedCustomModels().then(setCachedCustomModels).catch(console.error);
  }, []);

  // Save current state when config changes (debounced) so user can resume session
  useEffect(() => {
    const timer = setTimeout(() => {
      saveSession(config);
    }, 400);
    return () => clearTimeout(timer);
  }, [config]);

  // Save state immediately on window unload / close
  useEffect(() => {
    const handleUnload = () => {
      saveSession(config);
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [config]);

  // Cleanup media feed and audio manager on unmount
  useEffect(() => {
    return () => {
      mediaFeed.dispose();
      audioManager.dispose();
    };
  }, [mediaFeed, audioManager]);

  // UI Inactivity Timeout Management
  const resetInactivityTimer = useCallback(() => {
    setIsUiVisible(true);
    if (timeoutTimerRef.current) {
      clearTimeout(timeoutTimerRef.current);
      timeoutTimerRef.current = null;
    }

    if (config.uiTimeout > 0 && !isMenuOpen && !isRecording) {
      timeoutTimerRef.current = setTimeout(() => {
        setIsUiVisible(false);
      }, config.uiTimeout * 1000);
    }
  }, [config.uiTimeout, isMenuOpen, isRecording]);

  useEffect(() => {
    const handleActivity = () => {
      resetInactivityTimer();
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('touchmove', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity);

    resetInactivityTimer();

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('touchmove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      if (timeoutTimerRef.current) {
        clearTimeout(timeoutTimerRef.current);
      }
    };
  }, [resetInactivityTimer]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const handleChangeConfig = useCallback((newConfig: Partial<PixelPopperConfig>) => {
    setConfig((prev) => {
      const updated = { ...prev, ...newConfig };
      if (newConfig.cameraPreset && viewportRef.current) {
        viewportRef.current.setCameraPreset(newConfig.cameraPreset);
      }
      return updated;
    });
  }, []);

  const handleResetDefaults = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    if (viewportRef.current) {
      viewportRef.current.resetCamera();
    }
    showToast('Reset to Clean Studio Defaults');
  }, [showToast]);

  const handleSnapshot = useCallback(async (multiplier = 2) => {
    if (!viewportRef.current) return '';
    try {
      const dataUrl = await viewportRef.current.takeSnapshot(multiplier);
      if (!dataUrl) return '';

      const filename = `PixelPopper3D-Snapshot-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Save to persistent exported media storage for preview gallery
      const mediaItem: ExportedMediaItem = {
        id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: filename,
        name: filename,
        type: 'image',
        format: 'png',
        url: dataUrl,
        dataUrl,
        timestamp: Date.now(),
        sizeBytes: Math.round(dataUrl.length * 0.75),
        fileSize: Math.round(dataUrl.length * 0.75),
        resolution: multiplier === 1 ? '1080p' : 'Ultra High-Res'
      };
      await saveExportedMedia(mediaItem);
      const updatedList = await getExportedMediaList();
      setExportedMediaList(updatedList);

      showToast(`Snapshot captured & saved to gallery (${multiplier === 1 ? '1080p' : 'Ultra High-Res'})`);
      return dataUrl;
    } catch (err) {
      console.error('Snapshot failed:', err);
      return '';
    }
  }, [showToast]);

  const handleCaptureThumbnail = useCallback(async (): Promise<string> => {
    if (!viewportRef.current) return '';
    try {
      const dataUrl = await viewportRef.current.takeSnapshot(1);
      return dataUrl || '';
    } catch (err) {
      console.error('Thumbnail capture error:', err);
      return '';
    }
  }, []);

  const handleStartRecord = useCallback((seconds = 5) => {
    setRecordingSeconds(seconds);
    setIsRecording(true);
    showToast(`Recording ${seconds}s video animation...`);
  }, [showToast]);

  const handleRecordingComplete = useCallback((blob: Blob) => {
    setIsRecording(false);
    const filename = `PixelPopper3D-Loop-${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Persist video recording in exported media storage for preview
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64data = reader.result as string;
      const mediaItem: ExportedMediaItem = {
        id: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: filename,
        name: filename,
        type: 'video',
        format: 'webm',
        url: base64data,
        dataUrl: base64data,
        timestamp: Date.now(),
        sizeBytes: blob.size,
        fileSize: blob.size,
        resolution: '60 FPS WebM'
      };
      await saveExportedMedia(mediaItem);
      const updatedList = await getExportedMediaList();
      setExportedMediaList(updatedList);
    };
    reader.readAsDataURL(blob);

    showToast('Animation loop exported & saved to gallery!');
  }, [showToast]);

  const handleFpsUpdate = useCallback((newFps: number, newCount: number) => {
    setFps(newFps);
    setVoxelCount(newCount);
  }, []);

  const handleTriggerBomb = useCallback(() => {
    viewportRef.current?.triggerBombExplosion?.();
    setIsBombExploded(true);
    showToast('💥 Bomb Detonated! Voxels transformed into physical rigidbodies');
  }, [showToast]);

  const handleResetBomb = useCallback(() => {
    viewportRef.current?.resetBombExplosion?.();
    setIsBombExploded(false);
    showToast('🔄 Pixels restored to normal grid');
  }, [showToast]);

  const handleRestoreErased = useCallback(() => {
    viewportRef.current?.restoreErasedPixels?.();
    setErasedCount(0);
    showToast('✨ All erased pixels restored');
  }, [showToast]);

  const handleExport3D = useCallback(async (format: 'obj' | 'fbx') => {
    if (!viewportRef.current) return;
    setIsExporting3D(true);
    showToast(`Generating colored 3D ${format.toUpperCase()} model snapshot...`);
    try {
      const res = await viewportRef.current.export3DSnapshot(format);
      if (res) {
        // Capture snapshot thumbnail for 3D model preview card
        const previewThumb = (await viewportRef.current.takeSnapshot(1)) || '';
        const mediaItem: ExportedMediaItem = {
          id: `mesh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: res.filename,
          name: res.filename,
          type: '3d',
          format: res.format,
          url: previewThumb,
          dataUrl: previewThumb,
          thumbnailUrl: previewThumb,
          timestamp: Date.now(),
          sizeBytes: res.sizeBytes,
          fileSize: res.sizeBytes,
          resolution: `${(res.vertexCount || 0).toLocaleString()} Verts`
        };
        await saveExportedMedia(mediaItem);
        const updatedList = await getExportedMediaList();
        setExportedMediaList(updatedList);

        showToast(`✅ Exported ${res.filename} (${(res.sizeBytes / 1024).toFixed(1)} KB) with vertex colors!`);
      } else {
        showToast('Failed to export 3D snapshot');
      }
    } catch (err) {
      console.error('3D export error:', err);
      showToast('Error exporting 3D file');
    } finally {
      setIsExporting3D(false);
    }
  }, [showToast]);

  const handleDeleteExportedMedia = useCallback(async (id: string) => {
    await deleteExportedMedia(id);
    const updated = await getExportedMediaList();
    setExportedMediaList(updated);
    showToast('Item deleted from exported media gallery');
  }, [showToast]);

  const handleClearAllExportedMedia = useCallback(async () => {
    await clearAllExportedMedia();
    setExportedMediaList([]);
    showToast('Exported media gallery cleared');
  }, [showToast]);

  const handleImportCustomModel = useCallback(async (file: File) => {
    showToast(`Importing & conforming ${file.name}...`);
    try {
      const { meta } = await importAndConformModelFile(file);
      const allModels = await loadCachedCustomModels();
      setCachedCustomModels(allModels);
      handleChangeConfig({ shape: 'imported_custom', customModelId: meta.id });
      showToast(`✨ Model conformed to unit cube & cached: ${meta.name}`);
    } catch (err: any) {
      console.error('Model import error:', err);
      showToast(err.message || 'Failed to import 3D model');
    }
  }, [handleChangeConfig, showToast]);

  const handleDeleteCustomModel = useCallback(async (id: string) => {
    await deleteCustomModel(id);
    const allModels = await loadCachedCustomModels();
    setCachedCustomModels(allModels);
    if (config.shape === 'imported_custom' && config.customModelId === id) {
      handleChangeConfig({ shape: 'cube', customModelId: undefined });
    }
    showToast('Custom model removed from cache');
  }, [config.shape, config.customModelId, handleChangeConfig, showToast]);

  const handleSelectCustomModel = useCallback((id: string) => {
    handleChangeConfig({ shape: 'imported_custom', customModelId: id });
  }, [handleChangeConfig]);

  return (
    <div id="pixel-popper-app" className="relative w-screen h-screen overflow-hidden bg-neutral-950 font-sans select-none">
      {/* 3D WebGL Canvas Viewport */}
      <Viewport3D
        ref={viewportRef}
        config={config}
        mediaFeed={mediaFeed}
        audioManager={audioManager}
        onFpsUpdate={handleFpsUpdate}
        isRecording={isRecording}
        onRecordingComplete={handleRecordingComplete}
        recordingSeconds={recordingSeconds}
        onBombStateChange={setIsBombExploded}
        onErasedCountChange={setErasedCount}
      />

      {/* Floating HUD & Quick Bar */}
      <FloatingControls
        onToggleMenu={() => {
          setIsMenuOpen((prev) => !prev);
          resetInactivityTimer();
        }}
        config={config}
        onChangeConfig={handleChangeConfig}
        onResetCamera={() => viewportRef.current?.resetCamera()}
        onQuickSnapshot={() => handleSnapshot(2)}
        onQuickRecord={() => handleStartRecord(5)}
        isRecording={isRecording}
        fps={fps}
        voxelCount={voxelCount}
        visible={isUiVisible || isMenuOpen || isRecording}
        onTriggerBomb={handleTriggerBomb}
        onResetBomb={handleResetBomb}
        isBombExploded={isBombExploded}
        onRestoreErased={handleRestoreErased}
        erasedCount={erasedCount}
      />

      {/* Subtle Unhide Button when UI is hidden */}
      {!isUiVisible && !isMenuOpen && (
        <button
          id="unhide-ui-button"
          onClick={() => resetInactivityTimer()}
          className="fixed bottom-4 right-4 z-40 p-2.5 rounded-full bg-neutral-900/60 hover:bg-neutral-800/90 text-neutral-400 hover:text-neutral-100 border border-neutral-700/50 backdrop-blur-md shadow-lg transition-all animate-pulse"
          title="Wake UI Controls (Touch or move mouse)"
        >
          <Eye className="w-4 h-4" />
        </button>
      )}

      {/* Slide-out Sidebar Drawer Menu */}
      <SidebarMenu
        isOpen={isMenuOpen}
        onClose={() => {
          setIsMenuOpen(false);
          resetInactivityTimer();
        }}
        config={config}
        onChangeConfig={handleChangeConfig}
        mediaFeed={mediaFeed}
        audioManager={audioManager}
        onSnapshot={handleSnapshot}
        onStartRecord={handleStartRecord}
        isRecording={isRecording}
        onResetDefaults={handleResetDefaults}
        onCaptureThumbnail={handleCaptureThumbnail}
        onTriggerBomb={handleTriggerBomb}
        onResetBomb={handleResetBomb}
        isBombExploded={isBombExploded}
        onRestoreErased={handleRestoreErased}
        erasedCount={erasedCount}
        onExport3D={handleExport3D}
        isExporting3D={isExporting3D}
        exportedMediaList={exportedMediaList}
        onDeleteExportedMedia={handleDeleteExportedMedia}
        onClearAllExportedMedia={handleClearAllExportedMedia}
        cachedCustomModels={cachedCustomModels}
        onImportCustomModel={handleImportCustomModel}
        onDeleteCustomModel={handleDeleteCustomModel}
        onSelectCustomModel={handleSelectCustomModel}
      />

      {/* Dynamic Toast Feedback Notification */}
      {toastMessage && (
        <div
          id="app-toast-message"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900/95 border border-indigo-500/40 text-neutral-100 text-xs font-medium shadow-2xl backdrop-blur-xl animate-fade-in"
        >
          <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Check className="w-3 h-3" />
          </div>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
