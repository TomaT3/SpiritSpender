import {
  BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Material, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, Path, PlaneGeometry, PointLight, Shape, SphereGeometry, TorusGeometry, Vector2
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DispenserPosition, MachineState } from '../../../shared/types/machine-state';
import { PositionDto } from '../../../shared/types/position-dto';
import { PositionSettting, Quantity } from '../../../shared/types/position-settings';
import { isPositionKnown } from '../describe-machine';
import { BOARD, clear, COLORS, labelTexture, metal, plain, plywood, textTexture } from './machine-materials';
import { greenLight, Light, redLight } from './signal-lights';

/** The server reports the axis position every 100 ms. Slightly longer, so that the bottle does not stop in between. */
const AXIS_REPORT_IN_MS = 110;
const CHAMBER_FLOW_IN_MS = 1500;
const BLINK_IN_MS = 500;

const HOLE_RADIUS = 22;
const DECK_HEIGHT = 85;
const CHAMBER_BOTTOM = 112;

/** The plate presses against the dispenser from below to open it */
const PLATE_OFFSET: Record<DispenserPosition, number> = {
  ReleaseSpirit: 0,
  Home: -5,
  Undefined: -5,
  BottleChange: -11
};

/** Moves a value to its target at constant speed */
class Movement {
  private from: number;
  private start = 0;
  private duration = 0;

  constructor(private target: number) {
    this.from = target;
  }

  to(target: number, duration: number, now: number): void {
    if (target === this.target) {
      return;
    }
    this.from = this.at(now);
    this.target = target;
    this.start = now;
    this.duration = duration;
  }

  at(now: number): number {
    return this.isRunning(now) ? this.from + (this.target - this.from) * (now - this.start) / this.duration : this.target;
  }

  isRunning(now: number): boolean {
    return now < this.start + this.duration;
  }
}

/**
 * The machine in mm. X is its X axis and Z its Y axis, the origin is below the bottle when both are at 0.
 * Y is the height above the drawer with the glasses. Needs no WebGL, drawing is up to MachineView.
 */
export class MachineModel {
  readonly root = new Group();
  readonly bottle = new Group();
  readonly plate = new Group();
  readonly stream: Mesh;

  private readonly drawer = new Group();
  private readonly bridge = new Group();
  private readonly glasses = new Group();
  private readonly marker: Mesh;
  private readonly chamberFilling: Mesh;
  private readonly emergencyStop: Mesh;
  private readonly lamps: Record<'red' | 'green', { glass: MeshStandardMaterial; light: PointLight; state: Light }>;
  private readonly numbers = new Map<number, MeshBasicMaterial>();

  private readonly x = new Movement(0);
  private readonly y = new Movement(0);
  private readonly plateOffset = new Movement(PLATE_OFFSET.Undefined);
  private readonly chamberLevel = new Movement(1);
  private readonly wood = plywood();
  private readonly spirit = plain(COLORS.spirit, 0.25);
  private readonly glass = clear('#ffffff', 0.3);
  private hasPosition = false;
  private drawnPositions = '';
  private fadedMaterials: { material: Material; opacity: number; transparent: boolean }[] = [];

  constructor(private readonly blinks: boolean) {
    this.addFrame();
    this.addControlCabinet();
    this.addShark();
    this.lamps = this.addSignalTower();
    this.emergencyStop = this.addEmergencyStop();
    this.addBridge();
    const { stream, chamberFilling } = this.addBottle();
    this.stream = stream;
    this.chamberFilling = chamberFilling;

    this.marker = this.mesh(new TorusGeometry(HOLE_RADIUS + 1.5, 2, 8, 48), plain(COLORS.bottle), this.root);
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 1;
    this.marker.visible = false;

    this.root.add(this.drawer, this.glasses, this.bridge);
    this.collectFadedMaterials();
    this.setState(undefined, 0);
    this.update(0);
  }

