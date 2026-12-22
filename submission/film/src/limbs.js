import * as THREE from "three";
import { ball, clay, mesh } from "./util.js";

const UP = new THREE.Vector3(0, 1, 0);
const v = () => new THREE.Vector3();
const [start, target, way, side, joint, tip, middle] = Array.from({ length: 7 }, v);

function between(part, a, b) {
  part.position.copy(middle.addVectors(a, b).multiplyScalar(0.5));
  part.quaternion.setFromUnitVectors(UP, side.subVectors(b, a).normalize());
}

/**
 * Makes an arm or leg with one joint. It bends by itself to reach a point.
 * @param {THREE.Object3D} parent where the limb lives
 * @param {object} o lengths, thickness, colours and the shape at the end
 */
export function makeLimb(parent, o) {
  const upper = mesh(new THREE.CapsuleGeometry(o.thick, o.a, 8, 18), clay(o.color), parent);
  const lower = mesh(new THREE.CapsuleGeometry(o.thick * 0.9, o.b, 8, 18), clay(o.lower ?? o.color), parent);
  const end = new THREE.Group();
  parent.add(end);
  if (o.foot) mesh(ball(0.085), clay(o.end, 0.4), end, [0, -0.035, 0.035], [1.0, 0.78, 1.5]);
  else mesh(ball(o.thick * 1.22), clay(o.end), end);
  return {
    end,
    /** Reaches from one point to another, with the joint pushed towards pole. */
    reach(from, to, pole) {
      start.set(...from);
      target.set(...to);
      way.subVectors(target, start);
      const d = Math.min(Math.max(way.length(), 0.05), o.a + o.b - 0.002);
      way.normalize();
      const along = (o.a * o.a + d * d - o.b * o.b) / (2 * d);
      const out = Math.sqrt(Math.max(0, o.a * o.a - along * along));
      joint.set(...pole);
      joint.addScaledVector(way, -joint.dot(way)).normalize().multiplyScalar(out).addScaledVector(way, along).add(start);
      tip.copy(start).addScaledVector(way, d);
      between(upper, start, joint);
      between(lower, joint, tip);
      end.position.copy(tip);
    },
  };
}
