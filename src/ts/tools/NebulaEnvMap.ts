import * as THREE from 'three';

import AbstractEnvMap, { type EnvMapRenderProps } from './AbstractEnvMap';

import vertShader from '!raw-loader!glslify-loader!../shaders/texture.vert';
import fragShader from '!raw-loader!glslify-loader!../shaders/nebulaMap.frag';

export default class NebulaEnvMap extends AbstractEnvMap {
  protected setupMaterials(): void {
    for (let i = 0; i < 6; i += 1) {
      this.materials.push(
        new THREE.ShaderMaterial({
          uniforms: {
            index: { value: i },
            seed: { value: 0 },
            resolution: { value: 0 },
            res1: { value: 0 },
            res2: { value: 0 },
            resMix: { value: 0 },
            mixScale: { value: 0 },
            nebulaMap: { value: new THREE.Texture() },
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
    for (let i = 0; i < 6; i += 1) {
      const { uniforms } = this.materials[i];
      uniforms.seed.value = props.seed;
      uniforms.resolution.value = props.resolution;
      uniforms.res1.value = props.res1;
      uniforms.res2.value = props.res2;
      uniforms.resMix.value = props.resMix;
      uniforms.mixScale.value = props.mixScale;
      uniforms.nebulaMap.value = props.nebulaMap;
      this.materials[i].needsUpdate = true;
    }
  }
}
