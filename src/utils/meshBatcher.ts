import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges all static single-material THREE.Mesh descendants of `rootGroup` into
 * one batched Mesh per unique Material reference, collapsing hundreds of draw calls
 * (e.g. Machiya houses, shops, display racks) into ~6–10 draw calls with zero visual change.
 *
 * Returns the newly created merged BufferGeometries (for caller disposal tracking).
 */
export function batchStaticGroupByMaterial(
  rootGroup: THREE.Object3D,
  disposeOriginalGeometries = false
): THREE.BufferGeometry[] {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const relMat = new THREE.Matrix4();

  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const sourceMeshes: THREE.Mesh[] = [];
  const originalGeos = new Set<THREE.BufferGeometry>();

  rootGroup.traverse((obj) => {
    if (obj === rootGroup) return;
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.geometry || !obj.visible) return;

    const mat = obj.material;
    const srcGeo = obj.geometry;
    if (!srcGeo.attributes.position) return;

    // Clone & normalize to non-indexed with position + normal + uv so all bucket members merge cleanly
    const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const vertCount = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
    }

    // Strip non-standard attributes so every geometry in the material bucket matches exactly
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }
    g.morphAttributes = {};

    relMat.multiplyMatrices(invRoot, obj.matrixWorld);
    g.applyMatrix4(relMat);

    let list = buckets.get(mat);
    if (!list) {
      list = [];
      buckets.set(mat, list);
    }
    list.push(g);
    sourceMeshes.push(obj);
    if (disposeOriginalGeometries) {
      originalGeos.add(srcGeo);
    }
  });

  if (sourceMeshes.length === 0) return [];

  // Remove source meshes from their parents
  for (let i = 0; i < sourceMeshes.length; i++) {
    const m = sourceMeshes[i];
    if (m.parent) {
      m.parent.remove(m);
    }
  }

  // Prune empty non-root intermediate Groups left behind
  const pruneEmptyGroups = (node: THREE.Object3D) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      pruneEmptyGroups(child);
      if (child.type === 'Group' && child.children.length === 0) {
        node.remove(child);
      }
    }
  };
  pruneEmptyGroups(rootGroup);

  const mergedGeos: THREE.BufferGeometry[] = [];
  buckets.forEach((geos, mat) => {
    const merged = mergeGeometries(geos, false);
    for (let i = 0; i < geos.length; i++) {
      geos[i].dispose();
    }
    if (!merged) return;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const batchedMesh = new THREE.Mesh(merged, mat);
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    rootGroup.add(batchedMesh);
    mergedGeos.push(merged);
  });

  if (disposeOriginalGeometries) {
    originalGeos.forEach((g) => g.dispose());
  }

  rootGroup.updateMatrix();
  rootGroup.matrixAutoUpdate = false;
  return mergedGeos;
}
