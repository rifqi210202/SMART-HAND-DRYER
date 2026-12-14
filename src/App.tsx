import { useCallback, useEffect, useRef, useState } from 'react';
import { DryerViewport, DryerViewportHandle } from './components/DryerViewport';
import { StudioHUD } from './components/StudioHUD';
import { DryerAudioEngine } from './three/audioEngine';
import {
  CameraPresetId,
  DryerState,
  LightingPresetId,
  TouchButtonId,
  WIND_PRESET_VALUES,
  WindPreset,
} from './types/dryer';

const TEMP_CYCLE = [25, 35, 45, 55];

export default function App() {
  const viewportRef = useRef<DryerViewportHandle | null>(null);
  const audioRef = useRef<DryerAudioEngine | null>(null);

  const [state, setState] = useState<DryerState>({
    powerOn: true,
    ledOn: true,
    isDrying: false,
    dryingTimer: 0,
    targetTemp: 45,
    currentTemp: 45,
    windSpeed: 82,
    windPreset: 'normal',
    trayOpen: false,
    filterOpen: false,
    audioEnabled: true,
    lightingPreset: 'bright',
    cameraPreset: 'hero',
  });

  const [exporting, setExporting] = useState(false);
  const [lastExportMessage, setLastExportMessage] = useState<string | null>(null);

  // Initialize procedural audio engine once
  useEffect(() => {
    const engine = new DryerAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  // Sync procedural motor airflow sound with active drying state
  useEffect(() => {
    audioRef.current?.updateAirflow(
      state.powerOn && state.isDrying,
      state.windSpeed,
      state.audioEnabled
    );
  }, [state.powerOn, state.isDrying, state.windSpeed, state.audioEnabled]);

  const playBeep = useCallback((pitch = 1320, audioEnabled = true) => {
    audioRef.current?.playTouchBeep(pitch, audioEnabled);
  }, []);

  const handleTogglePower = useCallback(() => {
    setState((prev) => {
      const nextPower = !prev.powerOn;
      playBeep(nextPower ? 1480 : 920, prev.audioEnabled);
      return {
        ...prev,
        powerOn: nextPower,
        isDrying: nextPower ? prev.isDrying : false,
        dryingTimer: nextPower ? prev.dryingTimer : 0,
      };
    });
  }, [playBeep]);

  const handleToggleLed = useCallback(() => {
    setState((prev) => {
      if (!prev.powerOn) return prev;
      playBeep(prev.ledOn ? 1120 : 1560, prev.audioEnabled);
      return { ...prev, ledOn: !prev.ledOn };
    });
  }, [playBeep]);

  const handleTriggerSensor = useCallback(() => {
    setState((prev) => {
      if (!prev.powerOn) return prev;
      const nextDrying = !prev.isDrying;
      playBeep(nextDrying ? 1680 : 1020, prev.audioEnabled);
      return {
        ...prev,
        isDrying: nextDrying,
        dryingTimer: nextDrying ? 10 : 0,
      };
    });
  }, [playBeep]);

  const handleChangeTemp = useCallback((temp: number) => {
    setState((prev) => ({ ...prev, targetTemp: temp }));
  }, []);

  const handleChangeWindSpeed = useCallback((speed: number) => {
    const preset: WindPreset =
      speed <= 72 ? 'eco' : speed >= 92 ? 'turbo' : 'normal';
    setState((prev) => ({ ...prev, windSpeed: speed, windPreset: preset }));
  }, []);

  const handleSelectWindPreset = useCallback(
    (preset: WindPreset) => {
      setState((prev) => {
        playBeep(1380, prev.audioEnabled);
        return {
          ...prev,
          windPreset: preset,
          windSpeed: WIND_PRESET_VALUES[preset].speed,
        };
      });
    },
    [playBeep]
  );

  // Direct capacitive touch interaction on the 3D glass LCD panel
  const handleTouchLcdButton = useCallback(
    (btn: Exclude<TouchButtonId, null>) => {
      if (btn === 'power') {
        handleTogglePower();
        return;
      }
      setState((prev) => {
        if (!prev.powerOn) {
          playBeep(760, prev.audioEnabled);
          return prev;
        }
        if (btn === 'led') {
          playBeep(prev.ledOn ? 1120 : 1560, prev.audioEnabled);
          return { ...prev, ledOn: !prev.ledOn };
        }
        if (btn === 'temp') {
          const idx = TEMP_CYCLE.indexOf(prev.targetTemp);
          const nextTemp = TEMP_CYCLE[(idx + 1) % TEMP_CYCLE.length];
          playBeep(1260 + nextTemp * 6, prev.audioEnabled);
          return { ...prev, targetTemp: nextTemp };
        }
        if (btn === 'speed') {
          const order: WindPreset[] = ['eco', 'normal', 'turbo'];
          const nextPreset =
            order[(order.indexOf(prev.windPreset) + 1) % order.length];
          playBeep(1420, prev.audioEnabled);
          return {
            ...prev,
            windPreset: nextPreset,
            windSpeed: WIND_PRESET_VALUES[nextPreset].speed,
          };
        }
        return prev;
      });
    },
    [handleTogglePower, playBeep]
  );

  const handleToggleTray = useCallback(() => {
    setState((prev) => {
      playBeep(980, prev.audioEnabled);
      return { ...prev, trayOpen: !prev.trayOpen };
    });
  }, [playBeep]);

  const handleToggleFilter = useCallback(() => {
    setState((prev) => {
      playBeep(1040, prev.audioEnabled);
      return { ...prev, filterOpen: !prev.filterOpen };
    });
  }, [playBeep]);

  const handleToggleAudio = useCallback(() => {
    setState((prev) => ({ ...prev, audioEnabled: !prev.audioEnabled }));
  }, []);

  const handleSelectLighting = useCallback((preset: LightingPresetId) => {
    setState((prev) => ({ ...prev, lightingPreset: preset }));
  }, []);

  const handleSelectCamera = useCallback((presetId: CameraPresetId) => {
    setState((prev) => ({ ...prev, cameraPreset: presetId }));
    viewportRef.current?.goToCameraPreset(presetId);
  }, []);

  // Frame tick for countdown timer & smooth thermal heating/cooling ramp
  const handleStateTick = useCallback((dt: number) => {
    setState((prev) => {
      let nextTimer = prev.dryingTimer;
      let nextDrying = prev.isDrying;
      if (prev.isDrying) {
        nextTimer = Math.max(0, prev.dryingTimer - dt);
        if (nextTimer <= 0) {
          nextDrying = false;
        }
      }

      const tempDelta = prev.targetTemp - prev.currentTemp;
      const nextCurrentTemp =
        Math.abs(tempDelta) < 0.08
          ? prev.targetTemp
          : prev.currentTemp + tempDelta * Math.min(1, dt * 3.5);

      if (
        nextTimer === prev.dryingTimer &&
        nextDrying === prev.isDrying &&
        nextCurrentTemp === prev.currentTemp
      ) {
        return prev;
      }

      return {
        ...prev,
        dryingTimer: nextTimer,
        isDrying: nextDrying,
        currentTemp: nextCurrentTemp,
      };
    });
  }, []);

  const handleExportGLB = useCallback(async () => {
    if (!viewportRef.current || exporting) return;
    setExporting(true);
    setLastExportMessage(null);
    try {
      const res = await viewportRef.current.exportGLB();
      setLastExportMessage(`Tersimpan (${res.sizeKB} KB)`);
      window.setTimeout(() => setLastExportMessage(null), 5000);
    } catch {
      setLastExportMessage('Gagal mengekspor GLB');
    } finally {
      setExporting(false);
    }
  }, [exporting]);

  return (
    <main className="relative w-screen h-screen overflow-hidden">
      <DryerViewport
        ref={viewportRef}
        state={state}
        onTouchLcdButton={handleTouchLcdButton}
        onToggleLed={handleToggleLed}
        onTriggerSensor={handleTriggerSensor}
        onToggleTray={handleToggleTray}
        onToggleFilter={handleToggleFilter}
        onStateTick={handleStateTick}
      />

      <StudioHUD
        state={state}
        exporting={exporting}
        lastExportMessage={lastExportMessage}
        onSelectCamera={handleSelectCamera}
        onExportGLB={handleExportGLB}
        onTogglePower={handleTogglePower}
        onToggleLed={handleToggleLed}
        onTriggerSensor={handleTriggerSensor}
        onChangeTemp={handleChangeTemp}
        onChangeWindSpeed={handleChangeWindSpeed}
        onSelectWindPreset={handleSelectWindPreset}
        onToggleTray={handleToggleTray}
        onToggleFilter={handleToggleFilter}
        onToggleAudio={handleToggleAudio}
        onSelectLighting={handleSelectLighting}
      />
    </main>
  );
}
