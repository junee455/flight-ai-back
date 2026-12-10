import type { RigidBody } from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export type LiftSurface = {
	normal: THREE.Vector3;
	area: number;
	position: THREE.Vector3;
};

export class LiftSurfaceSimulator {
	surfaces: LiftSurface[] = [];

	rigidBody?: RigidBody;

	applyForces(): {
		force: THREE.Vector3;
		torque: THREE.Vector3;
	} {
		if (!this.surfaces.length || !this.rigidBody) {
			return {
				force: new THREE.Vector3(),
				torque: new THREE.Vector3()
			};
		}

		const rigidBody = this.rigidBody;

		const bodyPosition = new THREE.Vector3().copy(this.rigidBody.translation());

		const forcesTotal = new THREE.Vector3(0, 0, 0);
		const torqueTotal = new THREE.Vector3(0, 0, 0);

		this.surfaces.forEach((surface) => {
			const surfaceWorldPosition = bodyPosition.clone().add(surface.position);

			const velocity = new THREE.Vector3().copy(rigidBody.velocityAtPoint(surfaceWorldPosition));
			// const velocity = new THREE.Vector3().copy(rigidBody.linvel());

			const velocityDirection = velocity.clone().normalize();

			let velSq = velocity.clone().dot(velocity);

			// F = -0.5 * P * V^2 * C * A

			// P - air density
			// V - velocity
			// C - drag coefficient
			// A - area

			// approximate air density at sea level
			const P = 1.225;

			const angleCos = surface.normal.dot(velocityDirection);

			// drag coefficient
			const C = 0.5;

			const scalars = -0.5 * P * velSq * C * surface.area * angleCos;

			const force = surface.normal.clone().multiplyScalar(scalars);

			rigidBody.addForceAtPoint(force, surfaceWorldPosition, true);

			// forcesTotal.add(force);
			// torqueTotal.add(surface.position.clone().cross(force));
		});

		return {
			force: forcesTotal,
			torque: torqueTotal
		};
	}
}
