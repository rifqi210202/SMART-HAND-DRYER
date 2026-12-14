import * as THREE from 'three';
import {
  createBackSpecTexture,
  createDripTrayTextTexture,
  createFrontBrandTexture,
  createFrontWarningTexture,
  LCDDisplayController,
} from './textures';

export interface DryerRig {
  root: THREE.Group;
  dripTrayGroup: THREE.Group;
  filterDoorGroup: THREE.Group;
  waterLevelMesh: THREE.Mesh;
  lcdMesh: THREE.Mesh;
  lcdMaterial: THREE.MeshPhysicalMaterial;
  ledSegmentMaterials: THREE.MeshStandardMaterial[];
  ledLensMaterial: THREE.MeshPhysicalMaterial;
  ledGlowLight: THREE.PointLight;
  cavityGlowLight: THREE.PointLight;
  sensorLedMaterial: THREE.MeshStandardMaterial;
  interactiveMeshes: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Helper math for front-surface convexity & top-crown arch
 * Ensures decals, LCD, orange nozzle, and shell align seamlessly.
 */
function crownArchY(x: number): number {
  const nx = Math.min(1, Math.abs(x) / 0.15);
  return 0.0085 * (1 - nx * nx);
}

function frontConvexZ(x: number): number {
  const nx = Math.min(1, Math.abs(x) / 0.15);
  return 0.0085 * (1 - nx * nx);
}

/**
 * Computes front surface Z coordinate at a given (x, y) for curved decal placement
 */
function frontSurfaceZAt(x: number, y: number): number {
  // Matches the sculpted front outer profile from Image 4
  const t = THREE.MathUtils.clamp((y - 0.068) / (0.596 - 0.068), 0, 1);
  let baseZ: number;
  if (y >= 0.34) {
    const s = THREE.MathUtils.clamp((y - 0.34) / (0.596 - 0.34), 0, 1);
    // Smooth curve from z=0.088 at y=0.34 up to z=0.114 at y=0.596
    baseZ = 0.088 + (0.114 - 0.088) * Math.pow(s, 1.35);
  } else {
    const s = THREE.MathUtils.clamp((y - 0.068) / (0.34 - 0.068), 0, 1);
    baseZ = 0.083 + (0.088 - 0.083) * s;
  }
  const convexFactor = 0.75 + 0.25 * t;
  return baseZ + frontConvexZ(x) * convexFactor;
}

function createCurvedFrontPatch(
  width: number,
  yBottom: number,
  yTop: number,
  zOffset: number,
  segX = 24,
  segY = 16
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = THREE.MathUtils.lerp(yBottom, yTop, v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      const z = frontSurfaceZAt(x, y) + zOffset;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the curved LCD glass / bezel strip conforming to the sloping upper brow
 */
function createCurvedBrowStrip(
  width: number,
  height: number,
  yCenter: number,
  zCenter: number,
  tiltRad: number,
  bowZ: number,
  archY: number,
  zExtra = 0,
  segX = 32,
  segY = 6
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const ly = (v - 0.5) * height;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      const nx = x / (width * 0.5);
      const curveFactor = 1 - nx * nx;

      // Tilt backward as y rises (facing slightly upward toward user)
      const wy = yCenter + ly * cosT + archY * curveFactor;
      const wz = zCenter - ly * sinT + bowZ * curveFactor + zExtra;

      positions.push(x, wy, wz);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a rounded rectangle THREE.Shape centered at (0, 0)
 */
function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

/**
 * Creates a countersunk stainless Phillips screw head
 */
function createScrewMesh(
  metalMat: THREE.Material,
  slotMat: THREE.Material,
  radius = 0.0052
): THREE.Group {
  const g = new THREE.Group();
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.85, 0.0022, 16),
    metalMat
  );
  head.rotation.x = Math.PI / 2;
  g.add(head);

  const slotA = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.15, radius * 0.24, 0.0014),
    slotMat
  );
  slotA.position.z = 0.001;
  g.add(slotA);

  const slotB = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 0.24, radius * 1.15, 0.0014),
    slotMat
  );
  slotB.position.z = 0.001;
  g.add(slotB);

  return g;
}

/**
 * Builds the complete, highly detailed KRISBOW KW18-620 Jet Hand Dryer 3D assembly
 * matching all 6 reference angles (front, 3/4, side, back, top, bottom).
 */
