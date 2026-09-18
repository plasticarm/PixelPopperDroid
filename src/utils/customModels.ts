import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { CustomModelMeta } from '../types';

// In-memory cache of conformed THREE.BufferGeometry
const geometryCache = new Map<string, THREE.BufferGeometry>();

const DB_NAME = 'pixel_popper_models_db';
const STORE_NAME = 'custom_models';
const DB_VERSION = 1;

interface StoredModelRecord {
  id: string;
  name: string;
  format: 'obj' | 'fbx';
  rawData: string; // base64 string or plain text
  vertexCount: number;
  timestamp: number;
  sizeBytes: number;
}

function openModelsDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Conforms a 3D model root object into a single, clean BufferGeometry centered at origin
 * and scaled to fit exactly within a 0.9 x 0.9 x 0.9 cubic unit cell.
 */
function conformObjectToUnitGeometry(root: THREE.Object3D): THREE.BufferGeometry {
  const geometries: THREE.BufferGeometry[] = [];

  root.updateMatrixWorld(true);

  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        const cloned = mesh.geometry.clone();
        // Apply local transform to geometry vertices
        cloned.applyMatrix4(mesh.matrixWorld);

        // Ensure positions and normals exist
        if (!cloned.attributes.normal) {
          cloned.computeVertexNormals();
        }

        // Convert to non-indexed for seamless merging
        const nonIndexed = cloned.toNonIndexed();
        geometries.push(nonIndexed);
      }
    }
  });

  let merged: THREE.BufferGeometry;
  if (geometries.length === 0) {
    // Fallback cube if no mesh found
    merged = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  } else if (geometries.length === 1) {
    merged = geometries[0];
  } else {
    const res = BufferGeometryUtils.mergeGeometries(geometries, false);
    merged = res || geometries[0];
  }

  // 1. Center geometry at origin (0, 0, 0)
  merged.center();

  // 2. Compute bounding box and uniformly scale into 0.9 unit square primitive
  merged.computeBoundingBox();
  const box = merged.boundingBox;
  if (box) {
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 0.0001) {
      const targetSize = 0.9;
      const factor = targetSize / maxDim;
      merged.scale(factor, factor, factor);
    }
  }

  // 3. Recalculate normals and bounding sphere for optimal rendering
  merged.computeVertexNormals();
  merged.computeBoundingSphere();

  return merged;
}

/**
 * Parses raw file data (OBJ text or FBX arrayBuffer) into a conformed unit BufferGeometry.
 */
export function parseModelData(
  rawData: string | ArrayBuffer,
  format: 'obj' | 'fbx'
): THREE.BufferGeometry {
  if (format === 'obj') {
    const text = typeof rawData === 'string' ? rawData : new TextDecoder().decode(rawData);
    const loader = new OBJLoader();
    const group = loader.parse(text);
    return conformObjectToUnitGeometry(group);
  } else {
    let buffer: ArrayBuffer;
    if (typeof rawData === 'string') {
      // Base64 string to ArrayBuffer
      const binary = atob(rawData);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      buffer = bytes.buffer;
    } else {
      buffer = rawData;
    }
    const loader = new FBXLoader();
    const group = loader.parse(buffer, '');
    return conformObjectToUnitGeometry(group);
  }
}

/**
 * Imports an OBJ or FBX file, scales it to a square primitive, caches it, and persists it.
 */
export async function importCustomModel(
  file: File
): Promise<{ meta: CustomModelMeta; geometry: THREE.BufferGeometry }> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const format: 'obj' | 'fbx' = extension === 'fbx' ? 'fbx' : 'obj';

  let rawData: string;
  let geometry: THREE.BufferGeometry;

  if (format === 'obj') {
    const text = await file.text();
    rawData = text;
    geometry = parseModelData(text, 'obj');
  } else {
    const buffer = await file.arrayBuffer();
    // Convert buffer to base64 for storage
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunkSize)));
    }
    rawData = btoa(binary);
    geometry = parseModelData(buffer, 'fbx');
  }

  const id = `model_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const vertexCount = geometry.attributes.position ? geometry.attributes.position.count : 0;

  const meta: CustomModelMeta = {
    id,
    name: file.name.replace(/\.[^/.]+$/, ''),
    format,
    vertexCount,
    timestamp: Date.now(),
    sizeBytes: file.size,
    fileSize: file.size
  };

  // Cache in memory
  geometryCache.set(id, geometry);

  // Persist in IndexedDB
  try {
    const db = await openModelsDB();
    const record: StoredModelRecord = {
      id,
      name: meta.name,
      format: meta.format,
      rawData,
      vertexCount,
      timestamp: meta.timestamp,
      sizeBytes: meta.sizeBytes
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to persist custom model in IndexedDB:', err);
  }

  return { meta, geometry };
}

/**
 * Retrieves all stored model metadata and pre-loads their conformed geometries into cache.
 */
export async function loadCachedCustomModels(): Promise<CustomModelMeta[]> {
  try {
    const db = await openModelsDB();
    const records = await new Promise<StoredModelRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredModelRecord[]) || []);
      req.onerror = () => reject(req.error);
    });

    const metas: CustomModelMeta[] = [];
    for (const rec of records) {
      metas.push({
        id: rec.id,
        name: rec.name,
        format: rec.format,
        vertexCount: rec.vertexCount,
        timestamp: rec.timestamp,
        sizeBytes: rec.sizeBytes,
        fileSize: rec.sizeBytes
      });

      // Populate geometry cache if not present
      if (!geometryCache.has(rec.id)) {
        try {
          const geo = parseModelData(rec.rawData, rec.format);
          geometryCache.set(rec.id, geo);
        } catch (parseErr) {
          console.error(`Failed to re-parse cached model ${rec.name}:`, parseErr);
        }
      }
    }

    metas.sort((a, b) => b.timestamp - a.timestamp);
    return metas;
  } catch (err) {
    console.warn('Failed to load custom models from DB:', err);
    return [];
  }
}

/**
 * Gets the conformed geometry for a cached model ID.
 */
export function getCustomModelGeometry(id?: string): THREE.BufferGeometry | null {
  if (!id) return null;
  return geometryCache.get(id) || null;
}

/**
 * Deletes a custom model from cache and storage.
 */
export async function deleteCustomModel(id: string): Promise<void> {
  geometryCache.delete(id);
  try {
    const db = await openModelsDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to delete custom model from DB:', err);
  }
}

// Alias for semantic clarity
export const importAndConformModelFile = importCustomModel;

