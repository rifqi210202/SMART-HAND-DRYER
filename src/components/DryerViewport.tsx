import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { AirflowVisualizer } from '../three/airflowEffect';
import { buildKrisbowHandDryer, DryerRig } from '../three/dryerGeometry';
import { exportDryerToGLB, ExportResult } from '../three/glbExporter';
import {
  createContactShadowTexture,
  LCD_TOUCH_REGIONS,
  LCDDisplayController,
} from '../three/textures';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  DryerState,
  LightingPresetId,
  TouchButtonId,
} from '../types/dryer';

export interface DryerViewportHandle {
  exportGLB: () => Promise<ExportResult>;
  goToCameraPreset: (presetId: CameraPresetId) => void;
}

interface DryerViewportProps {
  state: DryerState;
  onTouchLcdButton: (button: Exclude<TouchButtonId, null>) => void;
  onToggleLed: () => void;
  onTriggerSensor: () => void;
  onToggleTray: () => void;
  onToggleFilter: () => void;
  onStateTick: (dt: number) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _ledOnColor = new THREE.Color(0x60a5fa);
const _ledOnEmissive = new THREE.Color(0x2563eb);
const _ledOffColor = new THREE.Color(0x263244);
const _ledOffEmissive = new THREE.Color(0x000000);
const _lensOnColor = new THREE.Color(0x3b82f6);
const _lensOffColor = new THREE.Color(0x1f2937);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface LightingConfig {
  bg: number;
  floorColor: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  fillColor: number;
  fillIntensity: number;
  exposure: number;
}

const LIGHTING_PRESETS: Record<LightingPresetId, LightingConfig> = {
  bright: {
    bg: 0xeceff3,
    floorColor: 0xe6eaf0,
    keyColor: 0xfff8ef,
    keyIntensity: 1.55,
    hemiSky: 0xe8f1fc,
    hemiGround: 0xd7dbe0,
    hemiIntensity: 0.72,
    rimColor: 0xdbeafe,
    rimIntensity: 0.9,
    fillColor: 0xf1f5f9,
    fillIntensity: 0.52,
    exposure: 1.08,
  },
  dramatic: {
    bg: 0x11151d,
    floorColor: 0x161b25,
    keyColor: 0xfff5e8,
    keyIntensity: 1.4,
    hemiSky: 0x3b4d6b,
    hemiGround: 0x141820,
    hemiIntensity: 0.42,
    rimColor: 0x60a5fa,
    rimIntensity: 1.35,
    fillColor: 0x94a3b8,
    fillIntensity: 0.3,
    exposure: 1.06,
  },
  warm: {
    bg: 0xe8e2d8,
    floorColor: 0xdfd8cc,
    keyColor: 0xffebd2,
    keyIntensity: 1.65,
    hemiSky: 0xfff4e6,
    hemiGround: 0xc8bfb0,
    hemiIntensity: 0.65,
    rimColor: 0xfde68a,
    rimIntensity: 0.75,
    fillColor: 0xf3ece2,
    fillIntensity: 0.45,
    exposure: 1.06,
  },
};

export const DryerViewport = forwardRef<DryerViewportHandle, DryerViewportProps>(
  function DryerViewport(
    {
      state,
      onTouchLcdButton,
      onToggleLed,
      onTriggerSensor,
      onToggleTray,
      onToggleFilter,
      onStateTick,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [hoverHint, setHoverHint] = useState<string | null>(null);

    // Mutable refs so React state updates never recreate the WebGL context
    const stateRef = useRef<DryerState>(state);
    stateRef.current = state;

    const callbacksRef = useRef({
      onTouchLcdButton,
      onToggleLed,
      onTriggerSensor,
      onToggleTray,
      onToggleFilter,
      onStateTick,
    });
    callbacksRef.current = {
      onTouchLcdButton,
      onToggleLed,
      onTriggerSensor,
      onToggleTray,
      onToggleFilter,
      onStateTick,
    };

    const rigRef = useRef<DryerRig | null>(null);
    const cameraTransitionRef = useRef<{
      active: boolean;
      position: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      position: new THREE.Vector3(-0.46, 0.44, 0.78),
      target: new THREE.Vector3(0, 0.34, 0.02),
    });
    const requestRenderRef = useRef<() => void>(() => {});
    const applyLightingRef = useRef<(preset: LightingPresetId) => void>(() => {});

    useImperativeHandle(ref, () => ({
      exportGLB: async () => {
        if (!rigRef.current) {
          throw new Error('Model 3D belum siap diekspor.');
        }
        return exportDryerToGLB(rigRef.current.root);
      },
      goToCameraPreset: (presetId: CameraPresetId) => {
        const cfg = CAMERA_PRESETS.find((p) => p.id === presetId);
        if (!cfg) return;
        cameraTransitionRef.current.position.set(...cfg.position);
        cameraTransitionRef.current.target.set(...cfg.target);
        cameraTransitionRef.current.active = true;
        requestRenderRef.current();
      },
    }));

    // Trigger re-render & lighting update whenever state changes
    useEffect(() => {
      applyLightingRef.current(state.lightingPreset);
      requestRenderRef.current();
    }, [state]);

    // Mount Three.js scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRenderRef.current();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener(
        'webglcontextrestored',
        handleContextRestored
      );

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(LIGHTING_PRESETS.bright.bg);
      scene.fog = new THREE.FogExp2(LIGHTING_PRESETS.bright.bg, 0.16);

      // Mandatory procedural RoomEnvironment for photorealistic ABS & glass reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(
        new RoomEnvironment(),
        0.04
      ).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      // Camera & OrbitControls
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.02, 25);
      camera.position.set(-0.46, 0.44, 0.78);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.34, 0.02);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.28;
      controls.maxDistance = 2.4;
      controls.maxPolarAngle = Math.PI * 0.92;
      controls.minPolarAngle = 0.08;
      controls.enablePan = true;
      controls.panSpeed = 0.6;
      controls.update();

      // Cancel camera preset animation if user manually interacts
      const onControlsStart = () => {
        cameraTransitionRef.current.active = false;
      };
      controls.addEventListener('start', onControlsStart);

      // Balanced 3-Point Studio Lighting Rig
      const hemiLight = new THREE.HemisphereLight(0xe8f1fc, 0xd7dbe0, 0.72);
      hemiLight.position.set(0, 4, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff8ef, 1.55);
      keyLight.position.set(1.2, 2.2, 1.8);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.2;
      keyLight.shadow.camera.far = 6;
      keyLight.shadow.camera.left = -0.6;
      keyLight.shadow.camera.right = 0.6;
      keyLight.shadow.camera.top = 0.9;
      keyLight.shadow.camera.bottom = -0.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.015;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xf1f5f9, 0.52);
      fillLight.position.set(-1.6, 0.9, 1.2);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
      rimLight.position.set(0.5, 1.5, -1.8);
      scene.add(rimLight);

      // Studio Softboxes (RectAreaLight on GPU for elongated glossy specular streaks)
      let rectLightLeft: THREE.RectAreaLight | null = null;
      let rectLightRight: THREE.RectAreaLight | null = null;
      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        rectLightLeft = new THREE.RectAreaLight(0xffffff, 2.4, 0.6, 1.2);
        rectLightLeft.position.set(-1.1, 0.75, 0.85);
        rectLightLeft.lookAt(0, 0.36, 0);
        scene.add(rectLightLeft);

        rectLightRight = new THREE.RectAreaLight(0xf8fafc, 1.6, 0.5, 1.1);
        rectLightRight.position.set(1.15, 0.6, 0.5);
        rectLightRight.lookAt(0, 0.36, 0);
        scene.add(rectLightRight);
      }

      // Grounding studio plinth & radial soft contact shadow (zero floating look!)
      const floorGeo = new THREE.CircleGeometry(6, 64);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: LIGHTING_PRESETS.bright.floorColor,
        roughness: 0.92,
        metalness: 0.0,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = -0.001;
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      const contactShadowTex = createContactShadowTexture();
      const contactShadowGeo = new THREE.PlaneGeometry(0.62, 0.54);
      contactShadowGeo.rotateX(-Math.PI / 2);
      const contactShadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const contactShadowMesh = new THREE.Mesh(
        contactShadowGeo,
        contactShadowMat
      );
      contactShadowMesh.position.set(0, 0.001, 0.0);
      scene.add(contactShadowMesh);

      // Build Krisbow KW18-620 3D Hand Dryer + LCD + Airflow FX
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const lcdController = new LCDDisplayController(maxAnisotropy);
      const dryerRig = buildKrisbowHandDryer(lcdController, maxAnisotropy);
      rigRef.current = dryerRig;
      scene.add(dryerRig.root);

      const airflow = new AirflowVisualizer(48);
      scene.add(airflow.group);

      // Lighting preset updater
      const applyLighting = (presetId: LightingPresetId) => {
        const cfg = LIGHTING_PRESETS[presetId];
        (scene.background as THREE.Color).setHex(cfg.bg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(cfg.bg);
        }
        floorMat.color.setHex(cfg.floorColor);
        keyLight.color.setHex(cfg.keyColor);
        keyLight.intensity = cfg.keyIntensity;
        hemiLight.color.setHex(cfg.hemiSky);
        hemiLight.groundColor.setHex(cfg.hemiGround);
        hemiLight.intensity = cfg.hemiIntensity;
        rimLight.color.setHex(cfg.rimColor);
        rimLight.intensity = cfg.rimIntensity;
        fillLight.color.setHex(cfg.fillColor);
        fillLight.intensity = cfg.fillIntensity;
        renderer.toneMappingExposure = cfg.exposure;
        contactShadowMat.opacity = presetId === 'dramatic' ? 0.8 : 0.55;
        if (rectLightLeft && rectLightRight) {
          rectLightLeft.intensity = presetId === 'dramatic' ? 1.5 : 2.4;
          rectLightRight.intensity = presetId === 'dramatic' ? 1.1 : 1.6;
        }
      };
      applyLightingRef.current = applyLighting;
      applyLighting(stateRef.current.lightingPreset);

      // Pre-warm shaders on GPU
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Interactive Raycasting for LCD touch buttons, LED, Sensor, Tray, HEPA door
      const raycaster = new THREE.Raycaster();
      let hoveredTouchBtn: TouchButtonId = null;
      let pressedTouchBtn: TouchButtonId = null;
      let pressClearTimer = 0;
      let lastHoverCheck = 0;
      let pointerDownPos = { x: 0, y: 0 };

      const getRaycastHit = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, camera);
        const hits = raycaster.intersectObjects(dryerRig.interactiveMeshes, false);
        return hits.length > 0 ? hits[0] : null;
      };

      const resolveLcdButton = (uv?: THREE.Vector2): TouchButtonId => {
        if (!uv) return null;
        for (const region of LCD_TOUCH_REGIONS) {
          if (uv.x >= region.uMin && uv.x <= region.uMax) {
            return region.id;
          }
        }
        return null;
      };

      const onPointerMove = (e: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 45) return;
        lastHoverCheck = now;

        const hit = getRaycastHit(e.clientX, e.clientY);
        if (!hit) {
          if (hoveredTouchBtn !== null) {
            hoveredTouchBtn = null;
            requestRenderRef.current();
          }
          renderer.domElement.style.cursor = 'grab';
          setHoverHint(null);
          return;
        }

        const type = hit.object.userData.interactiveType as string;
        if (type === 'lcd') {
          const btn = resolveLcdButton(hit.uv);
          if (btn !== hoveredTouchBtn) {
            hoveredTouchBtn = btn;
            requestRenderRef.current();
          }
          if (btn) {
            renderer.domElement.style.cursor = 'pointer';
            const labelMap: Record<Exclude<TouchButtonId, null>, string> = {
              power: 'Sentuh Daya (On/Off)',
              led: 'Sentuh Lampu LED (Nyala/Mati)',
              temp: 'Sentuh Ubah Suhu Udara',
              speed: 'Sentuh Ubah Kecepatan Angin',
            };
            setHoverHint(labelMap[btn]);
          } else {
            renderer.domElement.style.cursor = 'grab';
            setHoverHint('Layar LCD Digital — Arahkan ke tombol sentuh kanan');
          }
        } else {
          if (hoveredTouchBtn !== null) {
            hoveredTouchBtn = null;
            requestRenderRef.current();
          }
          renderer.domElement.style.cursor = 'pointer';
          if (type === 'led') setHoverHint('Klik untuk Nyala/Matikan Lampu LED');
          else if (type === 'sensor')
            setHoverHint('Klik rongga tangan untuk aktifkan Sensor IR');
          else if (type === 'tray')
            setHoverHint('Klik untuk Tarik/Tutup Baki Air');
          else if (type === 'filter')
            setHoverHint('Klik untuk Buka/Tutup Filter HEPA');
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };

      const onPointerUp = (e: PointerEvent) => {
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        if (dx * dx + dy * dy > 36) return; // Dragged camera, not a tap

        const hit = getRaycastHit(e.clientX, e.clientY);
        if (!hit) return;

        const type = hit.object.userData.interactiveType as string;
        if (type === 'lcd') {
          const btn = resolveLcdButton(hit.uv);
          if (btn) {
            pressedTouchBtn = btn;
            window.clearTimeout(pressClearTimer);
            pressClearTimer = window.setTimeout(() => {
              pressedTouchBtn = null;
              requestRenderRef.current();
            }, 170);
            callbacksRef.current.onTouchLcdButton(btn);
            requestRenderRef.current();
          }
        } else if (type === 'led') {
          callbacksRef.current.onToggleLed();
        } else if (type === 'sensor') {
          callbacksRef.current.onTriggerSensor();
        } else if (type === 'tray') {
          callbacksRef.current.onToggleTray();
        } else if (type === 'filter') {
          callbacksRef.current.onToggleFilter();
        }
      };

      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // Frame loop with software-WebGL afterDraw pacing + on-demand settling
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;
      let lastTime = performance.now();
      let animPhase = 0;

      // Smooth kinematic states
      let currentTrayZ = 0;
      let currentFilterX = -0.149;
      let currentLedLevel = 1;
      let waterLevelY = 0.014;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const stepSimulation = (dt: number): boolean => {
        const st = stateRef.current;
        animPhase += dt;
        let stillMoving = false;

        // Tick drying timer & thermal ramp in parent state
        if (st.isDrying || Math.abs(st.currentTemp - st.targetTemp) > 0.15) {
          callbacksRef.current.onStateTick(dt);
          stillMoving = true;
        }

        // Camera preset smooth exponential damping
        if (cameraTransitionRef.current.active) {
          _camTargetPos.copy(cameraTransitionRef.current.position);
          _camTargetLook.copy(cameraTransitionRef.current.target);

          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            _camTargetPos.x,
            7,
            dt
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            _camTargetPos.y,
            7,
            dt
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            _camTargetPos.z,
            7,
            dt
          );

          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            _camTargetLook.x,
            7,
            dt
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            _camTargetLook.y,
            7,
            dt
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            _camTargetLook.z,
            7,
            dt
          );

          if (
            camera.position.distanceTo(_camTargetPos) < 0.0025 &&
            controls.target.distanceTo(_camTargetLook) < 0.0025
          ) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            cameraTransitionRef.current.active = false;
          } else {
            stillMoving = true;
          }
        }

        // Drip Water Tray slide damping
        const targetTrayZ = st.trayOpen ? 0.105 : 0;
        currentTrayZ = THREE.MathUtils.damp(currentTrayZ, targetTrayZ, 8, dt);
        dryerRig.dripTrayGroup.position.z = currentTrayZ;
        if (Math.abs(currentTrayZ - targetTrayZ) > 0.0005) stillMoving = true;

        // HEPA side filter door slide damping
        const targetFilterX = st.filterOpen ? -0.215 : -0.149;
        currentFilterX = THREE.MathUtils.damp(
          currentFilterX,
          targetFilterX,
          8,
          dt
        );
        dryerRig.filterDoorGroup.position.x = currentFilterX;
        if (Math.abs(currentFilterX - targetFilterX) > 0.0005) stillMoving = true;

        // Blue LED light bar & real PointLight illumination smooth damping
        const targetLed = st.powerOn && st.ledOn ? 1 : 0;
        currentLedLevel = THREE.MathUtils.damp(currentLedLevel, targetLed, 10, dt);
        if (Math.abs(currentLedLevel - targetLed) > 0.005) stillMoving = true;

        const dryingPulse =
          st.isDrying && currentLedLevel > 0.2
            ? 0.88 + 0.18 * Math.sin(animPhase * 9)
            : 1.0;

        dryerRig.ledSegmentMaterials.forEach((mat, idx) => {
          mat.color.copy(_ledOffColor).lerp(_ledOnColor, currentLedLevel);
          mat.emissive.copy(_ledOffEmissive).lerp(_ledOnEmissive, currentLedLevel);
          const wave =
            st.isDrying && currentLedLevel > 0.2
              ? 0.8 + 0.35 * Math.sin(animPhase * 10 - idx * 0.45)
              : 1.0;
          mat.emissiveIntensity = currentLedLevel * 3.1 * wave;
        });

        dryerRig.ledLensMaterial.color
          .copy(_lensOffColor)
          .lerp(_lensOnColor, currentLedLevel);
        dryerRig.ledLensMaterial.emissiveIntensity =
          currentLedLevel * 0.9 * dryingPulse;
        dryerRig.ledGlowLight.intensity = currentLedLevel * 0.45 * dryingPulse;
        dryerRig.cavityGlowLight.intensity =
          currentLedLevel * (st.isDrying ? 0.5 : 0.26);

        // LCD brightness & IR sensor eye feedback
        dryerRig.lcdMaterial.emissiveIntensity = st.powerOn ? 0.95 : 0.28;
        dryerRig.sensorLedMaterial.emissiveIntensity = !st.powerOn
          ? 0
          : st.isDrying
          ? 2.2
          : 0.45;

        // Subtle water collection animation inside drip tray when drying
        if (st.isDrying && waterLevelY < 0.022) {
          waterLevelY = Math.min(0.022, waterLevelY + dt * 0.00045);
          dryerRig.waterLevelMesh.position.y = waterLevelY;
        }

        // Update dynamic high-DPI LCD canvas texture
        lcdController.update(st, hoveredTouchBtn, pressedTouchBtn, animPhase);

        // Update dual-blade airflow simulation particles
        airflow.update(dt, st.powerOn && st.isDrying, st.windSpeed, st.currentTemp);
        if (st.powerOn && st.isDrying) stillMoving = true;

        controls.update();
        return stillMoving;
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          const keepGoing = stepSimulation(dt);
          renderer.render(scene, camera);

          const finishFrame = () => {
            renderBusy = false;
            if (disposed) return;
            if (keepGoing || renderDirty) {
              requestRender();
            }
          };

          if (isSoftwareGl) {
            afterDraw(finishFrame);
          } else {
            finishFrame();
          }
        });
      };

      requestRenderRef.current = requestRender;
      controls.addEventListener('change', requestRender);

      // Resize observer for crisp full-viewport fit
      const resizeObserver = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      // Initial render
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        window.clearTimeout(pressClearTimer);
        resizeObserver.disconnect();
        controls.removeEventListener('change', requestRender);
        controls.removeEventListener('start', onControlsStart);
        controls.dispose();
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener(
          'webglcontextlost',
          handleContextLost
        );
        renderer.domElement.removeEventListener(
          'webglcontextrestored',
          handleContextRestored
        );

        dryerRig.dispose();
        lcdController.dispose();
        airflow.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        contactShadowGeo.dispose();
        contactShadowMat.dispose();
        contactShadowTex.dispose();
        envTexture.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    return (
      <div className="relative w-full h-full overflow-hidden select-none">
        {/* Isolated empty mount ref for Three.js WebGL canvas */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Subtle interactive raycast hover tooltip (top-center, non-obstructive) */}
        {hoverHint && !contextLost && (
          <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-medium shadow-sm whitespace-nowrap">
            {hoverHint}
          </div>
        )}

        {/* Graceful WebGL Context Loss Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-100 text-slate-800 p-6">
            <div className="max-w-sm text-center space-y-2">
              <p className="text-base font-semibold">Konteks WebGL Terputus</p>
              <p className="text-sm text-slate-600">
                Sedang memulihkan tampilan 3D Krisbow KW18-620. Muat ulang halaman
                jika tampilan tidak kembali otomatis.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
