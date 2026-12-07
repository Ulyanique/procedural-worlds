import * as THREE from 'three';

import AbstractEnvMap, { type EnvMapRenderProps } from './AbstractEnvMap';

import vertShader from '!raw-loader!glslify-loader!../shaders/texture.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/textureMap.frag';

export default class TextureEnvMap extends AbstractEnvMap {
  protected setupMaterials(): void {
    for (let i = 0; i < 6; i += 1) {
      this.materials.push(
        new THREE.ShaderMaterial({
          uniforms: {
            biomeMap: { value: new THREE.Texture() },
            heightMap: { value: new THREE.Texture() },
            moistureMap: { value: new THREE.Texture() },
            waterLevel: { value: 0 },
            waterColor: { value: new THREE.Color(0.0, 0.4, 0.9) },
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
    const moistureMaps = props.moistureMaps as THREE.Texture[];
    for (let i = 0; i < 6; i += 1) {
      const { uniforms } = this.materials[i];
      uniforms.heightMap.value = heightMaps[i];
      uniforms.moistureMap.value = moistureMaps[i];
      uniforms.biomeMap.value = props.biomeMap;
      uniforms.waterLevel.value = props.waterLevel;
      uniforms.waterColor.value = props.waterColor;
      this.materials[i].needsUpdate = true;
    }
  }
}
