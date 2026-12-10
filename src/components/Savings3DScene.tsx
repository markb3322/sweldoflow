import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { formatPeso } from '../utils/payrollEngine';

interface Savings3DSceneProps {
  accumulatedSavings: number;
  savingsTarget: number;
  emergencyFund: number;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Savings3DScene: React.FC<Savings3DSceneProps> = ({
  accumulatedSavings,
  savingsTarget,
  emergencyFund,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ratioRef = useRef(0);
  const requestRenderRef = useRef<() => void>(() => {});

  const progressRatio = Math.min(
    1,
    Math.max(0.03, savingsTarget > 0 ? accumulatedSavings / savingsTarget : 0.03)
  );
  const pct =
    savingsTarget > 0
      ? Math.min(100, Math.round((accumulatedSavings / savingsTarget) * 100))
      : 0;

  useEffect(() => {
    ratioRef.current = progressRatio;
    requestRenderRef.current();
  }, [progressRatio]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 420;
    const height = container.clientHeight || 300;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1b33);
    scene.fog = new THREE.Fog(0x0c1b33, 9, 20);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 2.6, 5.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.enablePan = false;
    controls.minDistance = 3.5;
    controls.maxDistance = 8.5;
    controls.target.set(0, 1.25, 0);

    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.1);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rimLight.position.set(-4, 3, -4);
    scene.add(rimLight);

    // Composite 3D Savings Vault Chamber
    const vaultGroup = new THREE.Group();

    const baseGeo = new THREE.CylinderGeometry(1.15, 1.28, 0.28, 40);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.28,
      metalness: 0.85,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.14;
    vaultGroup.add(baseMesh);

    const goldTrimGeo = new THREE.TorusGeometry(1.12, 0.04, 14, 48);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.2,
      metalness: 0.92,
    });
    const goldTrim = new THREE.Mesh(goldTrimGeo, goldMat);
    goldTrim.rotation.x = Math.PI / 2;
    goldTrim.position.y = 0.29;
    vaultGroup.add(goldTrim);

    // Inner dynamic savings fill core (pivot at bottom)
    const coreHeight = 2.2;
    const fillGeo = new THREE.CylinderGeometry(0.84, 0.84, coreHeight, 36);
    fillGeo.translate(0, coreHeight / 2, 0);
    const fillMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.18,
      metalness: 0.15,
      clearcoat: 1.0,
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.position.y = 0.29;
    vaultGroup.add(fillMesh);

    // Emergency fund golden torus halo orbiting the chamber
    const haloGeo = new THREE.TorusGeometry(1.22, 0.045, 14, 48);
    const haloMesh = new THREE.Mesh(haloGeo, goldMat);
    haloMesh.rotation.x = Math.PI / 2.2;
    haloMesh.position.y = 1.4;
    vaultGroup.add(haloMesh);

    // Outer glass containment cylinder (transparent, depthWrite: false)
    const glassGeo = new THREE.CylinderGeometry(0.96, 0.96, coreHeight + 0.1, 40, 1, true);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = 0.29 + (coreHeight + 0.1) / 2;
    glassMesh.renderOrder = 4;
    vaultGroup.add(glassMesh);

    // Top brushed steel crown cap
    const crownGeo = new THREE.CylinderGeometry(1.04, 1.04, 0.16, 40);
    const crownMesh = new THREE.Mesh(crownGeo, baseMat);
    crownMesh.position.y = 0.29 + coreHeight + 0.14;
    vaultGroup.add(crownMesh);

    scene.add(vaultGroup);

    let currentRatio = ratioRef.current;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        const targetRatio = ratioRef.current;
        currentRatio = THREE.MathUtils.damp(currentRatio, targetRatio, 6, dt || 0.016);
        fillMesh.scale.y = Math.max(0.03, currentRatio);
        haloMesh.rotation.z += (dt || 0.016) * 0.45;

        const stillMoving = Math.abs(currentRatio - targetRatio) > 0.003;
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillMoving) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      [baseGeo, goldTrimGeo, fillGeo, haloGeo, glassGeo, crownGeo].forEach((g) =>
        g.dispose()
      );
      [baseMat, goldMat, fillMat, glassMat].forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-[290px] sm:h-[320px] rounded-2xl overflow-hidden border border-sky-200/40 bg-[#0c1b33] shadow-sm">
      <div ref={mountRef} className="w-full h-full" />

      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <div className="px-3 py-1.5 rounded-lg bg-[#0f172a]/90 border border-sky-400/25 text-xs text-sky-100 max-w-full truncate">
          <span className="font-semibold text-white">3D Savings Vault</span>
          <span className="mx-1.5 text-sky-400">·</span>
          <span className="font-mono font-semibold text-sky-300">{pct}% Goal</span>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 rounded-xl bg-[#0f172a]/92 border border-sky-400/25 text-xs">
        <div className="min-w-0">
          <span className="text-sky-300">Saved: </span>
          <span className="font-mono font-semibold text-white">
            {formatPeso(accumulatedSavings)}
          </span>
        </div>
        <div className="min-w-0">
          <span className="text-amber-300">Emergency: </span>
          <span className="font-mono font-semibold text-white">
            {formatPeso(emergencyFund)}
          </span>
        </div>
      </div>
    </div>
  );
};
