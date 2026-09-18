export interface PixelSampleData {
  width: number;
  height: number;
  data: Uint8ClampedArray; // RGBA array of size width * height * 4
}

export const SAMPLE_IMAGES = [
  {
    id: 'warhol_pop',
    name: 'Pop Art Portrait',
    category: 'Vibrant Art',
    url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=600&auto=format&fit=crop&q=80',
    thumb: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'cyber_neon',
    name: 'Cyberpunk City Lights',
    category: 'Neon Urban',
    url: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=600&auto=format&fit=crop&q=80',
    thumb: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'prismatic_fluid',
    name: 'Prismatic Hologram',
    category: 'Abstract',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
    thumb: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'cosmic_nebula',
    name: 'Deep Space Nebula',
    category: 'Astrophotography',
    url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=600&auto=format&fit=crop&q=80',
    thumb: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=150&auto=format&fit=crop&q=80'
  }
];

export const PROCEDURAL_MODES = [
  { id: 'synthwave_grid', name: 'Synthwave Ripple', desc: 'Sine & cosine wave interference with chromatic peaks' },
  { id: 'liquid_plasma', name: 'Liquid Plasma', desc: 'Continuous flowing organic fluid swirls' },
  { id: 'audio_spectrum', name: 'Audio Spectrum Pulse', desc: 'Harmonic frequency pulses radiating from center' },
  { id: 'digital_tunnel', name: 'Hypercube Tunnel', desc: 'Spiraling hypnotic geometric vortex' }
];

export class MediaFeedManager {
  private videoElement: HTMLVideoElement | null = null;
  private imageElement: HTMLImageElement | null = null;
  private cameraStream: MediaStream | null = null;
  private offscreenCanvas: HTMLCanvasElement;
  private offscreenCtx: CanvasRenderingContext2D;
  private proceduralMode: string = 'synthwave_grid';
  private proceduralTime: number = 0;
  private currentMode: 'procedural' | 'camera' | 'image' | 'video' = 'procedural';
  private imageLoaded: boolean = false;
  private isCameraReady: boolean = false;
  private cameraFacingMode: 'user' | 'environment' = 'user';
  public onAspectRatioChange?: (aspect: number) => void;

