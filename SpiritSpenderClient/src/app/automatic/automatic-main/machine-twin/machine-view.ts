import {
  DirectionalLight, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PositionDto } from '../../../shared/types/position-dto';
import { MachineModel } from './machine-model';

/** Where to put the button of a glass, in pixels */
export interface GlassPlace {
  x: number;
  y: number;
  size: number;
}

const START = { turn: -4, height: 44 };
const LIMITS = { turn: 50, minHeight: 18, maxHeight: 68 };

/** From this width on there is room for the control cabinet, otherwise it is cut off */
const WIDTH_WITH_CABINET = 520;

/** Everything that has to be visible, wherever the bottle stands */
const CORNERS = [
  [-125, -75, 205], [365, -75, 205], [-125, 215, 205], [365, 215, 205], [-125, 215, -110], [365, 215, -110],
  [-40, 402, 0], [275, 402, 0], [-95, 330, -60]
].map(([x, y, z]) => new Vector3(x, y, z));
const CABINET_CORNERS = [[-292, -67, 185], [-292, 187, 185], [-292, 187, -85]].map(([x, y, z]) => new Vector3(x, y, z));

/** Draws the model, but only when something has changed */
export class MachineView {
  readonly model: MachineModel;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(24, 1, 100, 6000);
  private readonly target = new Vector3(120, 100, 60);
  private turn = START.turn;
  private height = START.height;
  private width = 0;
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Throws an error if the browser has no WebGL */
  constructor(canvas: HTMLCanvasElement, private readonly cameraMoved: () => void) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = NeutralToneMapping;

    this.model = new MachineModel(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.scene.add(this.model.root);
    this.addLight();
    this.addPhoto();
  }

  resize(width: number, height: number): void {
    if (width === 0 || height === 0) {
      return;
    }
    this.width = width;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.placeCamera();
  }

  /** Turns the machine by the given way of the pointer in pixels */
  drag(x: number, y: number): void {
    this.turn = MathUtils.clamp(this.turn - x * 0.35, -LIMITS.turn, LIMITS.turn);
    this.height = MathUtils.clamp(this.height + y * 0.25, LIMITS.minHeight, LIMITS.maxHeight);
    this.placeCamera();
  }

  placeOf({ x, y }: PositionDto): GlassPlace {
    const { width, height } = this.renderer.domElement.getBoundingClientRect();
    const center = new Vector3(x.Value, 10, y.Value);
    const side = center.clone().add(new Vector3(34, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(this.turn)));
    center.project(this.camera);
    side.project(this.camera);
    return {
      x: (center.x + 1) / 2 * width,
      y: (1 - center.y) / 2 * height,
      size: (side.x - center.x) * width
    };
  }

  /** Draws as soon as possible, and again as long as something moves */
  invalidate(): void {
    if (this.frame === 0) {
      this.frame = requestAnimationFrame(() => this.draw());
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.model.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  private draw(): void {
    this.frame = 0;
    clearTimeout(this.timer);
    const nextChange = this.model.update(performance.now());
    this.renderer.render(this.scene, this.camera);
    if (nextChange === 0) {
      this.invalidate();
    } else if (nextChange !== undefined) {
      this.timer = setTimeout(() => this.invalidate(), nextChange);
    }
  }

  /** Moves the camera so that the machine fills the picture from every direction */
  private placeCamera(): void {
    const corners = this.width >= WIDTH_WITH_CABINET ? [...CORNERS, ...CABINET_CORNERS] : CORNERS;
    const direction = new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(90 - this.height), MathUtils.degToRad(this.turn));
    const halfHeight = Math.tan(MathUtils.degToRad(this.camera.fov / 2));
    let distance = 1500;

    // Each round gets closer, because the perspective changes with the distance
    for (let round = 0; round < 6; round++) {
      this.camera.position.copy(this.target).addScaledVector(direction, distance);
      this.camera.lookAt(this.target);
      this.camera.updateMatrixWorld();
      this.camera.updateProjectionMatrix();

      const points = corners.map(corner => corner.clone().project(this.camera));
      const [left, right] = [Math.min(...points.map(({ x }) => x)), Math.max(...points.map(({ x }) => x))];
      const [bottom, top] = [Math.min(...points.map(({ y }) => y)), Math.max(...points.map(({ y }) => y))];
      const [toRight, toTop] = [new Vector3(), new Vector3()];
      this.camera.matrixWorld.extractBasis(toRight, toTop, new Vector3());
      this.target
        .addScaledVector(toRight, (left + right) / 2 * distance * halfHeight * this.camera.aspect)
        .addScaledVector(toTop, (bottom + top) / 2 * distance * halfHeight);
      distance *= Math.max(right - left, top - bottom) / 2 / 0.97;
    }
    this.camera.position.copy(this.target).addScaledVector(direction, distance);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();

    this.cameraMoved();
    this.invalidate();
  }

  private addLight(): void {
    const generator = new PMREMGenerator(this.renderer);
    this.scene.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    generator.dispose();

    this.scene.add(new HemisphereLight('#ffffff', '#b79a6c', 0.2));
    const sun = new DirectionalLight('#fff4e0', 1.7);
    sun.position.set(420, 900, 620);
    sun.target.position.set(100, 0, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 1.5;
    Object.assign(sun.shadow.camera, { left: -520, right: 520, top: 520, bottom: -420, near: 200, far: 2200 });
    this.scene.add(sun, sun.target);

    const table = new Mesh(new PlaneGeometry(4000, 4000), new ShadowMaterial({ opacity: 0.22 }));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -75;
    table.receiveShadow = true;
    this.scene.add(table);
  }

  /** The photo of the dev team sticks on the real control cabinet as well */
  private addPhoto(): void {
    new TextureLoader().load('assets/images/SpiritSpenderDevTeam.jpg', texture => {
      texture.colorSpace = SRGBColorSpace;
      // A square from the middle
      const part = 600 / 873;
      texture.repeat.set(part, 1);
      texture.offset.set((1 - part) / 2, 0);
      const photo = new Mesh(new PlaneGeometry(70, 70), new MeshBasicMaterial({ map: texture }));
      photo.position.set(-208, 99, 187.5);
      this.model.root.add(photo);
      this.invalidate();
    });
  }
}
