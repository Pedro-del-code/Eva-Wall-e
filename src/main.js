import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import EVE from "./eve-data.js";

// ---------------------------------------------------------------------------
// Tudo abaixo vem do arquivo original (Eve.dae / Eve.mtl, Blender 3.4.1).
// O Blender usa Z para cima; o OBJ exportado já está em Y para cima,
// então câmera e luz foram convertidas: (x, y, z)_blender -> (x, z, -y)_three.
// ---------------------------------------------------------------------------

// ----- decodifica a geometria (base64 -> typed arrays) -----
function base64ParaBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function criarGeometria() {
  const posicoes = new Float32Array(base64ParaBytes(EVE.posicoes).buffer);
  const normais = new Int16Array(base64ParaBytes(EVE.normais).buffer);
  const indices = new Uint32Array(base64ParaBytes(EVE.indices).buffer);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posicoes, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normais, 3, true)); // normalizado (÷32767)
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  EVE.grupos.forEach((g, i) => geo.addGroup(g.start, g.count, i)); // 1 grupo por material
  geo.computeBoundingSphere();
  return geo;
}

// ----- paleta cinza (tons em espaço linear): casca média, tela escura e olhos claros
// só para dar separação e profundidade. Para voltar às cores originais: USAR_CINZA = false.
const USAR_CINZA = true;
const CINZAS = {
  "Material.001": 0.28, // casca da cabeça
  "Material.003": 0.025, // tela do rosto (mais escura)
  Material: 0.6, // olhos (mais claros)
};

// ----- materiais (valores do Eve.mtl; cores em espaço linear, como no Blender) -----
// Ns -> rugosidade (inverso da conversão do exportador do Blender); Ni -> IOR.
// Material.001 tem metallic 0.2152 (Ka do .mtl / "reflectivity" do .dae); os outros 0.
function criarMaterial(nome) {
  const m = EVE.materiais[nome];
  const [r, g, b] = m.Kd;
  const metallic = nome === "Material.001" ? m.Ka[0] : 0;
  return new THREE.MeshPhysicalMaterial({
    name: nome,
    color: USAR_CINZA
      ? new THREE.Color().setRGB(CINZAS[nome], CINZAS[nome], CINZAS[nome], THREE.LinearSRGBColorSpace)
      : new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace),
    roughness: 1 - Math.sqrt(m.Ns / 1000),
    metalness: metallic,
    ior: m.Ni,
    specularIntensity: 1, // equivale ao "Specular 0.5" padrão do Blender
  });
}

// ----- cena -----
const canvas = document.querySelector("#cena");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // aproxima o "Filmic" padrão do Blender
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
// cor de fundo padrão do mundo do Blender (0.0508 linear, cinza escuro)
scene.background = new THREE.Color().setRGB(0.0508, 0.0508, 0.0508, THREE.LinearSRGBColorSpace);

// iluminação ambiente suave (equivale ao "World" do Blender; também dá reflexo ao metal)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

// Eve — modo "só o formato da cabeça": os olhos somem e a tela do rosto recebe o mesmo
// material da casca, formando uma peça lisa. Para ver tudo de novo: SO_FORMATO_DA_CABECA = false.
const SO_FORMATO_DA_CABECA = true;
const materiais = {};
for (const g of EVE.grupos) materiais[g.material] = criarMaterial(g.material);
if (SO_FORMATO_DA_CABECA) {
  materiais["Material"].visible = false; // olhos
  materiais["Material.003"] = materiais["Material.001"]; // tela do rosto = casca
}
const eve = new THREE.Mesh(criarGeometria(), EVE.grupos.map((g) => materiais[g.material]));
eve.castShadow = true;
eve.receiveShadow = true;
scene.add(eve);

// Sol ("Sun", luz direcional, cor branca, energia 1)
// direção até a luz no Blender: (-0.4409956, -0.8068848, 0.3930139) -> three: (x, z, -y)
const sol = new THREE.DirectionalLight(0xffffff, 3);
sol.position.set(-0.4409956, 0.3930139, 0.8068848).multiplyScalar(12.5);
sol.target.position.set(0, 1, 0);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 30 });
scene.add(sol, sol.target);

// Câmera ("Camera"): posição (0, -6.925791, 1.0962) no Blender -> (0, 1.0962, 6.925791),
// olhando horizontalmente para -Z. xfov = 39.59775° (lente de 50 mm, sensor 36 mm).
const XFOV = 39.59775;
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0, 1.0962, 6.925791);

const controles = new OrbitControls(camera, canvas);
controles.target.set(0, 1.0962, 0);
controles.enableDamping = true;
controles.update();

// mantém o campo de visão HORIZONTAL do Blender em qualquer proporção de tela
function ajustarTamanho() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const tanX = Math.tan(THREE.MathUtils.degToRad(XFOV / 2));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanX / camera.aspect));
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", ajustarTamanho);
ajustarTamanho();

renderer.setAnimationLoop(() => {
  controles.update();
  renderer.render(scene, camera);
});

