// Deepseam — inventory icons rendered from the real procedural item models.
// A tiny offscreen renderer draws each model once (three-quarter view, warm key
// light, cool rim) into a transparent PNG data URL, cached by item id.

import * as THREE from 'three';
import { ITEMS } from './data/items.js';
import { buildModel } from './models.js';

const SIZE = 128;
let renderer = null, scene = null, camera = null;
const cache = new Map();

function init() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  scene.add(new THREE.HemisphereLight(0xfff0dd, 0x221810, 1.2));
  const key = new THREE.DirectionalLight(0xffd8a8, 2.6);
  key.position.set(1.5, 2, 1.2);
  const rim = new THREE.DirectionalLight(0x8fb8ff, 1.4);
  rim.position.set(-1.5, 0.6, -1.4);
  scene.add(key, rim);
}

export function iconFor(id) {
  if (cache.has(id)) return cache.get(id);
  if (!renderer) init();
  const def = ITEMS[id];
  const model = buildModel(def ? def.model : null);
  model.rotation.set(0.5, -0.65, 0.15);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()).length();
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);
  scene.add(model);
  camera.position.set(0, 0, size * 1.9);
  camera.lookAt(0, 0, 0);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(model);
  // (Geometry is shared/cached by the model factories, so it is not disposed here.)
  cache.set(id, url);
  return url;
}
