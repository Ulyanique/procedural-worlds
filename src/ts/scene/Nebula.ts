// @ts-nocheck
import * as THREE from 'three';
import NebulaEnvMap from '../tools/NebulaEnvMap';
import NebulaTexture from '../tools/NebulaTexture';

export default class Nebula extends THREE.Object3D {
  constructor() {
    super();

    this.resolution = 1024;
    this.radius = 45000;

    this.params = {
      visible: true,
      rotate: true,
      rotationSpeed: 0.0002,
      wireframe: false,
      res1: this.randRange(1.0, 3.0),
      res2: this.randRange(1.0, 3.0),
      resMix: this.randRange(1.0, 3.0),
      mixScale: this.randRange(1.0, 3.0),
      opacity: 1.0,
      showTextureMap: false,
    };

    this.nebulaTexture = new NebulaTexture();
    this.skyMap = new NebulaEnvMap();
    this.skyMaps = this.skyMap.maps;

    this.materials = [];
    for (let i = 0; i < 6; ++i) {
      this.materials.push(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xffffff),
          side: THREE.BackSide,
          transparent: true,
          opacity: this.params.opacity,
          wireframe: this.params.wireframe,
        })
      );
    }

    this.geometry = new THREE.BoxGeometry(1, 1, 1, 64, 64, 64);
    const pos = this.geometry.attributes.position.array;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.length; i += 3) {
      v.set(pos[i], pos[i + 1], pos[i + 2])
        .normalize()
        .multiplyScalar(this.radius);
      pos[i] = v.x;
      pos[i + 1] = v.y;
      pos[i + 2] = v.z;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.computeGeometry(this.geometry);
    this.sphere = new THREE.Mesh(this.geometry, this.materials);
    this.add(this.sphere);

    this.createControls();
  }

  createControls() {
    const nebulaFolder = window.gui.addFolder('Nebula');

    nebulaFolder.add(this.params, 'visible').onChange((value) => {
      this.sphere.visible = value;
    });

    nebulaFolder.add(this.params, 'rotate');
    nebulaFolder.add(this.params, 'rotationSpeed', -0.01, 0.01);

    nebulaFolder
      .add(this.params, 'opacity', 0.0, 1.0)
      .step(0.01)
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });

    nebulaFolder.add(this.params, 'wireframe').onChange((value) => {
      this.updateMaterial();
    });

    const nebulaFields = ['res1', 'res2', 'resMix', 'mixScale'];
    for (let i = 0; i < nebulaFields.length; ++i) {
      nebulaFolder
        .add(this.params, nebulaFields[i], 1.0, 3.0)
        .step(0.001)
        .listen()
        .onChange((value) => {
          this.updateMaterial();
        });
    }

    nebulaFolder.add(this.params, 'showTextureMap').onChange((value) => {
      if (this.nebulaTexture) {
        this.nebulaTexture.visibleCanvas(value);
      }
    });
  }

  update() {
    if (this.params.rotate) {
      this.rotation.y += this.params.rotationSpeed;
    }
  }

  generateTexture() {
    this.nebulaTexture.generateTexture({});
  }

  render(props = {}) {
    this.generateTexture();
    this.seed = this.randRange(0, 1000);
    this.updateMaterial();

    this.skyMap.render({
      seed: this.seed,
      resolution: this.resolution,
      res1: this.params.res1,
      res2: this.params.res2,
      resMix: this.params.resMix,
      mixScale: this.params.mixScale,
      nebulaMap: this.nebulaTexture.texture,
    });
  }

  updateMaterial() {
    for (let i = 0; i < 6; ++i) {
      const material = this.materials[i];
      material.map = this.skyMaps[i];
      material.opacity = this.params.opacity;
      material.wireframe = this.params.wireframe;
      material.needsUpdate = true;
    }
  }

  randRange(low, high) {
    const range = high - low;
    const n = window.rng() * range;
    return low + n;
  }

  computeGeometry(geometry) {
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
  }
}