  setGlasses(settings: readonly PositionSettting[]): void {
    const positions = JSON.stringify(settings.map(({ number, position }) => [number, position.x.Value, position.y.Value]));
    if (positions !== this.drawnPositions) {
      this.drawnPositions = positions;
      this.drawDrawer(settings);
    }

    dispose(this.glasses);
    for (const { position, quantity } of settings) {
      if (quantity !== Quantity.empty) {
        const glass = this.createGlass(quantity === Quantity.doubleShot);
        glass.position.set(position.x.Value, 0, position.y.Value);
        this.glasses.add(glass);
      }
    }
  }

  setGlassBelowBottle(glass: PositionSettting | undefined): void {
    this.marker.visible = glass !== undefined;
    if (glass) {
      this.marker.position.set(glass.position.x.Value, 1, glass.position.y.Value);
    }
    this.numbers.forEach((material, number) => material.color.set(number === glass?.number ? COLORS.bottle : '#5a3c18'));
  }

  setPosition(position: PositionDto, now: number): void {
    // Nothing to see of the way to the first position
    const duration = this.hasPosition ? AXIS_REPORT_IN_MS : 0;
    this.hasPosition = true;
    this.x.to(position.x.Value, duration, now);
    this.y.to(position.y.Value, duration, now);
  }

  setState(state: MachineState | undefined, now: number): void {
    this.lamps.red.state = redLight(state);
    this.lamps.green.state = greenLight(state);
    this.emergencyStop.position.y = state?.isEmergencyStopPressed ? -6 : 0;

    const target = state?.dispenserTarget ?? 'Undefined';
    this.plateOffset.to(PLATE_OFFSET[target], state?.dispenserDrivingTimeInMs ?? 0, now);
    const isPouring = target === 'ReleaseSpirit' && state?.dispenserPosition === 'ReleaseSpirit';
    this.stream.visible = isPouring;
    this.chamberLevel.to(isPouring ? 0.02 : 1, CHAMBER_FLOW_IN_MS, now);

    // Without a reference the drawn place is only a guess
    const isKnown = isPositionKnown(state);
    for (const { material, opacity, transparent } of this.fadedMaterials) {
      material.opacity = isKnown ? opacity : opacity * 0.2;
      if (material.transparent !== (transparent || !isKnown)) {
        material.transparent = transparent || !isKnown;
        material.needsUpdate = true;
      }
    }
  }

  /** Moves everything to its place at the given time. Returns in how many ms the next change is due, if there is one. */
  update(now: number): number | undefined {
    this.bridge.position.z = this.y.at(now);
    this.bottle.position.x = this.x.at(now);
    this.plate.position.y = this.plateOffset.at(now);
    this.chamberFilling.scale.y = this.chamberLevel.at(now);

    const isBlinkOn = !this.blinks || Math.floor(now / BLINK_IN_MS) % 2 === 0;
    for (const { glass, light, state } of Object.values(this.lamps)) {
      const isOn = state === 'on' || (state === 'blinking' && isBlinkOn);
      glass.emissiveIntensity = isOn ? 1.1 : 0;
      light.visible = isOn;
    }

    if ([this.x, this.y, this.plateOffset, this.chamberLevel].some(movement => movement.isRunning(now))) {
      return 0;
    }
    const isBlinking = this.blinks && Object.values(this.lamps).some(({ state }) => state === 'blinking');
    return isBlinking ? BLINK_IN_MS - now % BLINK_IN_MS : undefined;
  }

  dispose(): void {
    dispose(this.root);
  }

