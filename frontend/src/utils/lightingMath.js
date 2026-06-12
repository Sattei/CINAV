export function lightPosition(azimuth, elevation, distance = 5) {
  const azRad = (azimuth * Math.PI) / 180;
  const elRad = (elevation * Math.PI) / 180;

  const x = distance * Math.cos(elRad) * Math.sin(azRad);
  const y = distance * Math.sin(elRad);
  const z = distance * Math.cos(elRad) * Math.cos(azRad);

  return [x, y, z];
}

function clampRgb(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function kelvinToRGB(kelvin) {
  const temperature = Math.max(1000, Math.min(12000, kelvin)) / 100;
  let red;
  let green;
  let blue;

  if (temperature <= 66) {
    red = 255;
    green = 99.4708025861 * Math.log(temperature) - 161.1195681661;
  } else {
    red = 329.698727446 * Math.pow(temperature - 60, -0.1332047592);
    green = 288.1221695283 * Math.pow(temperature - 60, -0.0755148492);
  }

  if (temperature >= 66) {
    blue = 255;
  } else if (temperature <= 19) {
    blue = 0;
  } else {
    blue = 138.5177312231 * Math.log(temperature - 10) - 305.0447927307;
  }

  return `rgb(${clampRgb(red)}, ${clampRgb(green)}, ${clampRgb(blue)})`;
}

export function fillLightPosition(keyAzimuth, keyElevation, distance = 4) {
  const fillAz = (keyAzimuth + 180) % 360;
  const fillEl = keyElevation * 0.4;
  return lightPosition(fillAz, fillEl, distance);
}
