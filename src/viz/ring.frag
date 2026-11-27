precision highp float;

varying vec2 vUv;

uniform vec2  uResolution;   // canvas size in device-independent pixels
uniform sampler2D uFft;      // 1-D FFT bins, red channel, nearest-filtered
uniform vec3  uColor;        // active mood colour, linear 0..1
uniform float uRadius;       // 198.0 — the 2017 ring radius
uniform float uBars;         // 400.0 — the 2017 bar count
uniform float uBinCount;     // analyser.frequencyBinCount, e.g. 512
uniform float uBarWidth;     // 2.0   — the 2017 lineWidth, in pixels
uniform float uBarScale;     // 0.7   — the 2017 bin -> pixel height factor
uniform float uAlpha;        // 0.8   — the 2017 globalAlpha
uniform float uBrightness;   // spectral centroid, 0..1
uniform float uMotion;       // spectral flux, 0..1

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

void main() {
  // Work in pixels so the geometry is exactly the 2017 geometry rather than a
  // normalised approximation of it.
  vec2 fragment = vUv * uResolution;
  vec2 offset = fragment - uResolution * 0.5;
  float dist = length(offset);

  // Bars radiate outward from the ring. Nothing inside it is ever drawn: the
  // album art lives there.
  if (dist < uRadius) discard;

  // The 2017 loop placed bar i at angle (2*PI/400)*i using canvas coordinates,
  // where +y points DOWN — so the ring starts at 3 o'clock and sweeps
  // clockwise. WebGL's +y points up, hence the negation.
  float angle = atan(offset.y, offset.x);           // -PI .. PI
  float turn = fract(-angle / TWO_PI);              // 0 at 3 o'clock, clockwise
  float bar = floor(turn * uBars);
  float barTurn = (bar + 0.5) / uBars;              // this bar's own centre

  // Bar i reads bin i, exactly as in 2017 — NOT the bins stretched to fit the
  // bar count. The analyser has more bins than there are bars, and the extra
  // high-frequency bins are simply unused, which is what gives the original
  // its weighting toward the low end.
  float binCoord = (bar + 0.5) / uBinCount;

  float amplitude = texture2D(uFft, vec2(binCoord, 0.5)).r;   // 0 .. 1
  // Flux widens the reach slightly, so busy passages feel more agitated than
  // loud ones alone. At rest this term is zero and the geometry is 2017's.
  float length_px = amplitude * 255.0 * uBarScale * (1.0 + uMotion * 0.25);

  if (length_px <= 0.5 || dist > uRadius + length_px) discard;

  // Constant pixel thickness along the bar, which is what a 2-pixel canvas
  // stroke gives. Converting a fixed pixel width to an angle at this radius
  // keeps the bar from fanning out as it extends.
  float halfAngle = (uBarWidth * 0.5) / max(dist, 1.0);
  // Derived from the bar's own position, not from binCoord: those are two
  // different scales now that bars and bins are no longer one-to-one.
  float barAngle = -barTurn * TWO_PI;
  float delta = abs(atan(sin(angle - barAngle), cos(angle - barAngle)));
  if (delta > halfAngle) discard;

  // Centroid LIFTS brightness from the mood's own colour; it never darkens
  // it. A floor below 1.0 would make the ring at rest dimmer than the 2017
  // original, which had no brightness term at all — and under
  // mix-blend-mode: screen a darker source also contributes less over the
  // video, so it would read dimmer twice over.
  vec3 colour = uColor * (1.0 + 0.3 * uBrightness);
  gl_FragColor = vec4(colour, uAlpha);
}
