float cnoise(vec3 P);

uniform float uTime;
uniform float uBands[8];
uniform float uGlobalAmplitude;
uniform float uAudioDeformation;
uniform float uPoleInfluence;
uniform float uPoleBlend;
uniform float uSeamInfluence;
uniform float uSeamWidth;
uniform float uNoiseScale;
uniform float uNoiseSpeed;
uniform float uNoiseInfluence;
uniform float uNoiseAmount;
uniform float uSectorEdgeBlend;

vec3 computeSpherePosition(vec3 pos) {
  vec3 transformed = vec3(pos);
  vec3 direction = normalize(pos);

  // El angulo divide la esfera en ocho sectores iguales, uno por grupo de frecuencias.
  float angle = (atan(direction.z, direction.x) + 3.14159265) / 6.2831853;
  float sectorPosition = angle * 8.0;

  // Desplazamos 0.5 para que floor() cambie en los CENTROS de cada sector,
  // no en las fronteras. Asi fract() transiciona de forma continua sin pliegues.
  float centeredSectorPos = mod(sectorPosition - 0.5 + 8.0, 8.0);
  int sectorA = int(floor(centeredSectorPos)) % 8;
  int sectorB = (sectorA + 1) % 8;
  float t = fract(centeredSectorPos); // 0 = centro de sectorA, 1 = centro de sectorB

  // uSectorEdgeBlend=0 -> borde duro en t=0.5; =1 -> interpolacion maxima suave.
  float halfBlend = max(0.0001, uSectorEdgeBlend) * 0.5;
  float blendT = smoothstep(0.5 - halfBlend, 0.5 + halfBlend, t);
  float localAmplitude = mix(uBands[sectorA], uBands[sectorB], blendT);

  float poleWeight = pow(abs(direction.y), uPoleBlend) * uPoleInfluence;
  float seamDistance = min(angle, 1.0 - angle) * 360.0;
  float seamWeight = (1.0 - smoothstep(0.0, uSeamWidth, seamDistance)) * uSeamInfluence;
  float globalWeight = max(poleWeight, seamWeight);
  float amplitude = mix(localAmplitude, uGlobalAmplitude, globalWeight);

  // CAMBIAR noiseScale/noiseSpeed controla el tamano y movimiento del ruido procedural.
  float noise = cnoise(direction * uNoiseScale + vec3(0.0, uTime * uNoiseSpeed, 0.0));

  // Esta formula combina el relieve cnoise con la intensidad FFT: aqui se forma la animacion.
  float displacement = noise * uNoiseAmount
    + amplitude * uAudioDeformation * (1.0 + noise * uNoiseInfluence);
  transformed += direction * displacement;
  return transformed;
}
