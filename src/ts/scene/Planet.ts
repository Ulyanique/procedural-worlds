// @ts-nocheck
import * as THREE from 'three';

import ColorGUIHelper from '../utils/ColorGUIHelper';
import BiomeTexture from '../tools/BiomeTexture';
import Atmosphere from './Atmosphere';
import NoiseEnvMap from '../tools/NoiseEnvMap';
import TextureEnvMap from '../tools/TextureEnvMap';
import NormalEnvMap from '../tools/NormalEnvMap';
import RoughnessEnvMap from '../tools/RoughnessEnvMap';
import Clouds from './Clouds';
import Glow from './Glow';
import AtmosphereRing from './AtmosphereRing';

const BASE_WATER_COLOR = new THREE.Color(0.0, 0.4, 0.9);
const NUM_MAP_PLANE_ON_SPHERE = 6;
const PLANET_RESOLUTION = 1024;

export default class Planet extends THREE.Object3D {
  constructor(radius = 1000.0) {
    super();

    this.radius = radius;
    this.materials = [];
    this.resolution = PLANET_RESOLUTION;

    this.heightMaps = [];
    this.moistureMaps = [];
    this.textureMaps = [];
    this.normalMaps = [];
    this.roughnessMaps = [];

    this.params = {
      visible: true,
      rotate: true,
      rotationSpeed: 0.0005,
      wireframe: false,
      waterLevel: 0.2,
      waterColor: BASE_WATER_COLOR.clone(),
      roughness: 0.8,
      metalness: 0.1,
      normalScale: 4.14,
      bumpScale: 1.0,
      displacementScale: 60.0,
      displayMap: 'textureMap',
      showBiomeMap: false,
    };
    this.params.normalScaleV2 = new THREE.Vector2(this.params.normalScale, this.params.normalScale);

    // Noise params — populated on first render(), tweakable via GUI
    this.heightNoise = { res1: 1.0, res2: 1.0, resMix: 1.0, mixScale: 0.75, ridgesType: 0 };
    this.moistureNoise = { res1: 1.0, res2: 1.0, resMix: 1.0, mixScale: 0.75, ridgesType: 0 };

    this.createInnerPlanet();
    this.createOuterPlanet();

    this.createControls();
  }

  randomWaterColor() {
    const newColor = new THREE.Color();

    const hsl = BASE_WATER_COLOR.getHSL({ h: 0, s: 0, l: 0 });
    newColor.setHSL(hsl.h, hsl.s + window.rng() * 0.4 - 0.2, hsl.l + window.rng() * 0.4 - 0.2);

    return newColor;
  }

  get rotate() {
    return this.params.rotate;
  }