export function buildKrisbowHandDryer(
  lcdController: LCDDisplayController,
  maxAnisotropy: number
): DryerRig {
  const root = new THREE.Group();
  root.name = 'Krisbow_KW18_620_JetHandDryer';

  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeoms.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // =========================================================================
  // 1. CALIBRATED PBR MATERIAL LIBRARY (distinct roughness/metalness contrast)
  // =========================================================================

  // Glossy ceramic pearl-white ABS exterior shell
  const glossyWhiteAbs = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f4f1,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.82,
      clearcoatRoughness: 0.08,
      reflectivity: 0.85,
      envMapIntensity: 0.95,
    })
  );

  // Matte-satin off-white ABS for rear wall-mount chassis & underside
  const matteWhiteAbs = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe9e9e5,
      roughness: 0.52,
      metalness: 0.0,
      envMapIntensity: 0.65,
    })
  );

  // Subtle gray-pearl ABS for lower rear base module (Image 1 & 4)
  const lowerGrayBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8cacd,
      roughness: 0.48,
      metalness: 0.02,
    })
  );

  // Iconic vibrant safety-orange polymer nozzle trim (Images 2, 3, 4, 6)
  const orangeNozzleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf17629,
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
    })
  );

  // Recessed jet slit & dark trim polymer
  const darkNozzleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4048,
      roughness: 0.42,
      metalness: 0.25,
    })
  );

  // Deep shadow interior for drain aperture & intake mesh backing
  const deepCavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.85,
      metalness: 0.05,
    })
  );

  // Panel seam accent line
  const seamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8bcc2,
      roughness: 0.65,
      metalness: 0.0,
    })
  );

  // Soft rubber feet & corner mounting pads (high roughness contrast >= 0.7)
  const rubberLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb4b8be,
      roughness: 0.86,
      metalness: 0.0,
    })
  );
  const rubberDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c6168,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  // Stainless steel screws
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcdd2d8,
      roughness: 0.22,
      metalness: 0.92,
    })
  );
  const screwSlotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a3f46,
      roughness: 0.7,
      metalness: 0.4,
    })
  );

  // Glossy piano-black glass bezel for LCD & touch bar
  const blackBezelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x141820,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );

  // Dynamic Digital LCD Screen Material
  const lcdMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: lcdController.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: lcdController.texture,
      emissiveIntensity: 0.95,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Translucent smoked polycarbonate Drip Water Tray (GLB-compatible)
  const smokedTrayMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x626770,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const trayBaffleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5058,
      roughness: 0.35,
      metalness: 0.02,
      transparent: true,
      opacity: 0.72,
    })
  );

  // =========================================================================
  // 2. MAIN SCULPTED ABS SHELL (Side Profile Extrusion + 3D Crown/Front Bow)
  // =========================================================================
  const mainBodyGroup = new THREE.Group();
  mainBodyGroup.name = 'MainGlossyBody';
  root.add(mainBodyGroup);

  const sideShape = new THREE.Shape();
  // Traced carefully from Image 4 (Side Profile), u = Z, v = Y
  sideShape.moveTo(-0.095, 0.056);
  // Straight back wall
  sideShape.lineTo(-0.095, 0.658);
  // Top rear crown curving forward to brow
  sideShape.bezierCurveTo(-0.092, 0.678, -0.022, 0.679, 0.014, 0.656);
  // Sloping brow (where LCD sits) down to orange lip overhang
  sideShape.bezierCurveTo(0.026, 0.646, 0.032, 0.625, 0.028, 0.608);
  // Step under orange nozzle into cavity rear wall
  sideShape.bezierCurveTo(0.024, 0.594, 0.012, 0.588, 0.008, 0.574);
  // Rear wall of hand drying U-cavity sweeping smoothly down & slightly back
  sideShape.bezierCurveTo(0.002, 0.530, -0.015, 0.478, -0.016, 0.436);
  // Deep smooth U-basin floor
  sideShape.bezierCurveTo(-0.017, 0.400, 0.018, 0.398, 0.030, 0.432);
  // Inner rear-facing wall of the curved Front Wing rising forward
  sideShape.bezierCurveTo(0.044, 0.476, 0.064, 0.548, 0.080, 0.604);
  // Smooth rounded top crest of the Front Wing
  sideShape.bezierCurveTo(0.088, 0.622, 0.110, 0.620, 0.114, 0.598);
  // Outer Front Panel descending with signature S-curve taper
  sideShape.bezierCurveTo(0.110, 0.515, 0.093, 0.425, 0.088, 0.340);
  sideShape.bezierCurveTo(0.086, 0.230, 0.085, 0.130, 0.083, 0.068);
  // Rounded bottom-front heel meeting base
  sideShape.bezierCurveTo(0.082, 0.056, 0.072, 0.056, 0.058, 0.056);
  sideShape.lineTo(-0.095, 0.056);

  const extrudeDepth = 0.264; // + 2 * 0.018 bevel = 0.300m exact width
  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: extrudeDepth,
      steps: 14,
      curveSegments: 36,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.012,
      bevelSegments: 10,
    })
  );

  // Center extrusion width and align local X->World +Z, local Z->World -X
  bodyGeo.translate(0, 0, -extrudeDepth / 2);
  bodyGeo.rotateY(-Math.PI / 2);

  // Sculpt gentle top-crown arch & smooth front-panel convexity across X
  const posAttr = bodyGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);

    // Subtle upward crown arch near top of unit & wing crest
    if (y > 0.52) {
      const archWeight = THREE.MathUtils.smoothstep(y, 0.52, 0.66);
      y += crownArchY(x) * archWeight;
    }

    // Subtle convex pillowing on the front panel face (z > 0.055)
    if (z > 0.055 && y > 0.055) {
      const frontWeight = THREE.MathUtils.smoothstep(z, 0.055, 0.095);
      const yWeight = 0.75 + 0.25 * THREE.MathUtils.clamp((y - 0.06) / 0.54, 0, 1);
      z += frontConvexZ(x) * frontWeight * yWeight;
    }

    posAttr.setXYZ(i, x, y, z);
  }
  posAttr.needsUpdate = true;
  bodyGeo.computeVertexNormals();

  const bodyMesh = new THREE.Mesh(bodyGeo, glossyWhiteAbs);
  bodyMesh.name = 'OuterABSBodyShell';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  mainBodyGroup.add(bodyMesh);

  // Cavity side water-retention cheeks & center drain well (Image 6 Top View)
  const cavityGroup = new THREE.Group();
  cavityGroup.name = 'DryingCavityDetails';
  root.add(cavityGroup);

  // Recessed central rectangular drain opening at bottom of U-cavity (y=0.417 bevel surface)
  const drainFrameGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.008, 0.038));
  const drainFrame = new THREE.Mesh(drainFrameGeo, matteWhiteAbs);
  drainFrame.position.set(0, 0.416, 0.007);
  cavityGroup.add(drainFrame);

  const drainHoleGeo = trackGeo(new THREE.BoxGeometry(0.040, 0.012, 0.026));
  const drainHole = new THREE.Mesh(drainHoleGeo, deepCavityMat);
  drainHole.position.set(0, 0.417, 0.007);
  cavityGroup.add(drainHole);

  // Subtle side drain retaining lips inside lower U-cavity (left & right edges)
  for (const side of [-1, 1]) {
    const cheekGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.044, 0.054));
    const cheek = new THREE.Mesh(cheekGeo, glossyWhiteAbs);
    cheek.position.set(side * 0.132, 0.436, 0.007);
    cavityGroup.add(cheek);
  }

  // Dual opposing air-jet nozzle slits (rear under orange lip + front inner wing)
  const rearJetSlitGeo = trackGeo(new THREE.BoxGeometry(0.194, 0.008, 0.014));
  const rearJetSlit = new THREE.Mesh(rearJetSlitGeo, darkNozzleMat);
  rearJetSlit.name = 'RearAirJetNozzleSlit';
  rearJetSlit.position.set(0, 0.602, 0.037);
  rearJetSlit.rotation.x = 0.25;
  cavityGroup.add(rearJetSlit);

  const frontJetSlitGeo = trackGeo(new THREE.BoxGeometry(0.190, 0.007, 0.012));
  const frontJetSlit = new THREE.Mesh(frontJetSlitGeo, darkNozzleMat);
  frontJetSlit.name = 'FrontAirJetNozzleSlit';
  frontJetSlit.position.set(0, 0.594, 0.064);
  frontJetSlit.rotation.x = -0.35;
  cavityGroup.add(frontJetSlit);

  // Inner rear cavity pill-shaped IR Optical Sensor bar (clearly seen in Images 2 & 4)
  const sensorShape = roundedRectShape(0.072, 0.016, 0.007);
  const sensorGeo = trackGeo(
    new THREE.ExtrudeGeometry(sensorShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 3,
    })
  );
  const sensorHousing = new THREE.Mesh(sensorGeo, darkNozzleMat);
  sensorHousing.name = 'InfraredHandSensor';
  sensorHousing.position.set(0, 0.532, 0.011);
  sensorHousing.rotation.x = -0.18;
  cavityGroup.add(sensorHousing);

  // Subtle IR emitter eye dot inside sensor pill
  const sensorLedMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.4,
      roughness: 0.2,
    })
  );
  const sensorEye = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 12)),
    sensorLedMaterial
  );
  sensorEye.rotation.x = Math.PI / 2;
  sensorEye.position.set(0, 0.532, 0.0185);
  cavityGroup.add(sensorEye);

  // Invisible raycast target inside hand cavity so clicking the bay triggers drying!
  const cavityHitProxy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.08)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  cavityHitProxy.name = 'HandSensorRaycastZone';
  cavityHitProxy.position.set(0, 0.51, 0.036);
  cavityHitProxy.userData = { interactiveType: 'sensor' };
  cavityGroup.add(cavityHitProxy);
  interactiveMeshes.push(cavityHitProxy);

  // Subtle side horizontal body seam lines (Image 4)
  for (const side of [-1, 1]) {
    const hSeam1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0015, 0.0016, 0.192)),
      seamMat
    );
    hSeam1.position.set(side * 0.1502, 0.365, -0.008);
    mainBodyGroup.add(hSeam1);

    const hSeam2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0015, 0.0015, 0.095)),
      seamMat
    );
    hSeam2.position.set(side * 0.1502, 0.445, -0.056);
    mainBodyGroup.add(hSeam2);

    const vSeam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0016, 0.312, 0.0016)),
      seamMat
    );
    vSeam.position.set(side * 0.1502, 0.208, 0.062);
    mainBodyGroup.add(vSeam);
  }

  // =========================================================================
  // 3. ICONIC CURVED ORANGE AIR-NOZZLE LIP (Images 2, 3, 4, 6)
  // =========================================================================
  const orangePoints: THREE.Vector3[] = [];
  const oSegs = 28;
  for (let i = 0; i <= oSegs; i++) {
    const t = i / oSegs;
    const x = THREE.MathUtils.lerp(-0.122, 0.122, t);
    const nx = x / 0.122;
    const curve = 1 - nx * nx;
    const y = 0.0075 * curve;
    const z = 0.0115 * curve;
    orangePoints.push(new THREE.Vector3(x, y, z));
  }
  const orangeCurve = new THREE.CatmullRomCurve3(orangePoints);
  const orangeGeo = trackGeo(new THREE.TubeGeometry(orangeCurve, 40, 0.0088, 16, false));
  // Flatten cross-section cleanly around local origin before positioning
  orangeGeo.scale(1, 0.72, 1.3);
  const orangeLip = new THREE.Mesh(orangeGeo, orangeNozzleMat);
  orangeLip.name = 'OrangeAirNozzleLip';
  orangeLip.position.set(0, 0.614, 0.039);
  orangeLip.castShadow = true;
  orangeLip.receiveShadow = true;
  root.add(orangeLip);

  // Rounded end-caps for the orange lip
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.0085, 12, 12)),
      orangeNozzleMat
    );
    cap.scale.set(0.8, 0.72, 1.25);
    cap.position.set(side * 0.122, 0.614, 0.039);
    root.add(cap);
  }

  // =========================================================================
  // 4. DIGITAL LCD DISPLAY & CAPACITIVE TOUCH CONTROL BAR (Upper Brow)
  // =========================================================================
  const lcdGroup = new THREE.Group();
  lcdGroup.name = 'DigitalLCDTouchPanel';
  root.add(lcdGroup);

  // Recessed glossy black bezel backing (curved to hug the upper brow cleanly)
  const bezelGeo = trackGeo(
    createCurvedBrowStrip(0.208, 0.048, 0.648, 0.037, 0.42, 0.010, 0.0065, 0.0)
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, blackBezelMat);
  bezelMesh.name = 'LCDBezelFrame';
  lcdGroup.add(bezelMesh);

  // Slight proud black trim lip around LCD glass
  const bezelBackGeo = trackGeo(
    createCurvedBrowStrip(0.214, 0.053, 0.648, 0.0355, 0.42, 0.010, 0.0065, -0.0008)
  );
  const bezelBackMesh = new THREE.Mesh(bezelBackGeo, darkNozzleMat);
  lcdGroup.add(bezelBackMesh);

  // Active high-DPI LCD + Touch Canvas mesh (proud of bezel, zero Z-fight)
  const lcdGeo = trackGeo(
    createCurvedBrowStrip(0.198, 0.042, 0.648, 0.0385, 0.42, 0.010, 0.0065, 0.0014)
  );
  const lcdMesh = new THREE.Mesh(lcdGeo, lcdMaterial);
  lcdMesh.name = 'LCDScreenInteractive';
  lcdMesh.userData = { interactiveType: 'lcd' };
  lcdGroup.add(lcdMesh);
  interactiveMeshes.push(lcdMesh);

  // =========================================================================
  // 5. ARCHED SEGMENTED BLUE LED LIGHT BAR (Images 2, 3, 4, 6 + ON/OFF)
  // =========================================================================
  const ledGroup = new THREE.Group();
  ledGroup.name = 'BlueLEDIndicatorArch';
  root.add(ledGroup);

  // Dark recessed LED trough bezel on top crown crest (y=0.6915)
  const ledBezelGeo = trackGeo(
    createCurvedBrowStrip(0.136, 0.020, 0.6905, -0.026, 1.38, 0.009, 0.0055, 0.0)
  );
  const ledBezel = new THREE.Mesh(ledBezelGeo, darkNozzleMat);
  ledBezel.name = 'LEDArchRecessBezel';
  ledGroup.add(ledBezel);

  // 17 individual glowing LED segments matching Image 6 Top View!
  const ledSegmentMaterials: THREE.MeshStandardMaterial[] = [];
  const segCount = 17;
  const segBoxGeo = trackGeo(new THREE.BoxGeometry(0.0046, 0.0045, 0.009));
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const u = (t - 0.5) * 2; // -1 to 1
    const archFactor = 1 - u * u;
    const x = u * 0.056;
    const y = 0.6902 + 0.0058 * archFactor;
    const z = -0.028 + 0.009 * archFactor;

    const segMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: new THREE.Color(0x2563eb),
        emissiveIntensity: 3.0,
        roughness: 0.25,
        metalness: 0.0,
      })
    );
    ledSegmentMaterials.push(segMat);

    const seg = new THREE.Mesh(segBoxGeo, segMat);
    seg.position.set(x, y, z);
    seg.scale.z = 0.45 + 0.65 * archFactor; // crescent profile tapering at ends!
    seg.rotation.y = -u * 0.22;
    ledGroup.add(seg);
  }

  // Translucent curved blue-tinted optical diffuser lens over LEDs
  const ledLensMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b82f6,
      emissive: new THREE.Color(0x1d4ed8),
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.78,
    })
  );

  const ledLensGeo = trackGeo(
    createCurvedBrowStrip(0.128, 0.015, 0.6928, -0.026, 1.38, 0.009, 0.0058, 0.0014)
  );
  const ledLens = new THREE.Mesh(ledLensGeo, ledLensMaterial);
  ledLens.name = 'BlueLEDOpticalLens';
  ledLens.userData = { interactiveType: 'led' };
  ledGroup.add(ledLens);
  interactiveMeshes.push(ledLens);

  // Real dynamic blue illumination PointLights (toggleable!)
  const ledGlowLight = new THREE.PointLight(0x3b82f6, 0.42, 0.48, 2);
  ledGlowLight.position.set(0, 0.718, -0.014);
  ledGroup.add(ledGlowLight);

  // Subtle interior cavity hygienic blue light under the brow
  const cavityGlowLight = new THREE.PointLight(0x38bdf8, 0.28, 0.34, 2);
  cavityGlowLight.position.set(0, 0.568, 0.044);
  ledGroup.add(cavityGlowLight);

  // =========================================================================
  // 6. FRONT BRANDING & SAFETY INSTRUCTION DECALS (Images 2 & 3)
  // =========================================================================
  const brandTex = createFrontBrandTexture(maxAnisotropy);
  disposableTexs.push(brandTex);
  const brandMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: brandTex,
      transparent: true,
      roughness: 0.22,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const brandPatch = new THREE.Mesh(
    trackGeo(createCurvedFrontPatch(0.245, 0.415, 0.57, 0.0018)),
    brandMat
  );
  brandPatch.name = 'FrontKrisbowBrandDecal';
  mainBodyGroup.add(brandPatch);

  const warnTex = createFrontWarningTexture(maxAnisotropy);
  disposableTexs.push(warnTex);
  const warnMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: warnTex,
      transparent: true,
      roughness: 0.46,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const warnPatch = new THREE.Mesh(
    trackGeo(createCurvedFrontPatch(0.184, 0.092, 0.226, 0.0018)),
    warnMat
  );
  warnPatch.name = 'FrontWarningInstructionDecal';
  mainBodyGroup.add(warnPatch);

  // =========================================================================
  // 7. SIDE D-SHAPED HEPA FILTER DOOR & PLEATED FILTER CARTRIDGE (Images 2 & 4)
  // =========================================================================
  const filterSystemGroup = new THREE.Group();
  filterSystemGroup.name = 'SideHEPAFilterAssembly';
  root.add(filterSystemGroup);

  // Recessed dark chamber inside left upper wall
  const filterChamber = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.035, 0.068, 0.052)),
    deepCavityMat
  );
  filterChamber.position.set(-0.135, 0.568, -0.056);
  filterSystemGroup.add(filterChamber);

  // Removable Filter Door + attached HEPA Cartridge Group
  const filterDoorGroup = new THREE.Group();
  filterDoorGroup.name = 'HEPAFilterDoor';
  filterDoorGroup.position.set(-0.149, 0.568, -0.056);
  filterSystemGroup.add(filterDoorGroup);

  // D-shaped cover plate matching Image 4 (straight back, rounded front)
  const dShape = new THREE.Shape();
  dShape.moveTo(-0.024, -0.036);
  dShape.lineTo(0.006, -0.036);
  dShape.absarc(0.006, 0, 0.036, -Math.PI / 2, Math.PI / 2, false);
  dShape.lineTo(-0.024, 0.036);
  dShape.closePath();

  const dCoverGeo = trackGeo(
    new THREE.ExtrudeGeometry(dShape, {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0012,
      bevelSize: 0.001,
      bevelSegments: 3,
    })
  );
  dCoverGeo.rotateY(-Math.PI / 2);
  const dCoverMesh = new THREE.Mesh(dCoverGeo, glossyWhiteAbs);
  dCoverMesh.position.set(0.0015, 0, 0);
  dCoverMesh.userData = { interactiveType: 'filter' };
  filterDoorGroup.add(dCoverMesh);
  interactiveMeshes.push(dCoverMesh);

  // Subtle dark perimeter outline around D-door
  const dFrameBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.002, 0.074, 0.052)),
    seamMat
  );
  dFrameBack.position.set(0.002, 0, -0.002);
  filterDoorGroup.add(dFrameBack);

  // Pleated HEPA filter cartridge attached behind door (slides out into view!)
  const hepaFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.056, 0.058, 0.042)),
    darkNozzleMat
  );
  hepaFrame.position.set(0.030, 0, 0);
  filterDoorGroup.add(hepaFrame);

  const hepaPleatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const pleatGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.0032, 0.038));
  for (let p = 0; p < 10; p++) {
    const pleat = new THREE.Mesh(pleatGeo, hepaPleatMat);
    pleat.position.set(0.030, -0.022 + p * 0.0048, 0);
    pleat.rotation.z = p % 2 === 0 ? 0.12 : -0.12;
    filterDoorGroup.add(pleat);
  }

  // =========================================================================
  // 8. REAR WALL-MOUNT CHASSIS & STRUCTURAL RIBS (100% Matching Image 1)
  // =========================================================================
  const backGroup = new THREE.Group();
  backGroup.name = 'RearWallMountChassis';
  root.add(backGroup);

  // Recessed rear backplate face flush with outer back bevel (z = -0.107)
  const backPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.278, 0.614, 0.005)),
    matteWhiteAbs
  );
  backPlate.position.set(0, 0.362, -0.107);
  backPlate.receiveShadow = true;
  backGroup.add(backPlate);

  // Two full-height vertical structural molding ribs
  const vRibGeo = trackGeo(new THREE.BoxGeometry(0.0065, 0.568, 0.006));
  for (const sx of [-1, 1]) {
    const vRib = new THREE.Mesh(vRibGeo, matteWhiteAbs);
    vRib.position.set(sx * 0.068, 0.362, -0.1105);
    backGroup.add(vRib);

    // Outer perimeter vertical lip ribs
    const outerRib = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.009, 0.582, 0.007)),
      matteWhiteAbs
    );
    outerRib.position.set(sx * 0.132, 0.362, -0.1105);
    backGroup.add(outerRib);
  }

  // Horizontal stiffening tie ribs (top, keyhole bar, mid-seam, lower crossbars)
  const hRibCoords = [
    { x: 0, y: 0.648, w: 0.258, h: 0.006 },
    { x: 0, y: 0.548, w: 0.246, h: 0.006 },
    { x: 0, y: 0.365, w: 0.258, h: 0.005 },
    { x: -0.075, y: 0.344, w: 0.095, h: 0.0055 },
    { x: 0.075, y: 0.344, w: 0.095, h: 0.0055 },
    { x: 0.075, y: 0.172, w: 0.098, h: 0.0055 },
    { x: -0.075, y: 0.172, w: 0.098, h: 0.0055 },
    { x: 0, y: 0.070, w: 0.256, h: 0.007 },
  ];
  hRibCoords.forEach((r) => {
    const rib = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(r.w, r.h, 0.006)),
      matteWhiteAbs
    );
    rib.position.set(r.x, r.y, -0.1105);
    backGroup.add(rib);
  });

  // 2 Wall-Mount Keyhole Slots with raised collars (Image 1)
  const keyholeOuterGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.019, 0.007, 24));
  keyholeOuterGeo.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const khGroup = new THREE.Group();
    khGroup.position.set(sx * 0.068, 0.548, -0.111);
    const collar = new THREE.Mesh(keyholeOuterGeo, matteWhiteAbs);
    khGroup.add(collar);

    // Keyhole lower circle & upper narrow slot
    const lowerHole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0072, 0.0072, 0.0085, 16)),
      deepCavityMat
    );
    lowerHole.rotation.x = Math.PI / 2;
    lowerHole.position.set(0, -0.0038, -0.0005);
    khGroup.add(lowerHole);

    const upperSlot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0076, 0.013, 0.0085)),
      deepCavityMat
    );
    upperSlot.position.set(0, 0.0045, -0.0005);
    khGroup.add(upperSlot);

    backGroup.add(khGroup);
  }

  // 4 Rear Corner Rubber Mounting Spacers (Image 1)
  const backFootPositions: [number, number][] = [
    [-0.114, 0.594],
    [0.114, 0.594],
    [-0.114, 0.086],
    [0.114, 0.086],
  ];
  const footRingGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.017, 0.008, 24));
  footRingGeo.rotateX(Math.PI / 2);
  const footInnerGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.0095, 20));
  footInnerGeo.rotateX(Math.PI / 2);
  const footCenterGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0105, 16));
  footCenterGeo.rotateX(Math.PI / 2);

  backFootPositions.forEach(([fx, fy]) => {
    const fg = new THREE.Group();
    fg.position.set(fx, fy, -0.111);
    fg.add(new THREE.Mesh(footRingGeo, matteWhiteAbs));
    fg.add(new THREE.Mesh(footInnerGeo, rubberLightMat));
    fg.add(new THREE.Mesh(footCenterGeo, rubberDarkMat));
    backGroup.add(fg);
  });

  // L-shaped Molded Power Cord Channel & 2 Retention Clips (Image 1)
  const cordChannelV = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.016, 0.145, 0.0055)),
    seamMat
  );
  cordChannelV.position.set(0.0, 0.142, -0.1095);
  backGroup.add(cordChannelV);

  const cordChannelH = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.132, 0.016, 0.0055)),
    seamMat
  );
  cordChannelH.position.set(0.068, 0.212, -0.1095);
  backGroup.add(cordChannelH);

  // Two snap-in cable retention clips (Image 1)
  const clip1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.014, 0.028, 0.009)),
    lowerGrayBaseMat
  );
  clip1.position.set(0.056, 0.212, -0.112);
  backGroup.add(clip1);

  const clip2 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.028, 0.014, 0.009)),
    lowerGrayBaseMat
  );
  clip2.position.set(0.0, 0.146, -0.112);
  backGroup.add(clip2);

  // Brushed Silver Specification Nameplate (KRISBOW KW18-620 - Image 1)
  const specTex = createBackSpecTexture(maxAnisotropy);
  disposableTexs.push(specTex);
  const specMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: specTex,
      roughness: 0.34,
      metalness: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const specPlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.078, 0.058)),
    specMat
  );
  specPlate.name = 'BackSpecPlate';
  specPlate.position.set(0, 0.478, -0.1108);
  specPlate.rotation.y = Math.PI; // facing -Z (rear)
  backGroup.add(specPlate);

  // 6 Rear Countersunk Phillips Screws (2 top, 2 middle, 2 bottom base)
  const rearScrewPositions: [number, number, number][] = [
    [-0.102, 0.648, -0.1102],
    [0.102, 0.648, -0.1102],
    [-0.102, 0.415, -0.1102],
    [0.102, 0.415, -0.1102],
    [-0.102, 0.022, -0.108],
    [0.102, 0.022, -0.108],
  ];
  rearScrewPositions.forEach(([sx, sy, sz]) => {
    const screw = createScrewMesh(steelMat, screwSlotMat, 0.0052);
    screw.position.set(sx, sy, sz);
    screw.rotation.y = Math.PI;
    backGroup.add(screw);
  });

  // =========================================================================
  // 9. BOTTOM BASE HOUSING & DUAL AIR-INTAKE LOUVER GRILLES (Image 5)
  // =========================================================================
  const bottomGroup = new THREE.Group();
  bottomGroup.name = 'BottomBaseAndIntakeGrilles';
  root.add(bottomGroup);

  // Rear lower gray base chassis (extends y=0.005 to 0.048, z=-0.106 to 0.012)
  const baseShape = roundedRectShape(0.284, 0.118, 0.014);
  const baseGeo = trackGeo(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 4,
    })
  );
  baseGeo.rotateX(Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, lowerGrayBaseMat);
  baseMesh.name = 'LowerRearBaseModule';
  baseMesh.position.set(0, 0.048, -0.047);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  bottomGroup.add(baseMesh);

  // Underside white-gray inspection face plate (y = 0.004)
  const bottomFace = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.278, 0.004, 0.112)),
    matteWhiteAbs
  );
  bottomFace.position.set(0, 0.005, -0.047);
  bottomGroup.add(bottomFace);

  // Dual Air-Intake Louver Grilles (Left & Right, 2 columns × 14 slats via InstancedMesh!)
  const slatCount = 2 * 2 * 14; // 2 grilles * 2 cols * 14 slats = 56 slats
  const slatGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.0028, 0.0024));
  const slatInstances = new THREE.InstancedMesh(slatGeo, matteWhiteAbs, slatCount);
  slatInstances.name = 'BottomIntakeLouvers';

  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (const side of [-1, 1]) {
    const gx = side * 0.092;
    // Recessed dark filter cavity behind grille
    const backing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.056, 0.005, 0.068)),
      deepCavityMat
    );
    backing.position.set(gx, 0.006, -0.047);
    bottomGroup.add(backing);

    // Outer raised grille bezel
    const rim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.062, 0.0022, 0.074)),
      seamMat
    );
    rim.position.set(gx, 0.0036, -0.047);
    bottomGroup.add(rim);

    // Central vertical mullion divider
    const mullion = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.005, 0.0034, 0.068)),
      matteWhiteAbs
    );
    mullion.position.set(gx, 0.0034, -0.047);
    bottomGroup.add(mullion);

    // Populate 2 columns × 14 slats
    for (const col of [-1, 1]) {
      for (let row = 0; row < 14; row++) {
        const sx = gx + col * 0.0145;
        const sz = -0.077 + row * 0.0046;
        dummy.position.set(sx, 0.0032, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        slatInstances.setMatrixAt(sIdx++, dummy.matrix);
      }
    }
  }
  slatInstances.instanceMatrix.needsUpdate = true;
  slatInstances.computeBoundingSphere();
  bottomGroup.add(slatInstances);

  // Central rectangular power/service cover hatch with pull-latch (Image 5)
  const serviceHatch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.062, 0.0035, 0.076)),
    matteWhiteAbs
  );
  serviceHatch.position.set(0.018, 0.0028, -0.047);
  bottomGroup.add(serviceHatch);

  const hatchSeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.065, 0.002, 0.079)),
    seamMat
  );
  hatchSeam.position.set(0.018, 0.0034, -0.047);
  bottomGroup.add(hatchSeam);

  // Pull latch tab on left edge of service hatch
  const latchTab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.012, 0.005, 0.022)),
    lowerGrayBaseMat
  );
  latchTab.position.set(-0.018, 0.0025, -0.047);
  bottomGroup.add(latchTab);

  // 4 Bottom Corner Rubber Bumper Pads & 4 Bottom Phillips Screws (Image 5)
  const bottomPads: [number, number][] = [
    [-0.126, -0.091],
    [0.126, -0.091],
    [-0.126, -0.005],
    [0.126, -0.005],
  ];
  const bPadGeo = trackGeo(new THREE.CylinderGeometry(0.0095, 0.010, 0.0045, 20));
  bottomPads.forEach(([px, pz]) => {
    const pad = new THREE.Mesh(bPadGeo, rubberLightMat);
    pad.position.set(px, 0.002, pz);
    bottomGroup.add(pad);
  });

  const bottomScrews: [number, number][] = [
    [-0.098, -0.093],
    [0.098, -0.093],
    [-0.132, -0.023],
    [0.132, -0.023],
  ];
  bottomScrews.forEach(([sx, sz]) => {
    const sc = createScrewMesh(steelMat, screwSlotMat, 0.0045);
    sc.position.set(sx, 0.0026, sz);
    sc.rotation.x = Math.PI / 2;
    bottomGroup.add(sc);
  });

  // =========================================================================
  // 10. REMOVABLE SMOKED TRANSLUCENT DRIP WATER TRAY (Images 2, 3, 4, 5)
  // =========================================================================
  const dripTrayGroup = new THREE.Group();
  dripTrayGroup.name = 'RemovableDripWaterTray';
  root.add(dripTrayGroup);

  // Custom curved front-matching plan shape for the translucent tray
  const trayPlan = new THREE.Shape();
  trayPlan.moveTo(-0.136, 0.008);
  trayPlan.lineTo(0.136, 0.008);
  trayPlan.lineTo(0.136, 0.072);
  trayPlan.quadraticCurveTo(0.136, 0.090, 0.114, 0.092);
  // Gently bowed front edge cleanly tucked under curved front shell
  trayPlan.quadraticCurveTo(0.0, 0.100, -0.114, 0.092);
  trayPlan.quadraticCurveTo(-0.136, 0.090, -0.136, 0.072);
  trayPlan.closePath();

  const trayGeo = trackGeo(
    new THREE.ExtrudeGeometry(trayPlan, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 5,
    })
  );
  trayGeo.rotateX(Math.PI / 2);

  const trayShell = new THREE.Mesh(trayGeo, smokedTrayMat);
  trayShell.name = 'SmokedPolycarbonateTrayShell';
  trayShell.position.set(0, 0.046, 0);
  trayShell.renderOrder = 3;
  trayShell.userData = { interactiveType: 'tray' };
  dripTrayGroup.add(trayShell);
  interactiveMeshes.push(trayShell);

  // Internal translucent stiffening baffle ribs (visible inside smoked tray, Image 5)
  for (const bx of [-0.082, 0, 0.082]) {
    const baffle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.003, 0.028, 0.070)),
      trayBaffleMat
    );
    baffle.position.set(bx, 0.025, 0.050);
    baffle.renderOrder = 2;
    dripTrayGroup.add(baffle);
  }

  // Right-side cylindrical float/drain column inside tray (Image 5)
  const drainColumn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.013, 0.032, 20)),
    trayBaffleMat
  );
  drainColumn.position.set(0.094, 0.026, 0.046);
  drainColumn.renderOrder = 2;
  dripTrayGroup.add(drainColumn);

  // Finger grip notch accent on bottom front of tray
  const gripNotch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.011, 0.012)),
    trayBaffleMat
  );
  gripNotch.position.set(0, 0.011, 0.089);
  gripNotch.renderOrder = 2;
  dripTrayGroup.add(gripNotch);

  // Simulated subtle collected water plane inside drip tray
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const waterLevelMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.252, 0.006, 0.072)),
    waterMat
  );
  waterLevelMesh.name = 'CollectedWaterLevel';
  waterLevelMesh.position.set(0, 0.013, 0.050);
  waterLevelMesh.renderOrder = 1;
  dripTrayGroup.add(waterLevelMesh);

  // Crisp "DRIP WATER TRAY" label on front curved wall of smoked tray
  const trayTextTex = createDripTrayTextTexture(maxAnisotropy);
  disposableTexs.push(trayTextTex);
  const trayTextMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: trayTextTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const trayLabel = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.14, 0.032)),
    trayTextMat
  );
  trayLabel.name = 'DripTrayFrontLabel';
  trayLabel.position.set(0, 0.027, 0.1005);
  trayLabel.renderOrder = 4;
  dripTrayGroup.add(trayLabel);

  return {
    root,
    dripTrayGroup,
    filterDoorGroup,
    waterLevelMesh,
    lcdMesh,
    lcdMaterial,
    ledSegmentMaterials,
    ledLensMaterial,
    ledGlowLight,
    cavityGlowLight,
    sensorLedMaterial,
    interactiveMeshes,
    dispose: () => {
      disposableGeoms.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
