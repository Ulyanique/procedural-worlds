import * as THREE from 'three';

import AbstractEnvMap, { type EnvMapRenderProps } from './AbstractEnvMap';

import vertShader from '!raw-loader!glslify-loader!../shaders/normalMap.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/normalMap.frag';

export default class NormalEnvMap extends AbstractEnvMap {
  protected setupMaterials(): void {
    for (let i = 0; i < 6; i += 1) {
      this.materials.push(
        new THREE.ShaderMaterial({
          uniforms: {
            resolution: { value: 0 },
            waterLevel: { value: 0 },
            heightMap: { value: new THREE.Texture() },
            textureMap: { value: new THREE.Texture() },
          },
          vertexShader: vertShader,
          fragmentShader: fragShader,
          transparent: true,
          depthWrite: false,
        })
      );
    }
  }

  updateMaterials(props: EnvMapRenderProps): void {
    const heightMaps = props.heightMaps as THREE.Texture[];
    const textureMaps = props.textureMaps as THREE.Texture[];
    for (let i = 0; i < 6; i += 1) {
      const { uniforms } = this.materials[i];
      uniforms.resolution.value = props.resolution;
      uniforms.waterLevel.value = props.waterLevel;
      uniforms.heightMap.value = heightMaps[i];
      uniforms.textureMap.value = textureMaps[i];
      this.materials[i].needsUpdate = true;
    }
  }
}
