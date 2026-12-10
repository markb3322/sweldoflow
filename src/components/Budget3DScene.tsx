import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { formatPeso } from '../utils/payrollEngine';

interface Budget3DSceneProps {
  quincenasIncome: number;
  katapusanIncome: number;
  totalExpenses: number;
  totalSavings: number;
  remainingSpending: number;
}

interface PillarSpec {
  id: string;
  label: string;
  value: number;
  x: number;
  color: number;
  accent: number;
}

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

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

function createStageGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export const Budget3DScene: React.FC<Budget3DSceneProps> = ({
  quincenasIncome,
  katapusanIncome,
  totalExpenses,
  totalSavings,
  remainingSpending,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<'overview' | 'paydays' | 'savings'>('overview');
  const [hoveredInfo, setHoveredInfo] = useState<{ label: string; value: number } | null>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const valuesRef = useRef({
    quincenasIncome,
    katapusanIncome,
    totalExpenses,
    totalSavings,
    remainingSpending,
  });
  const presetRef = useRef(preset);
  const requestRenderRef = useRef<() => void>(() => {});
  const cameraTransitionRef = useRef(false);

  useEffect(() => {
    valuesRef.current = {
      quincenasIncome,
      katapusanIncome,
      totalExpenses,
      totalSavings,
      remainingSpending,
    };
    requestRenderRef.current();
  }, [quincenasIncome, katapusanIncome, totalExpenses, totalSavings, remainingSpending]);

  useEffect(() => {
    presetRef.current = preset;
    cameraTransitionRef.current = true;
    requestRenderRef.current();
  }, [preset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1628);
    scene.fog = new THREE.Fog(0x0b1628, 12, 26);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 4.4, 8.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.target.set(0, 1.3, 0);

    controls.addEventListener('start', () => {
      cameraTransitionRef.current = false;
    });

    // Studio Lighting Rig (Warm key + Cool fill + Rim)
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.2);
    keyLight.position.set(5, 9, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Architectural Stage Base (composite plinth)
    const stageGroup = new THREE.Group();
    const gridTex = createStageGridTexture();
    gridTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const deckGeo = new THREE.BoxGeometry(8.8, 0.24, 3.6);
    const deckMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.48,
      metalness: 0.35,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.y = -0.12;
    deckMesh.receiveShadow = true;
    stageGroup.add(deckMesh);

    const trimGeo = new THREE.BoxGeometry(9.0, 0.08, 3.8);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.22,
      metalness: 0.85,
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = -0.24;
    stageGroup.add(trimMesh);
    scene.add(stageGroup);

    // 5 Composite 3D Budget Pillars
    const pillarConfigs: Omit<PillarSpec, 'value'>[] = [
      { id: 'quincenas', label: 'Quincenas (15th)', x: -3.0, color: 0x0ea5e9, accent: 0xbae6fd },
      { id: 'katapusan', label: 'Katapusan (30th)', x: -1.5, color: 0x2563eb, accent: 0x93c5fd },
      { id: 'expenses', label: 'Monthly Expenses', x: 0.0, color: 0xf97316, accent: 0xfed7aa },
      { id: 'savings', label: 'Target Savings', x: 1.5, color: 0x10b981, accent: 0xa7f3d0 },
      { id: 'spending', label: 'Spending Balance', x: 3.0, color: 0x38bdf8, accent: 0xe0f2fe },
    ];

    const pillarNodes: {
      id: string;
      label: string;
      group: THREE.Group;
      coreMesh: THREE.Mesh;
      capGroup: THREE.Group;
      currentScaleY: number;
      hitProxy: THREE.Mesh;
    }[] = [];

    const clickables: THREE.Object3D[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [deckGeo, trimGeo];
    const disposableMats: THREE.Material[] = [deckMat, trimMat];

    pillarConfigs.forEach((cfg) => {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, 0);

      // Part 1: Brushed dark navy base pedestal
      const pedestalGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.16, 28);
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.3,
        metalness: 0.8,
      });
      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestal.position.y = 0.08;
      pedestal.receiveShadow = true;
      pedestal.castShadow = true;
      group.add(pedestal);

      // Part 2: Metallic collar ring
      const ringGeo = new THREE.TorusGeometry(0.43, 0.035, 12, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: cfg.accent,
        roughness: 0.2,
        metalness: 0.9,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.16;
      group.add(ring);

      // Part 3: Dynamic scaled value column (pivot at bottom)
      const coreGeo = new THREE.CylinderGeometry(0.36, 0.38, 1, 28);
      coreGeo.translate(0, 0.5, 0);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        roughness: 0.22,
        metalness: 0.28,
        clearcoat: 0.9,
        clearcoatRoughness: 0.15,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.y = 0.16;
      coreMesh.castShadow = true;
      coreMesh.receiveShadow = true;
      group.add(coreMesh);

      // Part 4: Floating crown cap + metallic coin disc
      const capGroup = new THREE.Group();
      const capGeo = new THREE.CylinderGeometry(0.4, 0.36, 0.09, 28);
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.18,
        metalness: 0.85,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capGroup.add(capMesh);

      const coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 24);
      const coinMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.2,
        metalness: 0.95,
      });
      const coinMesh = new THREE.Mesh(coinGeo, coinMat);
      coinMesh.position.y = 0.085;
      capGroup.add(coinMesh);
      capGroup.position.y = 1.2;
      group.add(capGroup);

      // Invisible simplified raycast hit proxy
      const hitGeo = new THREE.BoxGeometry(1.0, 3.6, 1.0);
      hitGeo.translate(0, 1.8, 0);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.layers.set(1);
      hitProxy.userData = { id: cfg.id, label: cfg.label };
      group.add(hitProxy);
      clickables.push(hitProxy);

      disposableGeos.push(pedestalGeo, ringGeo, coreGeo, capGeo, coinGeo, hitGeo);
      disposableMats.push(pedestalMat, ringMat, coreMat, capMat, coinMat, hitMat);

      scene.add(group);
      pillarNodes.push({
        id: cfg.id,
        label: cfg.label,
        group,
        coreMesh,
        capGroup,
        currentScaleY: 0.4,
        hitProxy,
      });
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastRaycast = 0;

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

        const v = valuesRef.current;
        const maxVal = Math.max(
          v.quincenasIncome,
          v.katapusanIncome,
          v.totalExpenses,
          v.totalSavings,
          v.remainingSpending,
          1000
        );

        const valueMap: Record<string, number> = {
          quincenas: v.quincenasIncome,
          katapusan: v.katapusanIncome,
          expenses: v.totalExpenses,
          savings: v.totalSavings,
          spending: Math.max(0, v.remainingSpending),
        };

        let stillMoving = false;

        pillarNodes.forEach((node) => {
          const val = valueMap[node.id] ?? 0;
          const targetH = Math.max(0.22, (val / maxVal) * 2.8);
          node.currentScaleY = THREE.MathUtils.damp(
            node.currentScaleY,
            targetH,
            7,
            dt || 0.016
          );
          if (Math.abs(node.currentScaleY - targetH) > 0.005) {
            stillMoving = true;
          }
          node.coreMesh.scale.y = node.currentScaleY;
          node.capGroup.position.y = 0.16 + node.currentScaleY + 0.06;
        });

        if (cameraTransitionRef.current) {
          const p = presetRef.current;
          if (p === 'overview') {
            _targetPos.set(0, 4.4, 8.8);
            _targetLook.set(0, 1.3, 0);
          } else if (p === 'paydays') {
            _targetPos.set(-2.2, 3.3, 6.4);
            _targetLook.set(-2.0, 1.2, 0);
          } else {
            _targetPos.set(2.4, 3.2, 6.4);
            _targetLook.set(2.1, 1.2, 0);
          }
          const alpha = 1 - Math.exp(-5 * (dt || 0.016));
          camera.position.lerp(_targetPos, alpha);
          controls.target.lerp(_targetLook, alpha);
          if (
            camera.position.distanceTo(_targetPos) < 0.03 &&
            controls.target.distanceTo(_targetLook) < 0.03
          ) {
            cameraTransitionRef.current = false;
          } else {
            stillMoving = true;
          }
        }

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

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycast < 50) return;
      lastRaycast = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.id as string;
        const hitLabel = hits[0].object.userData.label as string;
        const v = valuesRef.current;
        const valLookup: Record<string, number> = {
          quincenas: v.quincenasIncome,
          katapusan: v.katapusanIncome,
          expenses: v.totalExpenses,
          savings: v.totalSavings,
          spending: v.remainingSpending,
        };
        setHoveredInfo({ label: hitLabel, value: valLookup[hitId] ?? 0 });
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredInfo(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Initial render
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      gridTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const legendItems = [
    { label: 'Quincenas (15th)', value: quincenasIncome, dot: 'bg-sky-500' },
    { label: 'Katapusan (30th)', value: katapusanIncome, dot: 'bg-blue-600' },
    { label: 'Expenses', value: totalExpenses, dot: 'bg-orange-500' },
    { label: 'Savings & Reserve', value: totalSavings, dot: 'bg-emerald-500' },
    { label: 'Remaining', value: remainingSpending, dot: 'bg-sky-300' },
  ];

  return (
    <div className="rounded-2xl overflow-hidden border border-sky-200/70 bg-[#0b1628] shadow-sm">
      <div className="relative w-full h-[320px] sm:h-[370px]">
        <div ref={mountRef} className="w-full h-full" />

        {/* Non-overlapping Top Overlay Row */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2">
          <div className="px-2.5 py-1.5 rounded-lg bg-[#0f172a]/90 border border-sky-400/25 text-[11px] sm:text-xs text-sky-100 max-w-full">
            <span className="font-semibold text-white">3D Budget Towers</span>
            <span className="hidden sm:inline mx-1.5 text-sky-400">·</span>
            <span className="hidden sm:inline text-sky-200">
              Drag to orbit · Hover pillars
            </span>
          </div>

          {hoveredInfo && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#0f172a]/95 border border-sky-400/40 text-[11px] sm:text-xs text-white shrink-0">
              <span className="text-sky-300 mr-1.5">{hoveredInfo.label}:</span>
              <span className="font-mono font-semibold">
                {formatPeso(hoveredInfo.value)}
              </span>
            </div>
          )}
        </div>

        {/* Collapsible Bottom Dock */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="px-2.5 py-1 rounded-md bg-[#0f172a]/90 border border-sky-400/30 text-[11px] font-medium text-sky-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {controlsCollapsed ? 'Show Camera Controls' : 'Hide Controls'}
          </button>

          {!controlsCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-[#0f172a]/92 border border-sky-400/30 max-w-full">
              {(
                [
                  ['overview', 'Overview'],
                  ['paydays', 'Payday Focus'],
                  ['savings', 'Savings Focus'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreset(key)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    preset === key
                      ? 'bg-sky-500 text-white'
                      : 'text-sky-200 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Clear Readable Pillar Legend Strip (outside canvas so labels never cover bars) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 px-4 py-3 bg-[#0f172a] border-t border-sky-400/20 text-xs">
        {legendItems.map((item) => (
          <div key={item.label} className="min-w-0 flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.dot}`} />
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400 truncate">
                {item.label}
              </span>
              <span className="block font-mono font-semibold text-white text-xs truncate">
                {formatPeso(item.value)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