  private mesh(geometry: BufferGeometry, material: Material | Material[], parent: Object3D, x = 0, y = 0, z = 0): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    const isClear = !Array.isArray(material) && material.transparent;
    mesh.castShadow = !isClear;
    mesh.receiveShadow = !isClear;
    parent.add(mesh);
    return mesh;
  }

  /** A box from its edges, because the machine is easier to describe that way */
  private box(material: Material, parent: Object3D, x: [number, number], y: [number, number], z: [number, number]): Mesh {
    return this.mesh(new BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0]), material, parent,
      (x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2);
  }

  /** Between two heights */
  private cylinder(material: Material, parent: Object3D, radius: number | [top: number, bottom: number], y: [number, number], x = 0, z = 0): Mesh {
    const [top, bottom] = Array.isArray(radius) ? radius : [radius, radius];
    return this.mesh(new CylinderGeometry(top, bottom, y[1] - y[0], 32), material, parent, x, (y[0] + y[1]) / 2, z);
  }

  /** A horizontal board, its shape is seen from above */
  private board(shape: Shape, bottom: number, parent: Object3D): Mesh {
    const geometry = new ExtrudeGeometry(shape, { depth: BOARD, bevelEnabled: false, curveSegments: 32 });
    geometry.rotateX(Math.PI / 2);
    return this.mesh(geometry, this.wood, parent, 0, bottom + BOARD, 0);
  }

  private addFrame(): void {
    this.board(rectangle(-110, -100, 350, 200), -62, this.root);

    // The real deck also has a strip in front. It is left out, because it would hide the glasses.
    const deck = new Shape([
      new Vector2(-110, -100), new Vector2(350, -100), new Vector2(350, 200), new Vector2(288, 200),
      new Vector2(288, -50), new Vector2(-50, -50), new Vector2(-50, 200), new Vector2(-110, 200)
    ]);
    this.board(deck, DECK_HEIGHT, this.root);

    for (const x of [-110 - BOARD, 350]) {
      const geometry = new ExtrudeGeometry(rectangle(-205, -75, 110, 215), { depth: BOARD, bevelEnabled: false });
      geometry.rotateY(Math.PI / 2);
      this.mesh(geometry, this.wood, this.root, x, 0, 0);
    }

    const steel = metal('#c9d0d3', 0.2);
    const aluminium = metal('#aab4ba', 0.4);
    for (const [x, radius] of [[-78, 5], [316, 5], [-58, 4]]) {
      this.alongZ(steel, this.root, radius, [-85, 192], x, 112);
    }
    for (const x of [-78, 316]) {
      for (const z of [-82, 186]) {
        this.box(aluminium, this.root, [x - 13, x + 13], [100, 106], [z - 6, z + 6]);
        this.box(aluminium, this.root, [x - 8, x + 8], [106, 124], [z - 6, z + 6]);
      }
    }
  }

  private alongZ(material: Material, parent: Object3D, radius: number, z: [number, number], x: number, y: number): Mesh {
    const mesh = this.mesh(new CylinderGeometry(radius, radius, z[1] - z[0], 20), material, parent, x, y, (z[0] + z[1]) / 2);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  private alongX(material: Material, parent: Object3D, radius: number, x: [number, number], y: number, z: number): Mesh {
    const mesh = this.mesh(new CylinderGeometry(radius, radius, x[1] - x[0], 20), material, parent, (x[0] + x[1]) / 2, y, z);
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  }

  private addControlCabinet(): void {
    const plastic = plain('#c3c9c8', 0.5);
    this.mesh(new RoundedBoxGeometry(165, 255, 270, 4, 10), plastic, this.root, -209, 60, 50);
    // The photo is added by MachineView
    this.box(plain('#fbfbf8'), this.root, [-250, -166], [40, 142], [185, 186.5]);
    this.box(plain('#14181c', 0.2), this.root, [-243, -173], [64, 134], [186, 187]);
  }

  private addEmergencyStop(): Mesh {
    const stop = new Group();
    stop.position.set(-160, 187, 120);
    this.box(plain('#1d2224'), stop, [-30, 30], [0, 24], [-30, 30]);
    this.box(plain('#f1f2ef'), stop, [-30, 30], [24, 44], [-30, 30]);
    this.cylinder(plain('#1d2224'), stop, 11, [44, 56]);
    this.root.add(stop);

    const knob = new Mesh(new CylinderGeometry(19, 17, 14, 32), plain(COLORS.red, 0.35));
    knob.geometry.translate(0, 64, 0);
    knob.castShadow = true;
    stop.add(knob);
    return knob;
  }

  private addSignalTower(): MachineModel['lamps'] {
    const tower = new Group();
    tower.position.set(-78, 0, -60);
    this.root.add(tower);

    const white = plain('#f3f4f1', 0.45);
    // Held by a joint at the side wall
    this.alongX(white, tower, 17, [-32, -26], 196, 0);
    this.alongX(white, tower, 8, [-32, 0], 196, 0);
    this.alongZ(white, tower, 13, [-10, 10], 0, 196);
    this.cylinder(white, tower, 8, [196, 216]);
    this.cylinder(white, tower, 17, [214, 250]);
    this.cylinder(white, tower, 17.5, [285, 288]);
    this.cylinder(white, tower, [15, 17.5], [323, 330]);

    const lamp = (color: string, offColor: string, bottom: number) => {
      const glass = new MeshStandardMaterial({ color: offColor, emissive: color, roughness: 0.3 });
      this.cylinder(glass, tower, 17, [bottom, bottom + 35]);
      const light = new PointLight(color, 260, 420, 1);
      light.position.set(24, bottom + 17, 20);
      tower.add(light);
      return { glass, light, state: 'off' as Light };
    };
    return { green: lamp(COLORS.green, '#12422a', 250), red: lamp(COLORS.red, '#5a1216', 288) };
  }

  private addBridge(): void {
    const aluminium = metal('#b9c3ca', 0.35);
    const black = plain('#1d2224', 0.5);
    const polycarbonate = clear('#dfeeee', 0.4);

    for (const x of [-78, 316]) {
      this.box(metal('#d5dadc', 0.45), this.bridge, [x - 15, x + 15], [103, 121], [-75, -25]);
      this.box(polycarbonate, this.bridge, [x - 20, x + 24], [121, 125], [-85, -18]);
    }
    for (const [bottom, top] of [[125, 133], [137, 145]]) {
      this.box(aluminium, this.bridge, [-70, 312], [bottom, top], [-72, -52]);
    }
    this.box(metal('#7f8a90', 0.5), this.bridge, [-70, 312], [131, 139], [-70, -56]);

    // Lead screw with its motor
    this.alongX(metal('#8f999d', 0.35), this.bridge, 3.4, [-55, 312], 158, -62);
    const threadMaterial = metal('#d3d9db', 0.3);
    for (let x = -50; x < 308; x += 7) {
      this.alongX(threadMaterial, this.bridge, 4.4, [x, x + 3], 158, -62);
    }
    this.box(black, this.bridge, [-100, -64], [139, 177], [-81, -43]);
    this.box(black, this.bridge, [-64, -56], [125, 177], [-81, -43]);
    this.box(black, this.bridge, [306, 314], [125, 177], [-81, -43]);
  }

  private addBottle(): { stream: Mesh; chamberFilling: Mesh } {
    this.bridge.add(this.bottle);
    const printed = plain('#f4f4ef', 0.55);
    const chrome = metal('#e3e8ea', 0.12);
    const rod = metal('#98a2a7', 0.35);
    const glass = clear('#cfe9dd', 0.35);

    // Carriage with the clamp for the dispenser
    this.box(plain('#1d2224'), this.bottle, [-24, 24], [124, 172], [-52, -44]);
    this.box(printed, this.bottle, [-30, 30], [168, 198], [-72, -24]);
    for (const side of [-1, 1]) {
      const inner = side * 23;
      const outer = side * 33;
      this.box(printed, this.bottle, [Math.min(inner, outer), Math.max(inner, outer)], [160, 200], [-30, 14]);
      this.box(printed, this.bottle, [side * 41 - 6, side * 41 + 6], [186, 194], [-12, 8]);
      this.cylinder(printed, this.bottle, 6, [196, 222], side * 28, -8);
    }

    // Linear motor that moves the plate
    const silver = metal('#b4bdc2', 0.4);
    this.box(silver, this.bottle, [16, 66], [178, 196], [-88, -66]);
    this.cylinder(silver, this.bottle, 10, [196, 320], 28, -77);
    this.cylinder(silver, this.bottle, 14, [196, 254], 54, -77);

    this.plate.position.y = PLATE_OFFSET.Undefined;
    this.bottle.add(this.plate);
    this.mesh(new RoundedBoxGeometry(92, 11, 34, 2, 3), printed, this.plate, 0, 66, 0);
    for (const x of [-41, 41]) {
      this.cylinder(rod, this.plate, 2.2, [66, 246], x);
      this.cylinder(rod, this.plate, 5, [71, 74], x);
      this.cylinder(rod, this.plate, 5, [208, 214], x);
    }

    // Dispenser: spout, measuring chamber and collar
    this.cylinder(chrome, this.bottle, [10, 7], [72, CHAMBER_BOTTOM]);
    this.mesh(lathe([[10, CHAMBER_BOTTOM], [17, 162]]), glass, this.bottle);
    this.cylinder(chrome, this.bottle, 21, [162, 172]);
    this.cylinder(chrome, this.bottle, 19, [172, 174]);
    this.cylinder(chrome, this.bottle, 21, [174, 186]);
    const filling = new CylinderGeometry(15, 8.500, 46, 32);
    filling.translate(0, 23, 0);
    const chamberFilling = this.mesh(filling, this.spiritOnBridge(), this.bottle, 0, CHAMBER_BOTTOM + 1, 0);

    // The bottle stands on its head
    this.mesh(lathe([[12, 184], [12, 214], [15, 222], [34, 248], [38, 262], [38, 394], [33, 402], [0, 402]]),
      clear('#1f7a5a', 0.5), this.bottle);
    this.mesh(lathe([[0, 186], [10, 186], [10, 215], [13, 224], [32, 250], [36, 263], [36, 372], [0, 372]]),
      this.spiritOnBridge(), this.bottle);
    const label = new MeshStandardMaterial({ map: labelTexture(), roughness: 0.8 });
    this.mesh(new CylinderGeometry(38.6, 38.6, 74, 48, 1, true), label, this.bottle, 0, 322, 0).rotation.y = -Math.PI / 2;

    const streamGeometry = new CylinderGeometry(1.8, 1.4, 62, 12);
    const stream = this.mesh(streamGeometry, this.spiritOnBridge(), this.bottle, 0, 41, 0);
    stream.visible = false;
    return { stream, chamberFilling };
  }

  /** Not the same material as in the glasses, because it fades together with the bottle */
  private spiritOnBridge(): Material {
    return plain(COLORS.spirit, 0.25);
  }

  private addShark(): void {
    const shark = new Group();
    const skin = plain('#3f5358', 0.5);
    const body = this.mesh(new SphereGeometry(1, 24, 16), skin, shark);
    body.scale.set(19, 17, 52);
    const belly = this.mesh(new SphereGeometry(1, 24, 16), plain('#b9c0bb', 0.6), shark, 0, -3, 2);
    belly.scale.set(17, 15, 49);

    const mouth = this.mesh(new SphereGeometry(1, 20, 14), plain('#a3222c', 0.5), shark, 0, -3, 40);
    mouth.scale.set(13, 10, 12);
    const throat = this.mesh(new SphereGeometry(1, 16, 12), plain('#1a0506'), shark, 0, -3, 45);
    throat.scale.set(9.5, 7, 8);
    const tooth = new ConeGeometry(1.5, 4.5, 6);
    const ivory = plain('#fffdf2', 0.4);
    for (let index = 0; index < 14; index++) {
      const angle = index / 14 * Math.PI * 2;
      const isUpper = Math.sin(angle) > 0;
      this.mesh(tooth, ivory, shark, Math.cos(angle) * 10.5, -3 + Math.sin(angle) * 7.5, 48).rotation.x = isUpper ? Math.PI : 0;
    }
    for (const side of [-1, 1]) {
      this.mesh(new SphereGeometry(2, 12, 8), plain('#0b0d0e', 0.1), shark, side * 14, 7, 30);
      const fin = this.mesh(new ConeGeometry(9, 30, 4), skin, shark, side * 22, -8, 4);
      fin.scale.z = 0.25;
      fin.rotation.set(-0.5, 0, side * -1.9);
    }
    const dorsal = this.mesh(new ConeGeometry(12, 26, 4), skin, shark, 0, 24, -6);
    dorsal.scale.x = 0.22;
    dorsal.rotation.x = -0.35;
    for (const [height, angle] of [[12, -0.8], [-7, -2.3]]) {
      const tail = this.mesh(new ConeGeometry(8, 30, 4), skin, shark, 0, height, -60);
      tail.scale.x = 0.25;
      tail.rotation.x = angle;
    }
    shark.position.set(306, 16, 120);
    shark.rotation.y = -0.22;
    this.root.add(shark);
  }

  private drawDrawer(settings: readonly PositionSettting[]): void {
    dispose(this.drawer, this.wood);
    this.numbers.clear();

    const shape = rectangle(-106, -80, 346, 203);
    for (const { position } of settings) {
      const hole = new Path();
      hole.absarc(position.x.Value, position.y.Value, HOLE_RADIUS, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    this.board(shape, -BOARD, this.drawer);

    const shade = new MeshBasicMaterial({ color: '#3d2812' });
    for (const { number, position } of settings) {
      // Below the holes it is dark
      const bottom = new Mesh(new CircleGeometry(HOLE_RADIUS + 1, 32), shade);
      bottom.rotation.x = -Math.PI / 2;
      bottom.position.set(position.x.Value, -BOARD + 0.5, position.y.Value);
      this.drawer.add(bottom);

      const material = new MeshBasicMaterial({ map: textTexture(`${number}`), color: '#5a3c18', transparent: true, depthWrite: false });
      this.numbers.set(number, material);
      const text = new Mesh(new PlaneGeometry(44, 22), material);
      text.rotation.x = -Math.PI / 2;
      text.position.set(position.x.Value, 0.6, position.y.Value + HOLE_RADIUS + 13);
      this.drawer.add(text);
    }
  }

  private createGlass(isDouble: boolean): Group {
    const [height, level] = isDouble ? [56, 42] : [38, 19];
    const bottom = -8;
    const glass = new Group();
    this.mesh(lathe([[0, 0], [17, 0], [20, height], [18.5, height], [16, 4], [0, 4]]), this.glass, glass, 0, bottom, 0);
    const rim = this.mesh(new TorusGeometry(19.2, 0.9, 8, 40), plain('#ffffff', 0.2), glass, 0, bottom + height, 0);
    rim.rotation.x = Math.PI / 2;
    const top = 16 + 2.5 * level / height;
    this.mesh(new CylinderGeometry(top, 16, level, 32), this.spirit, glass, 0, bottom + 4 + level / 2, 0);
    return glass;
  }

  private collectFadedMaterials(): void {
    const materials = new Set<Material>();
    this.bridge.traverse(object => {
      if (object instanceof Mesh) {
        materials.add(object.material as Material);
      }
    });
    this.fadedMaterials = Array.from(materials, material => ({ material, opacity: material.opacity, transparent: material.transparent }));
  }
}

function rectangle(left: number, top: number, right: number, bottom: number): Shape {
  return new Shape([new Vector2(left, top), new Vector2(right, top), new Vector2(right, bottom), new Vector2(left, bottom)]);
}

function lathe(points: [radius: number, height: number][]): LatheGeometry {
  return new LatheGeometry(points.map(([radius, height]) => new Vector2(radius, height)), 40);
}

/** Removes everything in the group and releases the memory on the graphics card. Materials to keep can be given. */
function dispose(group: Object3D, keep: readonly Material[] = []): void {
  group.traverse(object => {
    if (object instanceof Mesh) {
      (object.geometry as BufferGeometry).dispose();
      for (const material of [object.material as Material | Material[]].flat()) {
        if (!keep.includes(material)) {
          (material as MeshStandardMaterial).map?.dispose();
          material.dispose();
        }
      }
    }
  });
  group.clear();
}
