import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Plane, Sphere } from '@react-three/drei';

import { fillLightPosition, kelvinToRGB, lightPosition } from '../utils/lightingMath';

const DEFAULT_PARAMS = {
  keyAzimuth: 45,
  keyElevation: 35,
  keyColorTemp: 3200,
  keyIntensity: 0.75,
  fillIntensity: 0.35,
  rimIntensity: 0.4,
};

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function hasDifferentCoreParams(current, next) {
  return (
    current.keyAzimuth !== (next?.light_azimuth ?? current.keyAzimuth) ||
    current.keyElevation !== (next?.light_elevation ?? current.keyElevation) ||
    current.keyColorTemp !== (next?.color_temp_k ?? current.keyColorTemp) ||
    current.keyIntensity !== (next?.intensity ?? current.keyIntensity)
  );
}

function getCompassPoint(azimuth) {
  const normalized = ((azimuth % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % COMPASS_POINTS.length;
  return COMPASS_POINTS[index];
}

function getTemperatureLabel(kelvin) {
  if (kelvin < 3600) {
    return 'warm';
  }
  if (kelvin > 5600) {
    return 'cool';
  }
  return 'neutral';
}

function RigScene({ params }) {
  const keyPos = lightPosition(params.keyAzimuth, params.keyElevation, 5);
  const fillPos = fillLightPosition(params.keyAzimuth, params.keyElevation, 4);
  const indicatorPos = keyPos.map((value) => value * 0.8);

  return (
    <>
      <color attach="background" args={['#111111']} />
      <ambientLight intensity={0.03} />
      <pointLight
        position={keyPos}
        color={kelvinToRGB(params.keyColorTemp)}
        intensity={params.keyIntensity * 4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight
        position={fillPos}
        color="#6677aa"
        intensity={params.fillIntensity * 2}
      />
      <pointLight
        position={[0, 2, -5]}
        color="white"
        intensity={params.rimIntensity * 2}
      />

      <Sphere args={[1, 64, 64]} position={[0, 1, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#dddddd" roughness={0.7} />
      </Sphere>

      <Sphere args={[0.12, 24, 24]} position={indicatorPos} castShadow={false}>
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.35} />
      </Sphere>

      <Plane args={[20, 20]} position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#222222" roughness={0.95} />
      </Plane>

      <OrbitControls enableZoom enablePan={false} minDistance={3} maxDistance={12} />
    </>
  );
}

function SliderField({ label, min, max, step, value, onChange, valueLabel }) {
  return (
    <label className="block space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-zinc-200">{label}</span>
        <span className="text-xs text-zinc-500">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-zinc-100"
      />
    </label>
  );
}

function LightingRig3D({ initialParams, onParamsChange }) {
  const [params, setParams] = useState({
    ...DEFAULT_PARAMS,
    keyAzimuth: initialParams?.light_azimuth ?? DEFAULT_PARAMS.keyAzimuth,
    keyElevation: initialParams?.light_elevation ?? DEFAULT_PARAMS.keyElevation,
    keyColorTemp: initialParams?.color_temp_k ?? DEFAULT_PARAMS.keyColorTemp,
    keyIntensity: initialParams?.intensity ?? DEFAULT_PARAMS.keyIntensity,
    fillIntensity: DEFAULT_PARAMS.fillIntensity,
    rimIntensity: DEFAULT_PARAMS.rimIntensity,
  });

  useEffect(() => {
    setParams((current) => {
      if (!hasDifferentCoreParams(current, initialParams)) {
        return current;
      }

      return {
        ...current,
        keyAzimuth: initialParams?.light_azimuth ?? current.keyAzimuth,
        keyElevation: initialParams?.light_elevation ?? current.keyElevation,
        keyColorTemp: initialParams?.color_temp_k ?? current.keyColorTemp,
        keyIntensity: initialParams?.intensity ?? current.keyIntensity,
      };
    });
  }, [
    initialParams?.light_azimuth,
    initialParams?.light_elevation,
    initialParams?.color_temp_k,
    initialParams?.intensity,
  ]);

  useEffect(() => {
    onParamsChange?.(params);
  }, [onParamsChange, params]);

  const updateParam = (key, nextValue) => {
    setParams((current) => ({
      ...current,
      [key]: nextValue,
    }));
  };

  return (
    <section className="flex h-full min-h-[38rem] flex-col overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/70 xl:flex-row">
      <div className="flex-1 border-b border-zinc-800 xl:border-b-0 xl:border-r">
        <div className="h-full min-h-[26rem]">
          <Canvas shadows camera={{ position: [0, 1.5, 6], fov: 50 }}>
            <RigScene params={params} />
          </Canvas>
        </div>
      </div>

      <div className="w-full border-zinc-800 bg-zinc-950/50 p-5 xl:w-64 xl:flex-shrink-0">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-zinc-50">Lighting Sandbox</h2>
          <p className="text-sm text-zinc-400">Experiment with a virtual key, fill, and rim light rig.</p>
        </div>

        <div className="space-y-5">
          <SliderField
            label="Key Light Direction"
            min={0}
            max={360}
            step={1}
            value={params.keyAzimuth}
            valueLabel={`${Math.round(params.keyAzimuth)}° ${getCompassPoint(params.keyAzimuth)}`}
            onChange={(event) => updateParam('keyAzimuth', Number(event.target.value))}
          />

          <SliderField
            label="Key Light Elevation"
            min={0}
            max={90}
            step={1}
            value={params.keyElevation}
            valueLabel={`${Math.round(params.keyElevation)}°`}
            onChange={(event) => updateParam('keyElevation', Number(event.target.value))}
          />

          <SliderField
            label="Color Temperature"
            min={2000}
            max={12000}
            step={100}
            value={params.keyColorTemp}
            valueLabel={`${Math.round(params.keyColorTemp)}K ${getTemperatureLabel(params.keyColorTemp)}`}
            onChange={(event) => updateParam('keyColorTemp', Number(event.target.value))}
          />

          <SliderField
            label="Key Intensity"
            min={0}
            max={1}
            step={0.01}
            value={params.keyIntensity}
            valueLabel={`${Math.round(params.keyIntensity * 100)}%`}
            onChange={(event) => updateParam('keyIntensity', Number(event.target.value))}
          />

          <SliderField
            label="Fill Intensity"
            min={0}
            max={1}
            step={0.01}
            value={params.fillIntensity}
            valueLabel={`${Math.round(params.fillIntensity * 100)}%`}
            onChange={(event) => updateParam('fillIntensity', Number(event.target.value))}
          />

          <SliderField
            label="Rim Intensity"
            min={0}
            max={1}
            step={0.01}
            value={params.rimIntensity}
            valueLabel={`${Math.round(params.rimIntensity * 100)}%`}
            onChange={(event) => updateParam('rimIntensity', Number(event.target.value))}
          />
        </div>

        <button
          type="button"
          onClick={() => onParamsChange?.(params)}
          className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-white"
        >
          Apply These Settings
        </button>
      </div>
    </section>
  );
}

export default LightingRig3D;
