import * as THREE from 'three';

export interface Export3DResult {
  success: boolean;
  filename: string;
  voxelCount: number;
  vertexCount: number;
  faceCount: number;
  format: 'obj' | 'fbx';
  sizeBytes: number;
}

/**
 * Downloads a text or binary blob directly in the browser.
 */
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Generates an OBJ file with per-vertex RGB colors (v X Y Z R G B).
 * Supported natively by Blender (Import OBJ -> Vertex Colors), ZBrush, Maya, MeshLab.
 */
export function exportToOBJ(
  instancedMesh: THREE.InstancedMesh,
  filename: string = `pixel_popper_snapshot_${Date.now()}.obj`
): Export3DResult {
  const geometry = instancedMesh.geometry;
  const count = instancedMesh.count;

  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const indexAttr = geometry.getIndex();

  if (!posAttr) {
    throw new Error('Mesh geometry does not contain position attributes');
  }

  // Ensure normals exist
  if (!normAttr) {
    geometry.computeVertexNormals();
  }
  const normals = (geometry.getAttribute('normal') as THREE.BufferAttribute) || posAttr;

  const baseVertexCount = posAttr.count;
  const hasIndex = indexAttr !== null;
  const baseTriangleCount = hasIndex ? indexAttr.count / 3 : baseVertexCount / 3;

  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  // Chunks for memory-efficient string building
  const lines: string[] = [];
  lines.push('# Pixel Popper 3D Snapshot Export\n');
  lines.push('# Format: Wavefront OBJ with Extended Vertex Colors (v X Y Z R G B)\n');
  lines.push('# Compatible with Blender, ZBrush, Autodesk Maya, MeshLab, CloudCompare\n');
  lines.push(`mtllib ${filename.replace(/\.obj$/i, '')}.mtl\n`);
  lines.push('o PixelPopperVoxelMesh\n');

  let activeVoxelCount = 0;
  let totalVertexCount = 0;
  let totalFaceCount = 0;

  // Track global 1-based vertex index in OBJ
  let vertexOffset = 1;

  for (let i = 0; i < count; i++) {
    instancedMesh.getMatrixAt(i, matrix);

    // Skip voxels that are scaled down to ~0 (e.g. erased, clipped, hidden)
    const sx = Math.hypot(matrix.elements[0], matrix.elements[1], matrix.elements[2]);
    const sy = Math.hypot(matrix.elements[4], matrix.elements[5], matrix.elements[6]);
    const sz = Math.hypot(matrix.elements[8], matrix.elements[9], matrix.elements[10]);

    if (sx < 0.008 || sy < 0.008 || sz < 0.008) {
      continue;
    }

    instancedMesh.getColorAt(i, color);
    const r = Math.max(0, Math.min(1, color.r));
    const g = Math.max(0, Math.min(1, color.g));
    const b = Math.max(0, Math.min(1, color.b));

    activeVoxelCount++;

    // Write Vertices with per-vertex RGB colors
    for (let v = 0; v < baseVertexCount; v++) {
      vPos.set(posAttr.getX(v), posAttr.getY(v), posAttr.getZ(v));
      vPos.applyMatrix4(matrix);

      lines.push(`v ${vPos.x.toFixed(4)} ${vPos.y.toFixed(4)} ${vPos.z.toFixed(4)} ${r.toFixed(4)} ${g.toFixed(4)} ${b.toFixed(4)}\n`);
    }

    // Write Normals
    for (let v = 0; v < baseVertexCount; v++) {
      vNorm.set(normals.getX(v), normals.getY(v), normals.getZ(v));
      vNorm.transformDirection(matrix);

      lines.push(`vn ${vNorm.x.toFixed(4)} ${vNorm.y.toFixed(4)} ${vNorm.z.toFixed(4)}\n`);
    }

    // Write Faces (triangles)
    if (hasIndex) {
      for (let t = 0; t < baseTriangleCount; t++) {
        const i1 = vertexOffset + indexAttr.getX(t * 3);
        const i2 = vertexOffset + indexAttr.getX(t * 3 + 1);
        const i3 = vertexOffset + indexAttr.getX(t * 3 + 2);
        lines.push(`f ${i1}//${i1} ${i2}//${i2} ${i3}//${i3}\n`);
      }
    } else {
      for (let t = 0; t < baseTriangleCount; t++) {
        const i1 = vertexOffset + t * 3;
        const i2 = vertexOffset + t * 3 + 1;
        const i3 = vertexOffset + t * 3 + 2;
        lines.push(`f ${i1}//${i1} ${i2}//${i2} ${i3}//${i3}\n`);
      }
    }

    vertexOffset += baseVertexCount;
    totalVertexCount += baseVertexCount;
    totalFaceCount += baseTriangleCount;
  }

  // Create and download OBJ
  const objBlob = new Blob(lines, { type: 'model/obj;charset=utf-8' });
  downloadBlob(objBlob, filename);

  // Companion MTL with vertex-color illumination
  const mtlFilename = filename.replace(/\.obj$/i, '.mtl');
  const mtlContent = [
    '# Pixel Popper Voxel Material\n',
    'newmtl VoxelMaterial\n',
    'Ka 0.25 0.25 0.25\n',
    'Kd 0.85 0.85 0.85\n',
    'Ks 0.15 0.15 0.15\n',
    'd 1.0\n',
    'illum 2\n'
  ].join('');
  const mtlBlob = new Blob([mtlContent], { type: 'model/mtl;charset=utf-8' });
  downloadBlob(mtlBlob, mtlFilename);

  return {
    success: true,
    filename,
    voxelCount: activeVoxelCount,
    vertexCount: totalVertexCount,
    faceCount: totalFaceCount,
    format: 'obj',
    sizeBytes: objBlob.size
  };
}