  constructor() {
    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCanvas.width = 64;
    this.offscreenCanvas.height = 64;
    this.offscreenCtx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true })!;
  }

  public setProceduralMode(mode: string) {
    this.proceduralMode = mode;
  }

  public async startCamera(facingMode: 'user' | 'environment' = 'user'): Promise<boolean> {
    this.stopCamera();
    this.cameraFacingMode = facingMode;

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not supported in this browser');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingMode,
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      });

      this.cameraStream = stream;
      if (!this.videoElement) {
        this.videoElement = document.createElement('video');
        this.videoElement.autoplay = true;
        this.videoElement.playsInline = true;
        this.videoElement.muted = true;
      }
      this.videoElement.srcObject = stream;
      await this.videoElement.play();
      this.isCameraReady = true;
      this.currentMode = 'camera';
      if (this.videoElement.videoWidth > 0 && this.videoElement.videoHeight > 0) {
        this.onAspectRatioChange?.(this.videoElement.videoWidth / this.videoElement.videoHeight);
      }
      return true;
    } catch (err) {
      console.warn('Unable to access camera, falling back to procedural:', err);
      this.isCameraReady = false;
      this.currentMode = 'procedural';
      return false;
    }
  }

  public stopCamera() {
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(track => track.stop());
      this.cameraStream = null;
    }
    if (this.videoElement && this.currentMode === 'camera') {
      this.videoElement.srcObject = null;
    }
    this.isCameraReady = false;
  }

  public loadImageUrl(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.stopCamera();
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.imageElement = img;
        this.imageLoaded = true;
        this.currentMode = 'image';
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          this.onAspectRatioChange?.(img.naturalWidth / img.naturalHeight);
        }
        resolve(true);
      };
      img.onerror = () => {
        console.warn('Failed to load image from URL:', url);
        resolve(false);
      };
      img.src = url;
    });
  }

  public loadImageFile(file: File): Promise<boolean> {
    return new Promise((resolve) => {
      this.stopCamera();
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          this.imageElement = img;
          this.imageLoaded = true;
          this.currentMode = 'image';
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            this.onAspectRatioChange?.(img.naturalWidth / img.naturalHeight);
          }
          resolve(true);
        };
        img.onerror = () => resolve(false);
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  }

  public loadVideoFile(file: File): Promise<boolean> {
    return new Promise((resolve) => {
      this.stopCamera();
      const url = URL.createObjectURL(file);
      if (!this.videoElement) {
        this.videoElement = document.createElement('video');
        this.videoElement.autoplay = true;
        this.videoElement.loop = true;
        this.videoElement.muted = true;
        this.videoElement.playsInline = true;
      }
      this.videoElement.srcObject = null;
      this.videoElement.src = url;
      this.videoElement.onloadeddata = () => {
        this.videoElement?.play();
        this.currentMode = 'video';
        if (this.videoElement && this.videoElement.videoWidth > 0 && this.videoElement.videoHeight > 0) {
          this.onAspectRatioChange?.(this.videoElement.videoWidth / this.videoElement.videoHeight);
        }
        resolve(true);
      };
      this.videoElement.onerror = () => resolve(false);
    });
  }

  public loadVideoUrl(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.stopCamera();
      if (!this.videoElement) {
        this.videoElement = document.createElement('video');
        this.videoElement.autoplay = true;
        this.videoElement.loop = true;
        this.videoElement.muted = true;
        this.videoElement.playsInline = true;
        this.videoElement.crossOrigin = 'anonymous';
      }
      this.videoElement.srcObject = null;
      this.videoElement.src = url;
      this.videoElement.onloadeddata = () => {
        this.videoElement?.play();
        this.currentMode = 'video';
        if (this.videoElement && this.videoElement.videoWidth > 0 && this.videoElement.videoHeight > 0) {
          this.onAspectRatioChange?.(this.videoElement.videoWidth / this.videoElement.videoHeight);
        }
        resolve(true);
      };
      this.videoElement.onerror = () => resolve(false);
    });
  }

  public getAspectRatio(): number {
    if (this.currentMode === 'image' && this.imageElement) {
      if (this.imageElement.naturalWidth > 0 && this.imageElement.naturalHeight > 0) {
        return this.imageElement.naturalWidth / this.imageElement.naturalHeight;
      }
    }
    if ((this.currentMode === 'video' || this.currentMode === 'camera') && this.videoElement) {
      if (this.videoElement.videoWidth > 0 && this.videoElement.videoHeight > 0) {
        return this.videoElement.videoWidth / this.videoElement.videoHeight;
      }
    }
    return 1.0;
  }

  public setMode(mode: 'procedural' | 'camera' | 'image' | 'video') {
    if (mode !== 'camera') {
      this.stopCamera();
    }
    this.currentMode = mode;
  }

  public getCurrentMode(): 'procedural' | 'camera' | 'image' | 'video' {
    return this.currentMode;
  }

  public togglePlayPause(): boolean {
    if (this.videoElement && (this.currentMode === 'video' || this.currentMode === 'camera')) {
      if (this.videoElement.paused) {
        this.videoElement.play();
        return true;
      } else {
        this.videoElement.pause();
        return false;
      }
    }
    return true;
  }

  public sampleFrame(targetWidth: number, targetHeight: number, deltaTime: number, timeMultiplier: number): PixelSampleData {
    if (this.offscreenCanvas.width !== targetWidth || this.offscreenCanvas.height !== targetHeight) {
      this.offscreenCanvas.width = targetWidth;
      this.offscreenCanvas.height = targetHeight;
    }

    const ctx = this.offscreenCtx;
    this.proceduralTime += deltaTime * timeMultiplier;

    if (this.currentMode === 'camera' && this.isCameraReady && this.videoElement) {
      ctx.save();
      if (this.cameraFacingMode === 'user') {
        // mirror camera horizontally
        ctx.translate(targetWidth, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(this.videoElement, 0, 0, targetWidth, targetHeight);
      ctx.restore();
    } else if (this.currentMode === 'video' && this.videoElement && !this.videoElement.paused && this.videoElement.readyState >= 2) {
      ctx.drawImage(this.videoElement, 0, 0, targetWidth, targetHeight);
    } else if (this.currentMode === 'image' && this.imageLoaded && this.imageElement) {
      ctx.drawImage(this.imageElement, 0, 0, targetWidth, targetHeight);
    } else {
      // Procedural synthesis feed
      this.renderProcedural(ctx, targetWidth, targetHeight, this.proceduralTime);
    }

    const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    return {
      width: targetWidth,
      height: targetHeight,
      data: imgData.data
    };
  }

  private renderProcedural(ctx: CanvasRenderingContext2D, width: number, height: number, t: number) {
    const imgData = ctx.createImageData(width, height);
    const d = imgData.data;
    const mode = this.proceduralMode;

    for (let y = 0; y < height; y++) {
      const ny = (y / height) * 2 - 1;
      for (let x = 0; x < width; x++) {
        const nx = (x / width) * 2 - 1;
        const idx = (y * width + x) * 4;
        const dist = Math.sqrt(nx * nx + ny * ny);

        let r = 0, g = 0, b = 0;

        if (mode === 'synthwave_grid') {
          const wave1 = Math.sin(nx * 5 + t * 2) * Math.cos(ny * 5 + t * 1.5);
          const wave2 = Math.sin(dist * 8 - t * 3);
          const val = (wave1 + wave2 + 2) / 4;
          r = Math.floor(Math.sin(val * Math.PI + t * 0.5) * 127 + 128);
          g = Math.floor(Math.cos(val * Math.PI) * 100 + 110);
          b = Math.floor(Math.sin(val * 4 + t) * 80 + 175);
        } else if (mode === 'liquid_plasma') {
          const v1 = Math.sin(nx * 3 + t);
          const v2 = Math.sin(ny * 3 + t * 0.7);
          const v3 = Math.sin((nx + ny) * 2.5 + t * 1.2);
          const v4 = Math.sin(Math.sqrt(nx * nx + ny * ny + 1) * 4 + t * 1.8);
          const val = (v1 + v2 + v3 + v4 + 4) / 8;
          r = Math.floor(Math.sin(val * Math.PI * 2) * 120 + 135);
          g = Math.floor(Math.sin(val * Math.PI * 2 + 2) * 110 + 135);
          b = Math.floor(Math.sin(val * Math.PI * 2 + 4) * 120 + 135);
        } else if (mode === 'audio_spectrum') {
          const bands = Math.sin(dist * 12 - t * 4) * 0.5 + 0.5;
          const angle = Math.atan2(ny, nx);
          const harmonic = Math.sin(angle * 6 + t * 2) * 0.5 + 0.5;
          const val = bands * 0.7 + harmonic * 0.3;
          r = Math.floor(val * 255);
          g = Math.floor(Math.pow(val, 1.5) * 220);
          b = Math.floor((1 - val) * 180 + 75);
        } else {
          // digital tunnel
          const angle = Math.atan2(ny, nx);
          const spiral = Math.sin(angle * 4 + Math.log(dist + 0.05) * 6 - t * 3);
          const val = (spiral + 1) / 2;
          r = Math.floor(val * 140 + (1 - dist) * 115);
          g = Math.floor(Math.sin(val * Math.PI + t) * 127 + 128);
          b = Math.floor(val * 255);
        }

        d[idx] = Math.max(0, Math.min(255, r));
        d[idx + 1] = Math.max(0, Math.min(255, g));
        d[idx + 2] = Math.max(0, Math.min(255, b));
        d[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  public dispose() {
    this.stopCamera();
    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement.src = '';
      this.videoElement = null;
    }
  }
}
