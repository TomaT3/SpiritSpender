import {
  CanvasTexture, Material, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture
} from 'three';

export const COLORS = {
  bottle: '#155c43',
  spirit: '#d17a12',
  red: '#d01c27',
  green: '#1fa85a'
};

/** Thickness of all boards in mm */
export const BOARD = 15;

function drawTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) {
    draw(context);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Repeats the texture every given number of mm. The coordinates of extruded shapes are in mm. */
function repeatEvery(texture: Texture, width: number, height: number): Texture {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / width, 1 / height);
  return texture;
}

/** Birch plywood: the surface with its grain, and the edge with its layers */
export function plywood(): [Material, Material] {
  const surface = drawTexture(1024, 512, context => {
    context.fillStyle = '#ecd2a2';
    context.fillRect(0, 0, 1024, 512);
    for (let line = 0; line < 90; line++) {
      const y = line * 5.7;
      context.strokeStyle = `rgba(150, 100, 45, ${0.05 + (line * 7 % 10) / 70})`;
      context.lineWidth = 1 + line * 3 % 4;
      context.beginPath();
      // Whole periods, so that the repeated texture has no seams
      for (let x = 0; x <= 1024; x += 16) {
        const angle = x / 1024 * Math.PI * 2;
        context.lineTo(x, y + Math.sin(angle + line / 9) * 7 + Math.sin(angle * 2 + line / 5) * 3);
      }
      context.stroke();
    }
  });
  const edge = drawTexture(8, 128, context => {
    for (let layer = 0; layer < 9; layer++) {
      context.fillStyle = layer % 2 === 0 ? '#ecd2a2' : '#9a6c39';
      context.fillRect(0, layer * 128 / 9, 8, 128 / 9 + 1);
    }
  });
  return [
    new MeshStandardMaterial({ map: repeatEvery(surface, 360, 180), roughness: 0.75 }),
    new MeshStandardMaterial({ map: repeatEvery(edge, 60, BOARD), roughness: 0.85 })
  ];
}

/** White text, so that the color of the material colors it */
export function textTexture(text: string): Texture {
  return drawTexture(256, 128, context => {
    context.fillStyle = '#ffffff';
    context.font = '112px "Saira Stencil One"';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 128, 70);
  });
}

/** Goes once around the bottle. Like on the real machine the label is upside down, because the bottle is. */
export function labelTexture(): Texture {
  return drawTexture(1024, 256, context => {
    context.fillStyle = '#f7f3e6';
    context.fillRect(0, 0, 1024, 256);
    context.fillStyle = COLORS.bottle;
    context.fillRect(0, 14, 1024, 8);
    context.fillRect(0, 234, 1024, 8);
    context.font = '130px "Saira Stencil One"';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const x of [256, 768]) {
      context.save();
      context.translate(x, 128);
      context.rotate(Math.PI);
      context.fillText('Spirit', 0, 8);
      context.restore();
    }
  });
}

export const plain = (color: string, roughness = 0.6) => new MeshStandardMaterial({ color, roughness });

export const metal = (color: string, roughness = 0.3) => new MeshStandardMaterial({ color, roughness, metalness: 0.9 });

/** See-through without the expensive transmission, which has to render the scene twice */
export const clear = (color: string, opacity: number) =>
  new MeshPhysicalMaterial({ color, opacity, transparent: true, roughness: 0.08, clearcoat: 1, depthWrite: false });
