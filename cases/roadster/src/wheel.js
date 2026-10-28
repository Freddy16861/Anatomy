import * as THREE from 'three';

// One recessed spoke, built toward local +z. The opposite face rotates the whole
// solid 180 degrees, preserving triangle winding through static batching.
export function createSpokeGeometry() {
  const shape=new THREE.Shape();
  shape.moveTo(.039,-.019);
  shape.bezierCurveTo(.10,-.029,.19,-.023,.233,-.010);
  shape.lineTo(.237,.006);
  shape.bezierCurveTo(.19,.018,.10,.020,.039,.015);
  shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.012,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:3,curveSegments:16});
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++) {
    const r=Math.hypot(positions.getX(i),positions.getY(i));
    positions.setZ(i,positions.getZ(i)-.006+.128+.011*(r/.24)**2);
  }
  positions.needsUpdate=true;geometry.computeVertexNormals();
  return geometry;
}
