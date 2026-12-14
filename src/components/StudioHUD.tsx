import {
  ChevronDown,
  ChevronUp,
  Download,
  Droplets,
  Filter,
  Flame,
  Hand,
  Lightbulb,
  Power,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  DryerState,
  LightingPresetId,
  WIND_PRESET_VALUES,
  WindPreset,
} from '../types/dryer';

interface StudioHUDProps {
  state: DryerState;
  exporting: boolean;
  lastExportMessage: string | null;
  onSelectCamera: (id: CameraPresetId) => void;
  onExportGLB: () => void;
  onTogglePower: () => void;
  onToggleLed: () => void;
  onTriggerSensor: () => void;
  onChangeTemp: (temp: number) => void;
  onChangeWindSpeed: (speed: number) => void;
  onSelectWindPreset: (preset: WindPreset) => void;
  onToggleTray: () => void;
  onToggleFilter: () => void;
  onToggleAudio: () => void;
  onSelectLighting: (preset: LightingPresetId) => void;
}

type DockTab = 'controls' | 'inspect';

export function StudioHUD({
  state,
  exporting,
  lastExportMessage,
  onSelectCamera,
  onExportGLB,
  onTogglePower,
  onToggleLed,
  onTriggerSensor,
  onChangeTemp,
  onChangeWindSpeed,
  onSelectWindPreset,
  onToggleTray,
  onToggleFilter,
  onToggleAudio,
  onSelectLighting,
}: StudioHUDProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('controls');

  const isDark = state.lightingPreset === 'dramatic';

  // Keyboard shortcut H to collapse/expand bottom HUD dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const surfaceBar = isDark
    ? 'bg-[#151a24] border-[#262f40] text-slate-100'
    : 'bg-[#f8f9fb] border-slate-200 text-slate-900';

  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const subtleSurface = isDark
    ? 'bg-[#1e2533] text-slate-200 hover:bg-[#273042]'
    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80';

  return (
    <>
      {/* TOP BAR — Clean 3-zone contract: Brand | Camera View Links | Primary GLB Export CTA */}
      <header
        className={`fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-8 px-6 h-14 border-b transition-colors duration-200 ${surfaceBar}`}
      >
        {/* Zone 1: Single-element Brand wordmark */}
        <div className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
          Krisbow KW18-620
        </div>

        {/* Zone 2: Camera angle navigation links (clean single-line typography) */}
        <nav
          aria-label="Sudut kamera 3D"
          className="hidden lg:flex items-center gap-5 text-sm font-medium overflow-x-auto"
        >
          {CAMERA_PRESETS.map((preset) => {
            const active = state.cameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectCamera(preset.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                  active
                    ? 'border-orange-500 text-orange-600'
                    : isDark
                    ? 'border-transparent text-slate-300 hover:text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action — Export .GLB */}
        <div className="flex items-center gap-3 shrink-0">
          {lastExportMessage && (
            <span
              className={`hidden sm:inline text-xs font-medium whitespace-nowrap ${mutedText}`}
            >
              {lastExportMessage}
            </span>
          )}
          <button
            type="button"
            onClick={onExportGLB}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-orange-600 hover:bg-orange-500 active:scale-[0.98] text-white transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Mengekspor...' : 'Unduh .GLB'}</span>
          </button>
        </div>
      </header>

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK — Zero side occlusion, zero backdrop-filter */}
      <div
        className="fixed bottom-4 left-1/2 z-20 w-[min(920px,94vw)] transition-transform duration-300 ease-out"
        style={{
          transform: collapsed
            ? 'translate(-50%, calc(100% - 34px))'
            : 'translate(-50%, 0)',
        }}
      >
        {/* Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={`inline-flex items-center gap-1.5 px-4 h-[34px] rounded-t-xl border border-b-0 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${surfaceBar}`}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Tampilkan Kontrol</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Sembunyikan Kontrol</span>
              </>
            )}
          </button>
        </div>

        {/* Main Horizontal Dock Body */}
        <div
          className={`rounded-2xl border shadow-lg px-5 py-4 transition-colors duration-200 ${surfaceBar}`}
        >
          {/* Dock Header Strip: Tabs + Live Digital Readout Summary (Unboxed clean metadata) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-500/15">
            {/* Interactive Tab Switcher */}
            <div
              className={`inline-flex items-center gap-1 p-1 rounded-lg ${
                isDark ? 'bg-[#0e121a]' : 'bg-slate-200/70'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'controls'
                    ? isDark
                      ? 'bg-[#252e40] text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : mutedText
                }`}
              >
                Kontrol Pengering & LCD
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inspect')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'inspect'
                    ? isDark
                      ? 'bg-[#252e40] text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : mutedText
                }`}
              >
                Inspeksi Bagian & Studio
              </button>
            </div>

            {/* Clean unboxed tabular status metadata */}
            <div
              className={`flex items-center gap-2 text-xs font-mono-tabular ${mutedText}`}
            >
              <span>
                {state.powerOn
                  ? state.isDrying
                    ? `Mengeringkan ${Math.ceil(state.dryingTimer)}d`
                    : 'Siap'
                  : 'Mati'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Suhu {Math.round(state.currentTemp)}°C</span>
              <span aria-hidden="true">·</span>
              <span>Angin {Math.round(state.windSpeed)} m/s</span>
              <span aria-hidden="true">·</span>
              <span>LED {state.powerOn && state.ledOn ? 'Nyala' : 'Mati'}</span>
            </div>
          </div>

          {activeTab === 'controls' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Primary Device Feature Buttons */}
              <div className="md:col-span-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onTogglePower}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    state.powerOn
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : subtleSurface
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{state.powerOn ? 'Daya Aktif' : 'Daya Mati'}</span>
                </button>

                <button
                  type="button"
                  onClick={onTriggerSensor}
                  disabled={!state.powerOn}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                    state.isDrying
                      ? 'bg-sky-600 text-white hover:bg-sky-500'
                      : subtleSurface
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>{state.isDrying ? 'Hentikan' : 'Tes Sensor'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleLed}
                  disabled={!state.powerOn}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                    state.powerOn && state.ledOn
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : subtleSurface
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>LED {state.ledOn ? 'Nyala' : 'Mati'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAudio}
                  title="Suara motor & tombol sentuh"
                  className={`inline-flex items-center justify-center p-2 rounded-lg text-xs transition-colors cursor-pointer ${subtleSurface}`}
                  aria-label={state.audioEnabled ? 'Bisukan suara' : 'Aktifkan suara'}
                >
                  {state.audioEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Temperature Slider */}
              <div className="md:col-span-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Flame className="w-3.5 h-3.5 text-orange-500" />
                    Suhu Udara
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {state.targetTemp}°C
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={55}
                  step={5}
                  value={state.targetTemp}
                  disabled={!state.powerOn}
                  onChange={(e) => onChangeTemp(Number(e.target.value))}
                  className="w-full studio-slider disabled:opacity-40"
                  aria-label="Pengaturan suhu udara"
                />
              </div>

              {/* Wind Speed Slider & Presets */}
              <div className="md:col-span-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Wind className="w-3.5 h-3.5 text-sky-500" />
                    Kecepatan Angin
                  </span>
                  <div className="flex items-center gap-1">
                    {(['eco', 'normal', 'turbo'] as WindPreset[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        disabled={!state.powerOn}
                        onClick={() => onSelectWindPreset(p)}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                          state.windPreset === p
                            ? 'bg-orange-600 text-white'
                            : subtleSurface
                        }`}
                      >
                        {WIND_PRESET_VALUES[p].label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={60}
                  max={100}
                  step={1}
                  value={state.windSpeed}
                  disabled={!state.powerOn}
                  onChange={(e) => onChangeWindSpeed(Number(e.target.value))}
                  className="w-full studio-slider disabled:opacity-40"
                  aria-label="Pengaturan kecepatan angin"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Mechanical Service Inspection Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleTray}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    state.trayOpen
                      ? 'bg-orange-600 text-white hover:bg-orange-500'
                      : subtleSurface
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>
                    {state.trayOpen ? 'Tutup Baki Air' : 'Tarik Baki Air'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleFilter}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    state.filterOpen
                      ? 'bg-orange-600 text-white hover:bg-orange-500'
                      : subtleSurface
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>
                    {state.filterOpen ? 'Tutup Filter HEPA' : 'Buka Filter HEPA'}
                  </span>
                </button>

                {/* Mobile/Tablet Camera Select Fallback */}
                <div className="flex lg:hidden flex-wrap items-center gap-1">
                  {CAMERA_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectCamera(p.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                        state.cameraPreset === p.id
                          ? 'bg-orange-600 text-white'
                          : subtleSurface
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Studio Lighting Presets */}
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${mutedText}`}>
                  <Sun className="w-3.5 h-3.5" />
                  Pencahayaan
                </span>
                <div
                  className={`inline-flex items-center gap-1 p-1 rounded-lg ${
                    isDark ? 'bg-[#0e121a]' : 'bg-slate-200/70'
                  }`}
                >
                  {(
                    [
                      { id: 'bright', label: 'Terang' },
                      { id: 'dramatic', label: 'Dramatis' },
                      { id: 'warm', label: 'Hangat' },
                    ] as { id: LightingPresetId; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectLighting(opt.id)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        state.lightingPreset === opt.id
                          ? isDark
                            ? 'bg-[#252e40] text-white'
                            : 'bg-white text-slate-900 shadow-xs'
                          : mutedText
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Subtle direct 3D interaction hint */}
          <p className={`mt-2.5 text-[11px] ${mutedText}`}>
            Tips: Klik langsung tombol sentuh pada layar LCD 3D, lampu LED atas, rongga tangan, filter samping, atau baki air di bawah.
          </p>
        </div>
      </div>
    </>
  );
}
