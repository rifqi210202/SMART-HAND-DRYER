export type WindPreset = 'eco' | 'normal' | 'turbo';

export type CameraPresetId =
  | 'hero'
  | 'front'
  | 'side'
  | 'back'
  | 'top'
  | 'bottom'
  | 'lcd';

export type LightingPresetId = 'bright' | 'dramatic' | 'warm';

export type TouchButtonId = 'power' | 'led' | 'temp' | 'speed' | null;

export interface DryerState {
  powerOn: boolean;
  ledOn: boolean;
  isDrying: boolean;
  dryingTimer: number; // seconds remaining (0 - 10)
  targetTemp: number; // 25 - 55 °C
  currentTemp: number; // smoothly approaches targetTemp
  windSpeed: number; // 60 - 100 m/s
  windPreset: WindPreset;
  trayOpen: boolean;
  filterOpen: boolean;
  audioEnabled: boolean;
  lightingPreset: LightingPresetId;
  cameraPreset: CameraPresetId;
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  {
    id: 'hero',
    label: '3/4 Utama',
    position: [-0.46, 0.44, 0.78],
    target: [0, 0.34, 0.02],
  },
  {
    id: 'front',
    label: 'Depan',
    position: [0, 0.35, 0.94],
    target: [0, 0.34, 0.02],
  },
  {
    id: 'side',
    label: 'Samping',
    position: [-0.88, 0.35, 0.02],
    target: [0, 0.34, 0.01],
  },
  {
    id: 'back',
    label: 'Belakang',
    position: [0, 0.35, -0.92],
    target: [0, 0.34, -0.02],
  },
  {
    id: 'top',
    label: 'Atas',
    position: [0, 0.98, 0.34],
    target: [0, 0.56, 0.03],
  },
  {
    id: 'bottom',
    label: 'Bawah',
    position: [0, -0.46, 0.28],
    target: [0, 0.04, 0.01],
  },
  {
    id: 'lcd',
    label: 'Panel LCD',
    position: [0, 0.70, 0.39],
    target: [0, 0.648, 0.038],
  },
];

export const WIND_PRESET_VALUES: Record<WindPreset, { speed: number; label: string }> = {
  eco: { speed: 65, label: 'ECO' },
  normal: { speed: 82, label: 'NORMAL' },
  turbo: { speed: 98, label: 'TURBO' },
};