/**
 * Generates an Autodesk FBX ASCII file with vertex colors (LayerElementColor).
 */
export function exportToFBX(
  instancedMesh: THREE.InstancedMesh,
  filename: string = `pixel_popper_snapshot_${Date.now()}.fbx`
): Export3DResult {
  const geometry = instancedMesh.geometry;
  const count = instancedMesh.count;

  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const indexAttr = geometry.getIndex();

  if (!normAttr) {
    geometry.computeVertexNormals();
  }
  const normals = (geometry.getAttribute('normal') as THREE.BufferAttribute) || posAttr;

  const baseVertexCount = posAttr.count;
  const hasIndex = indexAttr !== null;
  const baseTriangleCount = hasIndex ? indexAttr.count / 3 : baseVertexCount / 3;

  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  const vertices: number[] = [];
  const polygonIndices: number[] = [];
  const normalList: number[] = [];
  const colorList: number[] = [];

  let activeVoxelCount = 0;
  let vertexOffset = 0;

  for (let i = 0; i < count; i++) {
    instancedMesh.getMatrixAt(i, matrix);

    const sx = Math.hypot(matrix.elements[0], matrix.elements[1], matrix.elements[2]);
    const sy = Math.hypot(matrix.elements[4], matrix.elements[5], matrix.elements[6]);
    const sz = Math.hypot(matrix.elements[8], matrix.elements[9], matrix.elements[10]);

    if (sx < 0.008 || sy < 0.008 || sz < 0.008) {
      continue;
    }

    instancedMesh.getColorAt(i, color);
    const r = Math.max(0, Math.min(1, color.r));
    const g = Math.max(0, Math.min(1, color.g));
    const b = Math.max(0, Math.min(1, color.b));

    activeVoxelCount++;

    // Add Vertices
    for (let v = 0; v < baseVertexCount; v++) {
      vPos.set(posAttr.getX(v), posAttr.getY(v), posAttr.getZ(v));
      vPos.applyMatrix4(matrix);

      vertices.push(
        Number(vPos.x.toFixed(4)),
        Number(vPos.y.toFixed(4)),
        Number(vPos.z.toFixed(4))
      );
    }

    // Add Faces (FBX PolygonVertexIndex: last index in poly is -index - 1)
    if (hasIndex) {
      for (let t = 0; t < baseTriangleCount; t++) {
        const i1 = vertexOffset + indexAttr.getX(t * 3);
        const i2 = vertexOffset + indexAttr.getX(t * 3 + 1);
        const i3 = vertexOffset + indexAttr.getX(t * 3 + 2);

        polygonIndices.push(i1, i2, -i3 - 1);

        // Normals per polygon vertex
        for (const idx of [indexAttr.getX(t * 3), indexAttr.getX(t * 3 + 1), indexAttr.getX(t * 3 + 2)]) {
          vNorm.set(normals.getX(idx), normals.getY(idx), normals.getZ(idx));
          vNorm.transformDirection(matrix);
          normalList.push(
            Number(vNorm.x.toFixed(4)),
            Number(vNorm.y.toFixed(4)),
            Number(vNorm.z.toFixed(4))
          );
          colorList.push(r, g, b, 1.0);
        }
      }
    } else {
      for (let t = 0; t < baseTriangleCount; t++) {
        const i1 = vertexOffset + t * 3;
        const i2 = vertexOffset + t * 3 + 1;
        const i3 = vertexOffset + t * 3 + 2;

        polygonIndices.push(i1, i2, -i3 - 1);

        for (let k = 0; k < 3; k++) {
          const vIdx = t * 3 + k;
          vNorm.set(normals.getX(vIdx), normals.getY(vIdx), normals.getZ(vIdx));
          vNorm.transformDirection(matrix);
          normalList.push(
            Number(vNorm.x.toFixed(4)),
            Number(vNorm.y.toFixed(4)),
            Number(vNorm.z.toFixed(4))
          );
          colorList.push(r, g, b, 1.0);
        }
      }
    }

    vertexOffset += baseVertexCount;
  }

  const fbxContent = [
    '; FBX 7.4.0 project file\n',
    '; Exported from Pixel Popper 3D Generative Canvas\n',
    'FBXHeaderExtension:  {\n',
    '  FBXHeaderVersion: 1003\n',
    '  FBXVersion: 7400\n',
    '}\n',
    'Definitions:  {\n',
    '  Version: 100\n',
    '  Count: 2\n',
    '  ObjectType: "Model" {\n',
    '    Count: 1\n',
    '  }\n',
    '  ObjectType: "Geometry" {\n',
    '    Count: 1\n',
    '  }\n',
    '}\n',
    'Objects:  {\n',
    '  Geometry: 1000000, "Geometry::PixelPopperMesh", "Mesh" {\n',
    `    Vertices: *${vertices.length} {\n`,
    `      a: ${vertices.join(',')}\n`,
    '    }\n',
    `    PolygonVertexIndex: *${polygonIndices.length} {\n`,
    `      a: ${polygonIndices.join(',')}\n`,
    '    }\n',
    '    LayerElementNormal: 0 {\n',
    '      Version: 101\n',
    '      Name: ""\n',
    '      MappingInformationType: "ByPolygonVertex"\n',
    '      ReferenceInformationType: "Direct"\n',
    `      Normals: *${normalList.length} {\n`,
    `        a: ${normalList.join(',')}\n`,
    '      }\n',
    '    }\n',
    '    LayerElementColor: 0 {\n',
    '      Version: 101\n',
    '      Name: ""\n',
    '      MappingInformationType: "ByPolygonVertex"\n',
    '      ReferenceInformationType: "Direct"\n',
    `      Colors: *${colorList.length} {\n`,
    `        a: ${colorList.map(c => Number(c.toFixed(3))).join(',')}\n`,
    '      }\n',
    '    }\n',
    '    Layer: 0 {\n',
    '      Version: 100\n',
    '      LayerElement:  {\n',
    '        Type: "LayerElementNormal"\n',
    '        TypedIndex: 0\n',
    '      }\n',
    '      LayerElement:  {\n',
    '        Type: "LayerElementColor"\n',
    '        TypedIndex: 0\n',
    '      }\n',
    '    }\n',
    '  }\n',
    '  Model: 2000000, "Model::PixelPopperModel", "Mesh" {\n',
    '    Version: 232\n',
    '    Properties70:  {\n',
    '      P: "InheritType", "enum", "", "",1\n',
    '      P: "DefaultAttributeIndex", "int", "Integer", "",0\n',
    '    }\n',
    '  }\n',
    '}\n',
    'Connections:  {\n',
    '  C: "OO", 2000000, 0\n',
    '  C: "OO", 1000000, 2000000\n',
    '}\n'
  ].join('');

  const fbxBlob = new Blob([fbxContent], { type: 'text/plain;charset=utf-8' });
  downloadBlob(fbxBlob, filename);

  return {
    success: true,
    filename,
    voxelCount: activeVoxelCount,
    vertexCount: vertices.length / 3,
    faceCount: polygonIndices.length / 3,
    format: 'fbx',
    sizeBytes: fbxBlob.size
  };
}
