// Light and air for everything that stands up: where the sun is, which windows are lit, and
// the haze that gathers with distance. Our own 3D layer and MapLibre's buildings share it.
const rad = Math.PI / 180, EARTH = 40075016.686;

/** Where the sun is, in degrees: above the horizon, and clockwise from north. */
export function sunAt(ms, [latitude, longitude]) {
  const d = ms / 864e5 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * rad, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = 23.439 * rad, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const h = (280.46061837 + 360.98564737 * d + longitude) * rad - ra, lat = latitude * rad;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  const az = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(h));
  return { alt: alt / rad, az: (az / rad + 360) % 360 };
}

/** Share of windows lit at a second of the day: most in the evening, few before dawn. */
export function windowsLit(t) {
  const at = [[4, 0.07], [6, 0.14], [8, 0.36], [16, 0.38], [18, 0.44], [21, 0.4], [23, 0.24], [25, 0.11], [28, 0.07]], h = Math.min(28, Math.max(4.001, t / 3600));
  const i = at.findIndex(([x]) => x >= h), [a, p] = at[i - 1], [b, q] = at[i];
  return p + ((q - p) * (h - a)) / (b - a);
}

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** What the shaders read; always changed in place. `fog`: distance to the middle of the view, far plane,
 *  where haze starts, strength. `city`: metres across the whole map, share of windows lit, how dark it is
 *  from 0 to 1, longest shadow as a multiple of the height. `sun`: direction (east, north, up) and strength.
 *  `beam` is its colour, `soft` the colour and strength of light from everywhere. `depth`: what moves
 *  walls that coincide apart by up to a metre, and how dark shadows are. `weather`: how wet the ground is, how
 *  much snow lies on it and how cloudy it is, all from 0 to 1. `cover` is the colour of the snow. The rest are materials. */
export const air = {
  fog: [1, 2, 0.7, 0], haze: [0, 0, 0], build: [0.5, 0.5, 0.5], glass: [0.2, 0.2, 0.2], city: [EARTH, 0, 0, 2.4],
  sun: [0, 0, 1, 0.5], beam: [1, 1, 1], soft: [1, 1, 1, 0.6], bed: [0, 0, 0], rail: [0, 0, 0], deck: [0, 0, 0], ink: [0, 0, 0], depth: [0, 0, 0],
  weather: [0, 0, 0], cover: [1, 1, 1],
};

/** Depth in these projections is a constant plus this, divided by the distance. */
function depthOf(m) { const w = Math.hypot(m[3], m[7], m[11]); return m[14] - (m[15] * (m[2] * m[3] + m[6] * m[7] + m[10] * m[11])) / (w * w); }

/** Follow the camera. The haze matches the one MapLibre draws over the ground. */
export function breathe(map, { farZ, fov, defaultProjectionData: { mainMatrix: m } }) {
  const middle = (0.5 * map.getCanvas().clientHeight) / Math.tan(fov / 2), lat = map.getCenter().lat, pitch = map.getPitch();
  const metre = (512 * 2 ** map.getZoom()) / (EARTH * Math.cos(lat * rad));
  air.fog[0] = Math.max(middle / 2, middle + (map.getCenterElevation() * metre) / Math.cos(Math.min(pitch, 89) * rad));
  air.fog[1] = farZ; air.fog[3] = Math.min(1, Math.max(0, (pitch - 60) / 10));
  air.city[0] = EARTH * Math.cos(lat * rad);
  air.depth[0] = depthOf(m) * metre;
  return { middle, metre };
}

/** GLSL: a colour seen from `w` pixels away. */
export const HAZE = `
float hazeAt(vec4 fog, float w) { float d = clamp((fog.y / (fog.y - fog.x) * (1.0 - fog.x / w) - fog.z) / (1.0 - fog.z), 0.0, 1.0); return d * d * fog.w; }`;

