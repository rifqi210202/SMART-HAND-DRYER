import * as THREE from 'three';

interface AirflowParticle {
  x: number;
  phase: number;
  speedMul: number;
  side: -1 | 1; // -1 = rear nozzle blade, 1 = front nozzle blade
  width: number;
}

const _dummy = new THREE.Object3D();
const _coolColor = new THREE.Color(0x7dd3fc);
const _warmColor = new THREE.Color(0xfdba74);
const _activeColor = new THREE.Color();

/**
 * Dual-blade high-velocity air jet visualization inside the U-shaped drying bay.
 * Uses InstancedMesh with zero per-frame allocations.
 */
export class AirflowVisualizer {
  public readonly group: THREE.Group;
  private mesh: THREE.InstancedMesh;
  private material: THREE.MeshBasicMaterial;
  private geometry: THREE.BoxGeometry;
  private particles: AirflowParticle[] = [];
  private currentOpacity = 0;

  constructor(count = 48) {
    this.group = new THREE.Group();
    this.group.name = 'AirflowSimulationFX';

    this.geometry = new THREE.BoxGeometry(0.0022, 0.036, 0.0022);
    this.material = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.group.add(this.mesh);

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: THREE.MathUtils.lerp(-0.088, 0.088, (i + Math.random() * 0.6) / count),
        phase: Math.random(),
        speedMul: 0.8 + Math.random() * 0.45,
        side: i % 2 === 0 ? -1 : 1,
        width: 0.7 + Math.random() * 0.9,
      });
    }
  }

  public update(
    dt: number,
    isActive: boolean,
    windSpeed: number,
    currentTemp: number
  ): void {
    const targetOpacity = isActive ? 0.55 : 0;
    this.currentOpacity = THREE.MathUtils.damp(
      this.currentOpacity,
      targetOpacity,
      7,
      dt
    );

    if (this.currentOpacity < 0.008) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    this.material.opacity = this.currentOpacity;

    // Tint airflow smoothly from cool cyan (25°C) to warm amber (55°C)
    const heatT = THREE.MathUtils.clamp((currentTemp - 27) / 26, 0, 1);
    _activeColor.copy(_coolColor).lerp(_warmColor, heatT);
    this.material.color.copy(_activeColor);

    // Velocity factor driven by actual wind speed (60 - 100 m/s)
    const velocity = (windSpeed / 75) * 4.2;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.phase = (p.phase + dt * velocity * p.speedMul) % 1;

      const t = p.phase;
      // Dual converging air blades shoot from upper front & rear nozzle slits downward into basin
      const y = THREE.MathUtils.lerp(0.596, 0.428, t);
      const startZ = p.side === -1 ? 0.036 : 0.063;
      const endZ = p.side === -1 ? 0.014 : 0.030;
      const z = THREE.MathUtils.lerp(startZ, endZ, t) + Math.sin(t * 9 + i) * 0.002;
      const tilt = p.side === -1 ? -0.14 : 0.24;

      // Taper streaks in & out smoothly along trajectory
      const env = Math.sin(t * Math.PI);
      const lengthScale = (0.55 + (windSpeed / 100) * 0.85) * env;

      _dummy.position.set(p.x, y, z);
      _dummy.rotation.set(tilt, 0, 0);
      _dummy.scale.set(p.width, Math.max(0.05, lengthScale), p.width);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
