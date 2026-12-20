import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh, MeshBasicMaterial,
  Object3D, RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3
} from 'three'

// NASA Scientific Visualization Studio, CGI Moon Kit (LROC WAC, LOLA).
// https://science.nasa.gov/svs/cgi-moon-kit/ — 0° at the central meridian.
// The 16 px/° TIF was resampled to 3072×1536 and remapped from ±11 km to [0,1].
// IAU Gazetteer: https://planetarynames.wr.usgs.gov/Feature/{id}, longitude positive east.
const catalog = [
  { id: 4757, name: 'Plato', lat: 51.62, lon: -9.38, km: 100.68 },
  { id: 1296, name: 'Copernicus', lat: 9.62, lon: -20.08, km: 96.07 },
  { id: 6163, name: 'Tycho', lat: -43.30, lon: -11.22, km: 85.29 },
  { id: 1236, name: 'Clavius', lat: -58.62, lon: -14.73, km: 230.77 }
]
const lunarRadius = 1737.4
const { degToRad } = MathUtils

// Keep the illumination in view space so a turn moves the terrain through the terminator.
const vertexShader = `
  uniform sampler2D terrain;
  uniform float eclipse;
  varying vec2 uvMoon;
  varying vec3 radial;
  varying vec3 east;
  void main() {
    uvMoon = uv;
    float height = texture2D(terrain,uv).r - 0.5;
    float r = 0.5 + height * (11.0/1737.4) * (1.0-eclipse);
    radial = normalMatrix * normal;
    east = normalMatrix * vec3(normal.z,0.,-normal.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(normal*r,1.);
  }
`
const fragmentShader = `
  uniform sampler2D terrain;
  uniform sampler2D albedo;
  uniform vec3 sunlight;
  uniform float eclipse;
  varying vec2 uvMoon;
  varying vec3 radial;
  varying vec3 east;
  void main() {
    vec3 n = normalize(radial);
    vec3 tangent = normalize(east);
    vec3 north = cross(n,tangent);
    vec2 px = 1.0/vec2(textureSize(terrain,0));
    // Central differences on the sphere, with longitude scale corrected for latitude.
    float dx = texture2D(terrain,uvMoon+vec2(px.x,0.)).r - texture2D(terrain,uvMoon-vec2(px.x,0.)).r;
    float dy = texture2D(terrain,uvMoon+vec2(0.,px.y)).r - texture2D(terrain,uvMoon-vec2(0.,px.y)).r;
    float span = max(.19,sin(3.141593*uvMoon.y));
    vec3 surface = normalize(n - 6.7*(dx/span*tangent + dy*north));
    vec3 sun = normalize(sunlight);
    float incidence = max(dot(surface,sun),0.);
    float direct = smoothstep(-.16,.19,dot(n,sun));
    float brightness = mix(incidence,2.*incidence/(incidence+max(.18,n.z)),.52);
    vec3 rock = texture2D(albedo,uvMoon).rgb;
    rock = mix(vec3(dot(rock,vec3(.21,.72,.07))),rock,.52);
    vec3 light = vec3(1.,.945,.84) * pow(rock,vec3(1.37)) * brightness * direct * 1.52;
    vec3 earthshine = rock * vec3(.014,.015,.017) * (.44+.56*n.z);
    // An opaque disc crosses the Moon and leaves a narrow annulus at totality.
    float r = length(n.xy);
    vec2 offset = vec2(1.90,-.59) * (1.0-eclipse);
    float mask = 1. - smoothstep(.975,.989,length(n.xy-offset));
    vec3 shade = mix(light+earthshine,vec3(.003,.003,.004),mask);
    float ring = smoothstep(.984,.997,r)*smoothstep(.59,.98,eclipse);
    gl_FragColor = vec4(mix(shade,vec3(.94,.91,.85),ring),1.);
    #include <colorspace_fragment>
  }
`

const samples = 112
function chalk(km: number, phase: number, edge = 0) {
  const pos: number[] = [], idx: number[] = []
  const radius = km / (4 * lunarRadius) + .002
  for (let i = 0; i <= samples; i++) {
    const a = i / samples * 6.64 + phase
    const radiusAt = radius * (1 + .044 * Math.sin(3 * a) + .021 * Math.cos(11 * a))
    const width = edge + .00235 + .00046 * Math.cos(5*a) + .00032 * Math.sin(23*a + phase)
    for (const r of [radiusAt - width, radiusAt + width]) pos.push(r * Math.cos(a),r * Math.sin(a),0)
    const j = i * 2
    if (i) idx.push(j-2,j-1,j,j,j-1,j+1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  return geo
}

export function createMoon() {
  const root = new Group()
  const orbit = new Group()
  const loader = new TextureLoader()
  const base = import.meta.env.BASE_URL.replace(/\/$/, '') + '/media/'
  const sun = new Vector3()
  const eclipse = { value: 0 }
  const globe = new Mesh(
    new SphereGeometry(.5, 192, 96).rotateY(-Math.PI / 2),
    new ShaderMaterial({
      vertexShader, fragmentShader, toneMapped: false,
      uniforms: { terrain: { value: null }, albedo: { value: null }, sunlight: { value: sun }, eclipse }
    })
  )
  orbit.add(globe)
  orbit.visible = false
  root.add(orbit)
  const ready = Promise.all([
    loader.loadAsync(base+'moon-height.webp'),
    loader.loadAsync(base+'moon-surface.webp')
  ]).then(([height, surface]) => {
    height.wrapS = surface.wrapS = RepeatWrapping
    surface.colorSpace = SRGBColorSpace
    globe.material.uniforms.terrain.value = height
    globe.material.uniforms.albedo.value = surface
    orbit.visible = true
  })
  const paint = new MeshBasicMaterial({ color: 0xfff8de, side: DoubleSide, toneMapped: false })
  const edge = new MeshBasicMaterial({ color: 0x463d33, side: DoubleSide, toneMapped: false })
  const marks = catalog.map(({name, km, lat, lon}, i) => {
    const normal = new Vector3().setFromSphericalCoords(1, degToRad(90-lat), degToRad(lon))
    const anchor = new Object3D()
    anchor.position.copy(normal).multiplyScalar(.502)
    anchor.quaternion.setFromUnitVectors(new Vector3(0,0,1), normal)
    const stroke = new Mesh(chalk(km, i * 1.75),paint)
    const outline = new Mesh(chalk(km,i * 1.75,.0011),edge)
    outline.position.z = -.00012
    anchor.add(outline,stroke)
    orbit.add(anchor)
    return {name, km, anchor, stroke, outline, shown: 0}
  })
  function update(o:{spin:number,up:number,roll:number,eclipse:number,show:number[]}) {
    eclipse.value = o.eclipse
    root.rotation.z = o.roll
    orbit.rotation.y = -.43 + .74 * o.spin
    orbit.rotation.x = .085 * o.spin
    orbit.rotation.z = .08 - .24 * o.spin
    sun.set(-.72-.06*o.up,.68-.44*o.spin+.36*o.up,.32+.44*o.spin-.44*o.up)
    marks.forEach((mark,i)=>{
      const amount=mark.shown=o.show[i]
      mark.anchor.visible=amount>.005
      mark.stroke.geometry.setDrawRange(0,6*Math.floor(amount*samples))
      mark.outline.geometry.setDrawRange(0,mark.stroke.geometry.drawRange.count)
    })
  }
  return { root, marks, ready, update }
}
