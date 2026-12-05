uniform float br42_scan;
uniform float br42_mask;
uniform float br42_vig;
uniform float br42_noise;
uniform float br42_flicker;
uniform float br42_tint;
uniform vec3  br42_tintcol;
uniform float br42_aber;
uniform float br42_curve;
uniform float br42_glow;
uniform float br42_time;
uniform vec2  br42_res;
float br42_hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
