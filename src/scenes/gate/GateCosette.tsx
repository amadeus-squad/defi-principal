import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { Mnemo3D } from '../../cosette/Mnemo3D'
import { useReducedMotion } from '../../cosette/useReducedMotion'

export default function GateCosette() {
  const reducedMotion = useReducedMotion()

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ fov: 30, position: [0, 0.75, 3.2] }}
      onCreated={({ camera }) => camera.lookAt(0, 0.55, 0)}
      gl={{ alpha: true, antialias: true }}
    >
      <directionalLight position={[2, 6, 4]} intensity={2} />
      <hemisphereLight intensity={1.2} groundColor="#d9e7ff" color="#fff" />
      <Suspense fallback={null}>
        <Mnemo3D clip="idle" progress={0.6} reducedMotion={reducedMotion} />
      </Suspense>
    </Canvas>
  )
}
