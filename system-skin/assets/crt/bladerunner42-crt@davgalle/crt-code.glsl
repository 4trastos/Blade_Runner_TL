vec2 br42_uv = cogl_tex_coord_in[0].st;
vec2 br42_c = br42_uv - vec2(0.5);
float br42_r2 = dot(br42_c, br42_c);
vec2 br42_cuv = br42_uv + br42_c * br42_r2 * br42_curve;
float br42_in = step(0.0, br42_cuv.x) * step(br42_cuv.x, 1.0) * step(0.0, br42_cuv.y) * step(br42_cuv.y, 1.0);
vec2 br42_px = vec2(1.0) / max(br42_res, vec2(1.0));

vec4 br42_base = texture2D(cogl_sampler0, br42_cuv);
float br42_rc = texture2D(cogl_sampler0, br42_cuv + vec2(br42_px.x * br42_aber, 0.0)).r;
float br42_bc = texture2D(cogl_sampler0, br42_cuv - vec2(br42_px.x * br42_aber, 0.0)).b;
vec3 br42_col = vec3(br42_rc, br42_base.g, br42_bc);

if (br42_glow > 0.001) {
  vec3 br42_g = texture2D(cogl_sampler0, br42_cuv + vec2(br42_px.x * 2.0, 0.0)).rgb
              + texture2D(cogl_sampler0, br42_cuv - vec2(br42_px.x * 2.0, 0.0)).rgb
              + texture2D(cogl_sampler0, br42_cuv + vec2(0.0, br42_px.y * 2.0)).rgb
              + texture2D(cogl_sampler0, br42_cuv - vec2(0.0, br42_px.y * 2.0)).rgb;
  br42_g *= 0.25;
  br42_col += max(br42_g - vec3(0.45), vec3(0.0)) * br42_glow * 0.9;
}

float br42_l = dot(br42_col, vec3(0.2126, 0.7152, 0.0722));
br42_col = mix(br42_col, br42_l * br42_tintcol * 1.3, br42_tint);

float br42_sl = 0.5 + 0.5 * cos(gl_FragCoord.y * 2.0943951);
br42_col *= 1.0 - br42_scan * 0.55 * (1.0 - br42_sl);

float br42_m = mod(floor(gl_FragCoord.x), 3.0);
vec3 br42_mk = vec3(br42_m < 0.5 ? 1.0 : 0.78,
                    (br42_m > 0.5 && br42_m < 1.5) ? 1.0 : 0.78,
                    br42_m > 1.5 ? 1.0 : 0.78);
br42_col *= mix(vec3(1.0), br42_mk * 1.12, br42_mask);

float br42_v = 1.0 - smoothstep(0.42, 0.95, length(br42_c * vec2(1.0, 1.15)) * 1.35);
br42_col *= mix(1.0, br42_v, br42_vig);

float br42_n = br42_hash(floor(gl_FragCoord.xy) + vec2(br42_time * 37.0, br42_time * 91.0)) - 0.5;
br42_col += br42_n * br42_noise * 0.12;

float br42_band = smoothstep(0.0, 0.06, abs(fract(br42_uv.y - br42_time * 0.07) - 0.5));
br42_col *= 1.0 - br42_flicker * (0.025 + 0.025 * sin(br42_time * 47.0)) - br42_flicker * 0.05 * (1.0 - br42_band);

cogl_color_out = vec4(clamp(br42_col, 0.0, 1.0) * br42_in, br42_base.a);
