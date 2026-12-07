// @ts-nocheck
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import GUI from 'lil-gui';
import Stats from 'stats.js';
import RenderQueue from '../utils/RenderQueue';

export default class AbstractApplication {
  constructor(opts = {}) {
    this.renderQueue = new RenderQueue();
    window.renderQueue = this.renderQueue;

    this.stats = new Stats();
    this.stats.setMode(0);
    document.body.appendChild(this.stats.domElement);
    this.stats.domElement.style.position = 'absolute';
    this.stats.domElement.style.left = '10px';
    this.stats.domElement.style.top = '0px';

    this._scene = new THREE.Scene();

    this._camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 100000);
    this._camera.position.z = 2800;
    this._camera.lookAt(new THREE.Vector3(0, 0, 0));
    window.camera = this._camera;

    this._renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    this._renderer.setPixelRatio(window.devicePixelRatio);
    this._renderer.sortObjects = false;
    this._renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this._renderer.toneMappingExposure = 0.9;
    this._renderer.setSize(window.innerWidth, window.innerHeight);
    window.renderer = this._renderer;
    document.body.appendChild(this._renderer.domElement);

    // Intensities multiplied by π: Three.js r162+ uses physical light units;
    // legacy values (pre-r162) need ×π to produce the same apparent brightness.
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.1 * Math.PI);
    this._scene.add(this.ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.6 * Math.PI);
    this.directionalLight.position.set(-1, 1.0, 1);
    this._scene.add(this.directionalLight);
    window.light = this.directionalLight;

    this._controls = new OrbitControls(this._camera, this._renderer.domElement);
    this._controls.enabled = true;
    this._controls.enableDamping = true;
    this._controls.dampingFactor = 0.1;
    this._controls.rotateSpeed = 0.1;
    this._controls.autoRotate = true;
    this._controls.autoRotateSpeed = 0.02;
    this._controls.zoomSpeed = 0.5;
    this._controls.enableZoom = true;

    this.gui = new GUI({ closeFolders: true });
    window.gui = this.gui;
    this._createControls();
    this.gui.open();

    window.addEventListener('resize', this.onWindowResize.bind(this), false);
    window.addEventListener(
      'keydown',
      (e) => {
        this.onKeyDown(e);
      },
      false
    );
  }

  init() {
    // No-op
  }

  update() {
    // Abstract
  }

  _createControls() {
    const lightFolder = this.gui.addFolder('Lighting');

    this.sunColor = { r: 255, g: 255, b: 255 };
    lightFolder.addColor(this, 'sunColor').onChange((value) => {
      this.directionalLight.color.r = this.sunColor.r / 255;
      this.directionalLight.color.g = this.sunColor.g / 255;
      this.directionalLight.color.b = this.sunColor.b / 255;
    });

    lightFolder.add(this.directionalLight, 'intensity', 0.0, 3.0);

    this.ambientColor = { r: 255, g: 255, b: 255 };
    lightFolder.addColor(this, 'ambientColor').onChange((value) => {
      this.ambientLight.color.r = this.ambientColor.r / 255;
      this.ambientLight.color.g = this.ambientColor.g / 255;
      this.ambientLight.color.b = this.ambientColor.b / 255;
    });

    lightFolder.add(this.ambientLight, 'intensity', 0.0, 2.0);

    const cameraFolder = this.gui.addFolder('Camera');

    cameraFolder.add(this._controls, 'autoRotate').name('rotate');
    cameraFolder.add(this._camera.position, 'x').name('Camera X').min(-10000).max(10000).step(0.5);
    cameraFolder.add(this._camera.position, 'y').name('Camera Y').min(-10000).max(10000).step(0.5);
    cameraFolder.add(this._camera.position, 'z').name('Camera Z').min(-10000).max(10000).step(0.5);

    cameraFolder.add(this._camera, 'fov', 20, 120).onChange((value) => {
      this._camera.updateProjectionMatrix();
    });
  }

  get renderer() {
    return this._renderer;
  }

  get camera() {
    return this._camera;
  }

  get scene() {
    return this._scene;
  }

  onKeyDown(e) {
    if (e.keyCode === '72') {
      var brandTag = document.getElementById('brandTag');
      var infoBoxHolder = document.getElementById('infoBoxHolder');
      if (brandTag.style.visibility === 'hidden') {
        brandTag.style.visibility = 'visible';
        infoBoxHolder.style.visibility = 'visible';
      } else {
        brandTag.style.visibility = 'hidden';
        infoBoxHolder.style.visibility = 'hidden';
      }
    }
  }

  onWindowResize() {
    this._camera.aspect = window.innerWidth / window.innerHeight;
    this._camera.updateProjectionMatrix();
    this._renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate(timestamp?) {
    this.stats.begin();

    this._controls.update();
    this._renderer.render(this._scene, this._camera);
    window.renderQueue.update();
    this.update();

    requestAnimationFrame(this.animate.bind(this));
    this.stats.end();
  }
}
