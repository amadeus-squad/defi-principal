import { Suspense, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Mnemo3D } from '../../cosette/Mnemo3D'
import { useReducedMotion } from '../../cosette/useReducedMotion'

export function CosettePresence() {
  const reduced = useReducedMotion()
  const look = useMemo(() => new THREE.Vector3(0, 1.1, 3), [])
  return (
    <div className="museum-discovery__cosette" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        camera={{ fov: 30, position: [0, 0.75, 3.2] }}
        onCreated={({ camera }) => camera.lookAt(0, 0.55, 0)}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[2, 6, 4]} intensity={1.8} />
        <hemisphereLight intensity={0.8} groundColor="#1a2a3a" color="#ffffff" />
        <Suspense fallback={null}>
          <Mnemo3D clip="idle" progress={0.5} lookTarget={look} reducedMotion={reduced} />
        </Suspense>
      </Canvas>
    </div>
  )
}
