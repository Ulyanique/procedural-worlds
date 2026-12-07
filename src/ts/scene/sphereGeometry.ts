import * as THREE from 'three';

/**
 * Builds a sphere by normalising the vertices of a subdivided box.
 *
 * Unlike `SphereGeometry`, the cube topology distributes triangles evenly over
 * the surface and keeps six material groups — which is what the six cube-face
 * texture sets are keyed to.
 */
export function createSphereGeometry(radius: number, segments: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(1, 1, 1, segments, segments, segments);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const vertex = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i).normalize().multiplyScalar(radius);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}
