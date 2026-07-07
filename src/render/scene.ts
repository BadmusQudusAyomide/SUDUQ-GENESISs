import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { World } from "../sim/world.js";

export interface SceneRig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  labelRenderer: CSS2DRenderer;
  controls: OrbitControls;
}

export function createSceneRig(container: HTMLElement, world: World): SceneRig {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d12);
  scene.fog = new THREE.Fog(0x0b0d12, 14, 26);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(7, 6.5, 8);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.top = "0";
  labelRenderer.domElement.style.left = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  container.appendChild(labelRenderer.domElement);

  const controls = new OrbitControls(camera, labelRenderer.domElement);
  controls.target.set(0, 0.8, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 4;
  controls.maxDistance = 18;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  buildLighting(scene);
  buildRoom(scene, world);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
  });

  return { scene, camera, renderer, labelRenderer, controls };
}

function buildLighting(scene: THREE.Scene): void {
  const hemi = new THREE.HemisphereLight(0x8fb3ff, 0x2a1e14, 0.55);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2d9, 1.15);
  key.position.set(6, 9, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -8;
  key.shadow.camera.right = 8;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -8;
  key.shadow.bias = -0.0015;
  scene.add(key);

  const fill = new THREE.PointLight(0x6ea8ff, 0.4, 20);
  fill.position.set(-5, 3, -3);
  scene.add(fill);
}

function buildRoom(scene: THREE.Scene, world: World): void {
  const { width, depth } = world.floor;
  const wallHeight = 3.2;

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(width, 8, 0x3d4356, 0x23272f);
  grid.position.y = 0.01;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a4152, roughness: 1 });

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(width, wallHeight), wallMat);
  backWall.position.set(0, wallHeight / 2, -depth / 2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(depth, wallHeight), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-width / 2, wallHeight / 2, 0);
  leftWall.receiveShadow = true;
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(depth, wallHeight), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(width / 2, wallHeight / 2, 0);
  rightWall.receiveShadow = true;
  scene.add(rightWall);

  addProp(scene, world.foodSpot, 0xffb454, "counter");
  addProp(scene, world.bedSpot, 0x6ea8ff, "bed");
  addProp(scene, world.workSpot, 0x4fae5a, "desk");
}

function addProp(
  scene: THREE.Scene,
  spot: { x: number; z: number },
  color: number,
  kind: "counter" | "bed" | "desk"
): void {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.6,
    emissive: color,
    emissiveIntensity: 0.12,
  });
  let mesh: THREE.Mesh;
  if (kind === "bed") {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 2), mat);
    mesh.position.set(spot.x, 0.2, spot.z);
  } else if (kind === "desk") {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.8), mat);
    mesh.position.set(spot.x, 0.35, spot.z);
  } else {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.7), mat);
    mesh.position.set(spot.x, 0.45, spot.z);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
