import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Registers fallback support for legacy KHR_materials_pbrSpecularGlossiness
 * (removed in Three.js r152+) so older Sketchfab GLBs render with full vertex colors.
 */
function registerSpecularGlossinessPlugin(loader) {
  loader.register((parser) => ({
    name: 'KHR_materials_pbrSpecularGlossiness',
    getMaterialType: () => THREE.MeshStandardMaterial,
    extendParams: async (materialParams, materialDef) => {
      const ext = materialDef.extensions?.KHR_materials_pbrSpecularGlossiness;
      if (!ext) return;

      const diffuse = ext.diffuseFactor || [1, 1, 1, 1];
      materialParams.color = new THREE.Color().fromArray(diffuse);
      if (diffuse[3] !== undefined && diffuse[3] < 1) {
        materialParams.transparent = true;
        materialParams.opacity = diffuse[3];
      }
      const glossiness = ext.glossinessFactor !== undefined ? ext.glossinessFactor : 0.4;
      materialParams.roughness = THREE.MathUtils.clamp(1.0 - glossiness, 0.25, 0.92);
      materialParams.metalness = 0.05;
    },
  }));
}

export function createConfiguredGLTFLoader() {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  loader.setMeshoptDecoder(MeshoptDecoder);
  registerSpecularGlossinessPlugin(loader);
  return loader;
}

/**
 * Loads a GLB/GLTF animal model, enables vertex colors & shadows,
 * and normalizes it inside a wrapper Group centered at X=0, Z=0 with feet at Y=0.
 */
export async function loadNormalizedAnimal(url, { targetHeight = 1.9, onProgress } = {}) {
  const loader = createConfiguredGLTFLoader();

  const gltf = await new Promise((resolve, reject) => {
    loader.load(
      url,
      resolve,
      (xhr) => {
        if (onProgress) {
          onProgress(xhr.loaded, xhr.total || 0);
        }
      },
      reject
    );
  });

  const raw = gltf.scene;
  raw.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      const hasVertexColors = Boolean(child.geometry?.attributes?.color);
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((mat) => {
        if (!mat) return;
        if (hasVertexColors) mat.vertexColors = true;
        if (mat.roughness !== undefined && mat.roughness < 0.25) mat.roughness = 0.45;
        mat.needsUpdate = true;
      });
    }
  });

  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const scale = size.y > 0 ? targetHeight / size.y : 1;
  raw.scale.setScalar(scale);
  raw.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  const wrapper = new THREE.Group();
  wrapper.add(raw);
  wrapper.updateMatrixWorld(true);

  return {
    group: wrapper,
    animations: gltf.animations || [],
    bounds: new THREE.Box3().setFromObject(wrapper).getSize(new THREE.Vector3()),
  };
}
