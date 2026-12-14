import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export interface ExportResult {
  filename: string;
  sizeKB: number;
}

/**
 * Exports the complete 3D Krisbow KW18-620 Jet Hand Dryer model to a clean,
 * standards-compliant binary glTF 2.0 (.glb) file with embedded PBR textures.
 */
export async function exportDryerToGLB(
  dryerRoot: THREE.Group,
  filename = 'krisbow-kw18-620-jet-hand-dryer.glb'
): Promise<ExportResult> {
  const exporter = new GLTFExporter();

  // Temporarily hide invisible raycast proxy & PointLights so exported GLB stays pure geometry
  const hiddenNodes: { obj: THREE.Object3D; prevVisible: boolean }[] = [];
  dryerRoot.traverse((child) => {
    if (
      child.name === 'HandSensorRaycastZone' ||
      child instanceof THREE.PointLight
    ) {
      hiddenNodes.push({ obj: child, prevVisible: child.visible });
      child.visible = false;
    }
  });

  try {
    const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        dryerRoot,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
          } else {
            reject(new Error('GLTFExporter did not return binary GLB data.'));
          }
        },
        (error) => {
          reject(error instanceof Error ? error : new Error(String(error)));
        },
        {
          binary: true,
          onlyVisible: true,
          embedImages: true,
          maxTextureSize: 1024,
        }
      );
    });

    const blob = new Blob([arrayBuffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 3000);

    return {
      filename,
      sizeKB: Math.round(arrayBuffer.byteLength / 1024),
    };
  } finally {
    hiddenNodes.forEach(({ obj, prevVisible }) => {
      obj.visible = prevVisible;
    });
  }
}