  createInnerPlanet() {
    this.biome = new BiomeTexture();

    this.heightMap = new NoiseEnvMap();
    this.heightMaps = this.heightMap.maps;

    this.moistureMap = new NoiseEnvMap();
    this.moistureMaps = this.moistureMap.maps;

    this.textureMap = new TextureEnvMap();
    this.textureMaps = this.textureMap.maps;

    this.normalMap = new NormalEnvMap();
    this.normalMaps = this.normalMap.maps;

    this.roughnessMap = new RoughnessEnvMap();
    this.roughnessMaps = this.roughnessMap.maps;

    this.materials = [];
    for (let i = 0; i < NUM_MAP_PLANE_ON_SPHERE; ++i) {
      this.materials.push(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0xffffff),
          wireframe: this.params.wireframe,
          roughness: this.params.roughness,
          metalness: this.params.metalness,
          normalScale: this.params.normalScaleV2,
          bumpScale: this.params.bumpScale,
          displacementScale: this.params.displacementScale,
        })
      );
    }

    this.geometry = new THREE.BoxGeometry(1, 1, 1, 192, 192, 192);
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
  }

  createOuterPlanet() {
    this.clouds = new Clouds();
    this.add(this.clouds);

    this.atmosphere = new Atmosphere();
    this.add(this.atmosphere);

    this.atmosphereRing = new AtmosphereRing();
    this.add(this.atmosphereRing);

    this.glow = new Glow();
    this.add(this.glow);
  }

  createControls() {
    const planetFolder = gui.addFolder('Planet');
    planetFolder.open();

    planetFolder.add(this.params, 'visible').onChange((value) => {
      this.sphere.visible = value;
    });

    planetFolder.add(this.params, 'rotate');
    planetFolder.add(this.params, 'rotationSpeed', -0.01, 0.01);

    planetFolder.add(this.params, 'wireframe').onChange((value) => {
      this.updateMaterial();
    });
    planetFolder
      .add(this.params, 'waterLevel', 0, 1.0)
      .listen()
      .onChange((value) => {
        this.updateTexture();
      });

    planetFolder
      .addColor(new ColorGUIHelper(this.params, 'waterColor'), 'color')
      .listen()
      .onChange((value) => {
        this.updateTexture();
      });

    const unitFields = ['roughness', 'metalness', 'bumpScale'];
    for (let i = 0; i < unitFields.length; ++i) {
      planetFolder
        .add(this.params, unitFields[i], 0.0, 1.0)
        .listen()
        .onChange((value) => {
          this.updateMaterial();
        });
    }
    planetFolder
      .add(this.params, 'displacementScale', 0.0, 200.0)
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });

    planetFolder
      .add(this.params, 'normalScale', -6.0, 6.0)
      .listen()
      .onChange((value) => {
        this.updateMaterial();
      });

    planetFolder
      .add(this.params, 'displayMap', ['textureMap', 'heightMap', 'moistureMap', 'normalMap', 'roughnessMap'])
      .onChange((value) => {
        this.updateMaterial();
      });

    planetFolder.add(this.params, 'showBiomeMap').onChange((value) => {
      if (this.biome) {
        this.biome.visibleCanvas(value);
      }
    });

    const noiseTypes = { Cloud: 0, Ridged: 1, InvRidged: 2, DomainWarp: 3 };

    const heightFolder = planetFolder.addFolder('Height Noise');
    heightFolder
      .add(this.heightNoise, 'ridgesType', noiseTypes)
      .name('type')
      .onChange(() => this.reRenderHeight());
    heightFolder
      .add(this.heightNoise, 'res1', 0.01, 25.0)
      .name('res1')
      .onChange(() => this.reRenderHeight());
    heightFolder
      .add(this.heightNoise, 'res2', 0.01, 25.0)
      .name('res2')
      .onChange(() => this.reRenderHeight());
    heightFolder
      .add(this.heightNoise, 'resMix', 0.01, 25.0)
      .name('resMix')
      .onChange(() => this.reRenderHeight());
    heightFolder
      .add(this.heightNoise, 'mixScale', 0.1, 5.0)
      .name('mixScale')
      .onChange(() => this.reRenderHeight());

    const moistureFolder = planetFolder.addFolder('Moisture Noise');
    moistureFolder
      .add(this.moistureNoise, 'ridgesType', noiseTypes)
      .name('type')
      .onChange(() => this.reRenderMoisture());
    moistureFolder
      .add(this.moistureNoise, 'res1', 0.01, 25.0)
      .name('res1')
      .onChange(() => this.reRenderMoisture());
    moistureFolder
      .add(this.moistureNoise, 'res2', 0.01, 25.0)
      .name('res2')
      .onChange(() => this.reRenderMoisture());
    moistureFolder
      .add(this.moistureNoise, 'resMix', 0.01, 25.0)
      .name('resMix')
      .onChange(() => this.reRenderMoisture());
    moistureFolder
      .add(this.moistureNoise, 'mixScale', 0.1, 5.0)
      .name('mixScale')
      .onChange(() => this.reRenderMoisture());
  }

  update() {
    if (this.params.rotate) {
      this.sphere.rotation.y += this.params.rotationSpeed;
      this.clouds.update();
    }

    this.atmosphere.update();
    this.atmosphereRing.update();
    this.glow.update();
  }

  renderUI() {
    // No-op
  }

  updateTexture() {
    // this.biome.generateTexture({waterLevel: this.params.waterLevel});
    this.textureMap.render({
      resolution: this.resolution,
      heightMaps: this.heightMaps,
      moistureMaps: this.moistureMaps,
      biomeMap: this.biome.texture,
      waterLevel: this.params.waterLevel,
      waterColor: this.params.waterColor,
    });

    this.updateMaterial();
  }

  render() {
    this.seed = this.randRange(0, 1) * 1000.0;
    this.params.waterLevel = this.randRange(0.1, 0.5);
    const rndWaterColor = this.randomWaterColor();
    this.params.waterColor.setRGB(rndWaterColor.r, rndWaterColor.g, rndWaterColor.b);

    this.clouds.resolution = this.resolution;
    this.updateNormalScaleForRes(this.resolution);

    this.biome.generateTexture({ waterLevel: this.params.waterLevel });
    this.clouds.randomize();
    this.atmosphere.randomize();
    // Tint atmosphere toward water colour for visual cohesion
    const waterHSL = this.params.waterColor.getHSL({ h: 0, s: 0, l: 0 });
    this.atmosphere.params.color.setHSL(waterHSL.h, Math.min(waterHSL.s + 0.2, 1.0), 0.6);
    this.atmosphere.updateMaterial();
    this.atmosphereRing.randomize();
    this.glow.randomize();

    let resMin = 0.01;
    let resMax = 5.0;

    this.updateMaterial();

    // GROUND
    Object.assign(this.heightNoise, {
      res1: this.randRange(resMin, resMax),
      res2: this.randRange(resMin, resMax),
      resMix: this.randRange(resMin, resMax),
      mixScale: this.randRange(0.5, 1.0),
      ridgesType: Math.floor(this.randRange(0, 4)),
    });
    this.heightMap.render({ seed: this.seed, resolution: this.resolution, ...this.heightNoise });

    this.textureMap.render({
      resolution: this.resolution,
      heightMaps: this.heightMaps,
      moistureMaps: this.moistureMaps,
      biomeMap: this.biome.texture,
      waterLevel: this.params.waterLevel,
      waterColor: this.params.waterColor,
    });

    this.roughnessMap.render({
      seed: this.seed,
      resolution: this.resolution,
      heightMaps: this.heightMaps,
      waterLevel: this.params.waterLevel,
    });

    const resMod = this.randRange(2, 5);
    resMax *= resMod;
    resMin *= resMod;

    Object.assign(this.moistureNoise, {
      res1: this.randRange(resMin, resMax),
      res2: this.randRange(resMin, resMax),
      resMix: this.randRange(resMin, resMax),
      mixScale: this.randRange(0.5, 1.0),
      ridgesType: Math.floor(this.randRange(0, 4)),
    });
    this.moistureMap.render({
      seed: this.seed * this.seed,
      resolution: this.resolution,
      ...this.moistureNoise,
    });

    this.normalMap.render({
      resolution: this.resolution,
      waterLevel: this.params.waterLevel,
      heightMaps: this.heightMaps,
      textureMaps: this.textureMaps,
    });

    // CLOUDS
    this.clouds.render({
      waterLevel: this.params.waterLevel,
    });

    window.renderQueue.addCallback(() => {
      this.updateMaterial();
    });
  }

  updateMaterial() {
    this.params.normalScaleV2.set(this.params.normalScale, this.params.normalScale);

    for (let i = 0; i < NUM_MAP_PLANE_ON_SPHERE; ++i) {
      const material = this.materials[i];
      material.wireframe = this.params.wireframe;
      material.roughness = this.params.roughness;
      material.metalness = this.params.metalness;
      material.normalScale = this.params.normalScaleV2;
      material.bumpScale = this.params.bumpScale;
      material.displacementScale = this.params.displacementScale;

      material.map = null;
      material.normalMap = null;
      material.roughnessMap = null;
      material.metalnessMap = null;
      material.displacementMap = null;
      material.bumpMap = null;

      if (this.params.displayMap === 'textureMap') {
        material.map = this.textureMaps[i];
        material.normalMap = this.normalMaps[i];
        material.roughnessMap = this.roughnessMaps[i];
        material.metalnessMap = this.roughnessMaps[i];
        material.displacementMap = this.heightMaps[i];
        material.bumpMap = this.heightMaps[i];
      } else if (this.params.displayMap === 'heightMap') {
        material.map = this.heightMaps[i];
      } else if (this.params.displayMap === 'moistureMap') {
        material.map = this.moistureMaps[i];
      } else if (this.params.displayMap === 'normalMap') {
        material.map = this.normalMaps[i];
      } else if (this.params.displayMap === 'roughnessMap') {
        material.map = this.roughnessMaps[i];
      }

      material.needsUpdate = true;
    }
  }

  reRenderHeight() {
    this.heightMap.render({ seed: this.seed, resolution: this.resolution, ...this.heightNoise });
    window.renderQueue.addCallback(() => {
      this.textureMap.render({
        resolution: this.resolution,
        heightMaps: this.heightMaps,
        moistureMaps: this.moistureMaps,
        biomeMap: this.biome.texture,
        waterLevel: this.params.waterLevel,
        waterColor: this.params.waterColor,
      });
      this.normalMap.render({
        resolution: this.resolution,
        waterLevel: this.params.waterLevel,
        heightMaps: this.heightMaps,
        textureMaps: this.textureMaps,
      });
      this.roughnessMap.render({
        seed: this.seed,
        resolution: this.resolution,
        heightMaps: this.heightMaps,
        waterLevel: this.params.waterLevel,
      });
      window.renderQueue.addCallback(() => this.updateMaterial());
    });
  }

  reRenderMoisture() {
    this.moistureMap.render({
      seed: this.seed * this.seed,
      resolution: this.resolution,
      ...this.moistureNoise,
    });
    window.renderQueue.addCallback(() => {
      this.textureMap.render({
        resolution: this.resolution,
        heightMaps: this.heightMaps,
        moistureMaps: this.moistureMaps,
        biomeMap: this.biome.texture,
        waterLevel: this.params.waterLevel,
        waterColor: this.params.waterColor,
      });
      window.renderQueue.addCallback(() => this.updateMaterial());
    });
  }

  updateNormalScaleForRes(value) {
    if (value === 256) {
      this.params.normalScale = 0.25;
    } else if (value === 512) {
      this.params.normalScale = 0.5;
    } else if (value === 1024) {
      this.params.normalScale = 1.0;
    } else if (value === 2048) {
      this.params.normalScale = 1.5;
    } else if (value === 4096) {
      this.params.normalScale = 3.0;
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
