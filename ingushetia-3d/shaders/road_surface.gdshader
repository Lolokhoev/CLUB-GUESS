shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform vec4 road_tint : source_color = vec4(0.12, 0.13, 0.13, 1.0);
uniform float grain_amount = 0.07;
varying vec3 world_position;

float hash21(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 33.33);
	return fract(p.x * p.y);
}

float noise2d(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
		mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
		f.y
	);
}

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	float patches = noise2d(world_position.xz * 0.55);
	float grain = noise2d(world_position.xz * 7.0);
	float detail = 0.88 + patches * 0.16 + (grain - 0.5) * grain_amount;
	ALBEDO = road_tint.rgb * detail;
	ROUGHNESS = 0.97;
}
