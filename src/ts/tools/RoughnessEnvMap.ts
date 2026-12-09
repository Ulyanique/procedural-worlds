import * as THREE from 'three';

import AbstractEnvMap, { type EnvMapRenderProps } from './AbstractEnvMap';

import vertShader from '!raw-loader!glslify-loader!../shaders/texture.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/roughnessMap.frag';

export default class RoughnessEnvMap extends AbstractEnvMap {
  protected setupMaterials(): void {
    for (let i = 0; i < 6; i += 1) {
      this.materials.push(
        new THREE.ShaderMaterial({
          uniforms: {
            index: { value: i },
            seed: { value: 0 },
            resolution: { value: 0 },
            waterLevel: { value: 0 },
            heightMap: { value: new THREE.Texture() },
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
    for (let i = 0; i < 6; i += 1) {
      const { uniforms } = this.materials[i];
      uniforms.seed.value = props.seed;
      uniforms.resolution.value = props.resolution;
      uniforms.waterLevel.value = props.waterLevel;
      uniforms.heightMap.value = heightMaps[i];
      this.materials[i].needsUpdate = true;
    }
  }
}
