import {
  BoxGeometry, Color, DynamicDrawUsage, Euler, Float32BufferAttribute, Group,
  InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Plane, PlaneGeometry, Quaternion, Ray, ShaderMaterial, SRGBColorSpace, TextureLoader,
  Vector3, type Raycaster,
} from 'three'

export const counts = [58,31,57,55,55,54,60,56,58,62,58,69,67,66,71,66,75,69,61]
const total = counts.reduce((sum, n) => sum + n, 0)
const { smoothstep, lerp } = MathUtils
const step = .025, yaw = -.345, pitch = Math.atan(1 / (3 * Math.cos(yaw)))
const elevation = step * Math.cos(pitch) / 3
const baseY = -.295
const ink = new Color(0x595751), paper = new Color(0xeee7d7), red = new Color(0xe84125)
const stackTurn = new Quaternion().setFromEuler(new Euler(pitch, yaw, 0))
const forward = new Vector3(0,0,1)

function positions() {
  // Seed the packing once: the same scroll offset must give the same pose in both directions.
  let seed = 854
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const cells: {x:number, y:number, z:number, cost:number}[] = []
  for (let x = -16; x <= 16; ++x) {
    for (let z = -6; z <= 6; ++z) {
      const cost = Math.hypot(x / 16, z / 6) + .09 * Math.sin(x*.71 + z*.5)
      for (let y = 0; y < 15; ++y) cells.push({ x, y, z, cost: cost + y/11 + random()*.085 })
    }
  }
  cells.sort((a,b) => a.cost-b.cost)
  cells.length = total
  for (let i = total-1; i > 0; i--) {
    const j = Math.floor(random()*(i+1))
    const cell = cells[j]
    cells[j] = cells[i]
    cells[i] = cell
  }
  let id = 0
  return counts.flatMap((count, column) => Array.from({length: count}, (_, row) => {
    const {x,y,z} = cells[id]
    const scatter = random()
    const pile = new Vector3(x*.029, y*.029, z*.032).applyAxisAngle(new Vector3(1,0,0), .46)
    pile.y -= .135
    pile.x += (random()-.5)*.006
    const pileTurn = new Quaternion().setFromEuler(
      new Euler(.46+random()*.23,random()*1.5, (random()-.5)*.31)
    )
    // A stack three cubes deep. At this angle each additional cube adds precisely
    // 1/3 of the projected height of a layer, including the final incomplete row.
    const stack = new Vector3(0, Math.floor(row/3)*step,(1-row%3)*step)
      .applyQuaternion(stackTurn)
    stack.x += (column-9)/19
    stack.y += baseY + elevation
    const normal = new Vector3().setFromSphericalCoords(
      1,Math.acos(1-2*(id+.5)/total),id*Math.PI*(3-Math.sqrt(5))
    )
    const shellTurn = new Quaternion().setFromUnitVectors(forward,normal)
    id++
    return {
      column, row, pile, pileTurn, stack, shellTurn, shell:normal.multiplyScalar(.47),
      lift: .05 + .15*scatter,
      delay: .087*column/18 + .04*row/count + scatter*.03,
      scatter, featured: column===9 && row===count-1,
      pileTint: scatter > .953 ? red : scatter > .71 ? ink : paper,
      tone: .8 + .2*random(),
    }
  }))
}