// --- MapLibre's buildings ---------------------------------------------------------
// MapLibre lights buildings but has no windows, cast shadows or haze on them, so we add those to
// its shader as it is compiled. An extrusion layer without a vertical gradient is a shadow: it is
// pressed flat along the light, just below the street so that it never hides rails. The third decimal of a building's base height is its own number.
const VERTEX = [
  ['void main() {', `uniform highp vec4 via_city; uniform highp vec4 via_fog; uniform highp vec3 via_build; uniform highp vec3 via_depth; out highp vec4 via_wall; out highp vec2 via_at; flat out highp vec2 via_one;
void main() {`],
  ['vec3 normal=vec3(a_normal_ed.xyz);', `vec3 normal=vec3(a_normal_ed.xyz); highp float via_unit=u_projection_tile_mercator_coords.z*via_city.x; bool via_flat=u_vertical_gradient<0.5;
via_at=a_pos; via_one=vec2(fract(max(base,0.0)*100.0),height); if(!via_flat){ float g=dot(color.rgb,vec3(0.3,0.59,0.11)); color.rgb=clamp(via_build*(0.9+0.14*via_one.x+0.22*(g-0.5)+0.1*smoothstep(30.0,160.0,height))+(color.rgb-g)*0.3*dot(via_build,vec3(0.4)),0.0,1.0); }`],
  ['vec2 posInTile=a_pos+u_fill_translate;', `vec2 posInTile=a_pos+u_fill_translate; if(via_flat){ vec2 s=u_lightpos.xy/max(u_lightpos.z,0.02); posInTile+=s*min(1.0,via_city.w/max(length(s),0.001))*elevation/via_unit; elevation=-0.4; }`],
  ['v_color*=opacity;', `v_color*=opacity; via_wall=vec4(float(a_normal_ed.w)*via_unit,elevation,via_flat?2.0:normal.z==0.0?1.0:0.0,gl_Position.w); if(!via_flat) gl_Position.z+=via_depth.x*via_one.x/gl_Position.w;`],
];
const FRAGMENT = [
  ['void main() {fragColor=v_color;', `precision highp float; precision highp int;
uniform vec4 via_fog; uniform vec4 via_city; uniform vec3 via_haze; uniform vec3 via_glass; uniform vec3 via_weather; uniform vec3 via_cover; in vec4 via_wall; in highp vec2 via_at; flat in vec2 via_one;${HAZE}
float via_hash(vec2 p) { vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// One size of window: its glass, then the light coming through it. \`close\` adds what shows from the street.
mat2x4 via_pane(vec2 q, vec2 soft, vec2 open, float lit, float close) {
  vec2 cell=floor(q), at=fract(q)-0.5, m=1.0-smoothstep(open-soft,open+soft,abs(at)); float seed=floor(via_one.x*83.0)*7.0;
  float one=via_hash(cell+seed), two=via_hash(cell.yx+seed+3.7), row=via_hash(vec2(cell.y,seed+11.0)), up=clamp(at.y/open.y*0.5+0.5,0.0,1.0);
  float blind=step(1.0-0.7*via_hash(cell+seed+5.0),up), room=mix(1.0,mix(0.68,1.15,up)*mix(1.0,0.8,blind),close);
  vec3 glass=via_glass*(1.0+close*(0.35*(up-0.5)+0.25*(two-0.5))), lamp=mix(vec3(1.0,0.70,0.38),vec3(1.0,0.90,0.74),two)*(0.46+0.54*two*two)*room;
  return mat2x4(vec4(glass,1.0)*m.x*m.y, vec4(lamp,1.0)*m.x*m.y*step(one,lit*(0.5+row))); }
vec4 via_face(vec4 c) {
  if(via_at!=clamp(via_at,0.0,8192.0)) discard; // tiles overlap at their edges: draw every wall once
  float far=hazeAt(via_fog,via_wall.w); if(via_wall.z>1.5) return c*(1.0-far);
  vec3 to=c.rgb; float dark=via_city.z, own=via_one.x, tall=via_one.y, y=via_wall.y;
  if(via_wall.z>0.5) {
    to*=0.86+0.14*smoothstep(0.0,min(tall,14.0),y);
    if(tall>2.4) {
      // Towers of glass, offices with bands of windows, flats and houses; shops at street level.
      bool shop=tall>8.0&&y<4.3, sheer=tall>45.0&&own<0.5, band=tall>10.0&&own<0.42; float foot=tall>8.0?4.3:0.0;
      vec2 size=shop?vec2(3.7,4.3):sheer?vec2(1.55,3.7):band?vec2(1.7,3.7):tall>10.0?vec2(2.9,3.2):vec2(3.1,2.9), open=shop?vec2(0.465,0.36):sheer?vec2(0.47,0.42):band?vec2(0.48,0.27):tall>10.0?vec2(0.27+0.12*fract(own*9.0),0.28):vec2(0.17,0.21);
      // Windows double in size with distance, so they stay a few pixels wide and never shimmer.
      vec2 p=vec2(via_wall.x,y-(shop?0.0:foot))/size, soft=fwidth(p)*0.75; float m=max(length(dFdx(p)),length(dFdy(p))), lod=max(0.0,log2(m*2.6)), k=floor(lod), close=1.0-smoothstep(0.02,0.2,m);
      float lit=(shop?0.85:via_city.y*(0.45+1.1*fract(own*7.0)))*dark;
      mat2x4 a=via_pane(p*exp2(-k),soft*exp2(-k),open,lit,close), b=via_pane(p*exp2(-k-1.0),soft*exp2(-k-1.0),open,lit,close); vec4 glass=mix(a[0],b[0],lod-k), lamp=mix(a[1],b[1],lod-k);
      float edge=1.0-smoothstep(tall-1.0,tall-0.8,y), bare=mix(sheer?0.92:0.8,sheer?0.32:0.16,smoothstep(0.4,2.6,lod))*edge; // a plain rim along the roof
      if(shop) to*=1.0-0.28*close*step(3.75,y);
      to=mix(to,glass.rgb/max(glass.a,0.001),glass.a*bare); lamp*=edge*(1.0-0.45*smoothstep(1.0,4.0,lod));
      to=to*(1.0-0.75*lamp.a)+lamp.rgb*(shop?1.1:0.95)*(0.4+0.6*dark);
      to*=1.0+0.07*(1.0-edge);
    }
  } else to=mix(to*(tall<9.0?mix(vec3(1.01,0.98,0.94),vec3(0.95,0.98,1.0),own):vec3(0.97+0.08*own)),via_cover,via_weather.y*(0.82-0.25*own)); // snow stays on roofs
  return vec4(mix(to,via_haze,far),c.a); }
void main() {fragColor=via_face(v_color);`],
];
const swap = (text, pairs) => pairs.reduce((s, [a, b]) => s.replace(a, () => b), text);
/** Our additions to one shader's text; any other shader comes back unchanged. */
export function dress(text) {
  if (VERTEX.every(([a]) => text.includes(a))) return swap(text, VERTEX);
  return text.includes('WALL_AMBIENT_OCCLUSION') && text.includes(FRAGMENT[0][0]) ? swap(text, FRAGMENT) : text;
}

/** Call once on MapLibre's context before it draws. Returns a function that hands the shaders this frame's `air`. */
export function dressBuildings(gl) {
  const { shaderSource, linkProgram } = gl, ours = new Map();
  const fill = (p, at) => { gl.useProgram(p); for (const [name, where] of at) gl[`uniform${air[name].length}fv`](where, air[name]); };
  gl.shaderSource = (shader, text) => shaderSource.call(gl, shader, dress(text));
  gl.linkProgram = (p) => {
    linkProgram.call(gl, p);
    const at = Object.keys(air).map((name) => [name, gl.getUniformLocation(p, `via_${name}`)]).filter(([, where]) => where);
    if (!at.length) return;
    const was = gl.getParameter(gl.CURRENT_PROGRAM); ours.set(p, at); fill(p, at); gl.useProgram(was);
  };
  return () => { for (const [p, at] of ours) if (gl.isProgram(p)) fill(p, at); else ours.delete(p); };
}