// Very soft contact shadow at the foot of the heap, changing into 19 long shadows.
function shadowPlane() {
  const geo = new PlaneGeometry(1.16,.41)
  const material = new ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms: { align:{value:0}, alpha:{value:1} },
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform float align;
      uniform float alpha;
      void main(){
        float pile = 1.-smoothstep(.0,1.,length((coord-vec2(.02,.05))*vec2(1.76,6.6)));
        float y = coord.y+.105;
        float x = coord.x-y*.53;
        float along = (1.-smoothstep(0.,.132,y))*smoothstep(-.018,.0,y);
        float dx = abs(fract(19.*x+.5)-.5);
        float stripe = (1.-smoothstep(.18-y,.42+y,dx))*(1.-smoothstep(.47,.52,abs(x)));
        float shade = mix(.36*pile,.23*along*stripe,align);
        gl_FragColor = vec4(.008,.006,.003,alpha*shade);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new Mesh(geo,material)
  mesh.position.set(0,-.2,-.31)
  return mesh
}

function blocks() {
  const geometry = new BoxGeometry(1,1,1)
  const { position, normal } = geometry.attributes
  const tint = []
  for (let i=0; i < position.count; i++) {
    const face = normal.getY(i) > 0 ? 1 : normal.getX(i) !== 0 ? .32 : .95
    const ao = face * (position.getY(i) < 0 ? .72 : 1)
    tint.push(ao,ao,ao)
  }
  geometry.setAttribute('color',new Float32BufferAttribute(tint,3))
  const cubes = new InstancedMesh(geometry,new MeshStandardMaterial({
    roughness:.74,metalness:.04,vertexColors:true,
  }),total)
  cubes.instanceMatrix.setUsage(DynamicDrawUsage)
  cubes.frustumCulled = false
  return cubes
}

export function createBank() {
  const root = new Group()
  const shadow = shadowPlane()
  const cubes = blocks()
  const items = positions()
  const screen = new Group()
  const plate = new Mesh(new BoxGeometry(1,.633,.012),new MeshBasicMaterial({ color:0x191816 }))
  const photo = new Mesh(new PlaneGeometry(.977,.977/1.6),new MeshBasicMaterial({toneMapped:false}))
  photo.position.z = .0061
  const ready = new TextureLoader()
    .loadAsync(import.meta.env.BASE_URL.replace(/\/$/,'')+'/media/matbank.webp')
    .then(image => {
      image.colorSpace = SRGBColorSpace
      image.anisotropy = 4
      photo.material.map = image
      photo.material.needsUpdate = true
    })
  screen.add(plate, photo)
  root.add(shadow,cubes,screen)
  const mv = new Matrix4(), scale = new Vector3(), position = new Vector3()
  const turn = new Quaternion(), color = new Color()
  let previousT = -1, previousHover = -1, interactive = false
  const plane = new Plane(forward,0), hit = new Vector3(), ray = new Ray()
  function pick(raycaster: Raycaster): number {
    if (!interactive || !root.visible) return -1
    root.updateWorldMatrix(true,false)
    ray.copy(raycaster.ray).applyMatrix4(mv.copy(root.matrixWorld).invert())
    if (!ray.intersectPlane(plane,hit)) return -1
    const index = Math.floor((hit.x+.5)*counts.length)
    if (index < 0 || index >= counts.length) return -1
    return hit.y >= baseY-.022 && hit.y <= baseY+elevation*counts[index]+.022 ? index : -1
  }
  function update(t:number, hover = -1) {
    interactive = t >= .32 && t <= .59
    const active = interactive ? hover : -1
    if (t===previousT && active===previousHover) return
    const align = smoothstep(t,.04,.34)
    const open = smoothstep(t,.57,.67)
    const close = smoothstep(t,.83,.915)
    const show = open*(1-close)
    const launch = smoothstep(t,.83,1)
    shadow.material.uniforms.align.value = align
    shadow.material.uniforms.alpha.value = (1-open)*(1-launch)
    shadow.visible = t < .67
    shadow.scale.setScalar(1-.42*open)
    shadow.position.y = -.2*shadow.scale.y
    screen.visible = show > 0
    screen.position.set(0,lerp(baseY+elevation*counts[9],0,open),.24+.09*show)
    screen.rotation.set(.21*(1-show),-.55*(1-show),-.04*Math.sin(Math.PI*show))
    screen.scale.set(.023+.977*show,.036+.964*show,1)
    cubes.visible = show < 1
    cubes.rotation.y = launch * .69
    const sameStack = t >= .34 && t <= .57 && previousT >= .34 && previousT <= .57
    previousT = t
    if (!cubes.visible || (sameStack && active===previousHover)) return
    previousHover = active
    for (let i=0; i<total; ++i) {
      const item = items[i]
      const sort = smoothstep(t,.02+item.delay,.182+item.delay)
      const flight = smoothstep(t,.83+.04*item.scatter,.965+.034*item.scatter)
      if (!sameStack) {
        position.copy(item.pile).lerp(item.stack,sort)
        position.y += item.lift*4*sort*(1-sort)
        position.multiplyScalar(1-.42*open).lerp(item.shell,flight)
        position.y += item.lift*2*flight*(1-flight)
        turn.copy(item.pileTurn).slerp(stackTurn,sort).slerp(item.shellTurn,flight)
        scale.setScalar(lerp(lerp(.026,.023,sort)*(1-.42*open),.045,flight))
        if (item.featured) scale.multiplyScalar(1-show)
        cubes.setMatrixAt(i,mv.compose(position,turn,scale))
      }
      const selected = item.column === (active < 0 ? 9 : active)
      const stackTint = selected ? red : ink
      color.copy(item.pileTint).lerp(stackTint,sort)
      if (!selected && item.row >= counts[item.column]-3) color.lerp(paper,.32*sort)
      if (selected) color.multiplyScalar(1+.48*sort)
      color.lerp(paper,flight).multiplyScalar(item.tone)
      cubes.setColorAt(i,color)
    }
    if (!sameStack) cubes.instanceMatrix.needsUpdate = true
    cubes.instanceColor!.needsUpdate = true
  }
  update(0)
  return { root, update, pick, ready }
}
