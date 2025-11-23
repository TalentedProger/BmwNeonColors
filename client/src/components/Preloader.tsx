import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import gsap from 'gsap';

const BMW_COLORS = {
  blue: '#0066B1',
  darkBlue: '#003D78',
  red: '#E22718',
  lightGray: '#D6D6D6',
  background: '#0B0B0D'
};

interface PreloaderProps {
  onComplete?: () => void;
}

export default function Preloader({ onComplete }: PreloaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    let animationFrameId: number;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let renderer: THREE.WebGLRenderer;
    let car: THREE.Group | null = null;
    let smokeParticles: THREE.Points[] = [];
    let progressStrokes: THREE.Mesh[] = [];
    const timeoutIds: number[] = [];
    
    const CIRCLE_RADIUS = 5;
    const NUM_STROKES = 36;
    const ROTATION_SPEED = 0.4;
    let carAngle = 0;
    let progress = 0;
    let loadingComplete = false;

    const initScene = () => {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(BMW_COLORS.background);

      camera = new THREE.PerspectiveCamera(
        45,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
      );
      camera.position.set(0, 8, 12);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      containerRef.current?.appendChild(renderer.domElement);

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(5, 10, 5);
      scene.add(directionalLight);

      const rimLight = new THREE.DirectionalLight(BMW_COLORS.blue, 0.5);
      rimLight.position.set(-5, 3, -5);
      scene.add(rimLight);
    };

    const loadCarModel = () => {
      const loader = new OBJLoader();
      loader.load(
        '/models/car.obj',
        (object) => {
          car = object;
          
          car.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.material = new THREE.MeshPhongMaterial({
                color: BMW_COLORS.darkBlue,
                specular: 0x444444,
                shininess: 30,
                emissive: BMW_COLORS.blue,
                emissiveIntensity: 0.2
              });
            }
          });

          const box = new THREE.Box3().setFromObject(car);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          const scale = 2 / maxDim;
          car.scale.setScalar(scale);

          const center = box.getCenter(new THREE.Vector3());
          car.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

          scene.add(car);
        },
        undefined,
        (error) => {
          console.error('Error loading car model:', error);
        }
      );
    };

    const createSmokeParticle = (position: THREE.Vector3) => {
      const particleCount = 20;
      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(particleCount * 3);
      const sizes = new Float32Array(particleCount);

      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = position.x + (Math.random() - 0.5) * 0.5;
        positions[i * 3 + 1] = position.y + Math.random() * 0.3;
        positions[i * 3 + 2] = position.z + (Math.random() - 0.5) * 0.5;
        sizes[i] = Math.random() * 0.3 + 0.1;
      }

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

      const material = new THREE.PointsMaterial({
        color: 0xaaaaaa,
        size: 0.3,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const smoke = new THREE.Points(geometry, material);
      smoke.userData.lifetime = 1.0;
      smoke.userData.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        Math.random() * 0.5,
        (Math.random() - 0.5) * 0.5
      );
      
      scene.add(smoke);
      smokeParticles.push(smoke);
    };

    const updateSmoke = (delta: number) => {
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const smoke = smokeParticles[i];
        smoke.userData.lifetime -= delta;

        if (smoke.userData.lifetime <= 0) {
          scene.remove(smoke);
          smoke.geometry.dispose();
          (smoke.material as THREE.Material).dispose();
          smokeParticles.splice(i, 1);
        } else {
          const positions = smoke.geometry.attributes.position.array as Float32Array;
          for (let j = 0; j < positions.length; j += 3) {
            positions[j] += smoke.userData.velocity.x * delta;
            positions[j + 1] += smoke.userData.velocity.y * delta;
            positions[j + 2] += smoke.userData.velocity.z * delta;
          }
          smoke.geometry.attributes.position.needsUpdate = true;
          (smoke.material as THREE.PointsMaterial).opacity = smoke.userData.lifetime * 0.6;
        }
      }
    };

    const createProgressRing = () => {
      for (let i = 0; i < NUM_STROKES; i++) {
        const angle = (i / NUM_STROKES) * Math.PI * 2;
        const strokeGeometry = new THREE.BoxGeometry(0.1, 0.5, 0.05);
        const strokeMaterial = new THREE.MeshBasicMaterial({
          color: BMW_COLORS.blue,
          transparent: true,
          opacity: 0
        });
        const stroke = new THREE.Mesh(strokeGeometry, strokeMaterial);

        const radius = CIRCLE_RADIUS + 1.5;
        stroke.position.x = Math.cos(angle) * radius;
        stroke.position.z = Math.sin(angle) * radius;
        stroke.position.y = 0;
        stroke.rotation.y = -angle;

        scene.add(stroke);
        progressStrokes.push(stroke);
      }
    };

    const updateProgressRing = () => {
      const strokeIndex = Math.floor((progress / 100) * NUM_STROKES);
      
      for (let i = 0; i < strokeIndex && i < progressStrokes.length; i++) {
        const stroke = progressStrokes[i];
        if ((stroke.material as THREE.MeshBasicMaterial).opacity < 1) {
          gsap.to(stroke.material, {
            opacity: 1,
            duration: 0.3,
            ease: 'power2.out'
          });
          gsap.to(stroke.scale, {
            x: 1.2,
            y: 1.2,
            z: 1.2,
            duration: 0.3,
            ease: 'back.out(1.7)',
            onComplete: () => {
              gsap.to(stroke.scale, {
                x: 1,
                y: 1,
                z: 1,
                duration: 0.2
              });
            }
          });
        }
      }
    };

    const showLogo = () => {
      setIsComplete(true);
      
      if (logoRef.current) {
        gsap.fromTo(
          logoRef.current,
          { opacity: 0, scale: 0.2 },
          {
            opacity: 1,
            scale: 1,
            duration: 1.2,
            ease: 'power2.out'
          }
        );
      }
      
      const timeoutId = window.setTimeout(() => {
        if (onComplete) {
          onComplete();
        }
      }, 2000);
      timeoutIds.push(timeoutId);
    };

    const animateCar = (delta: number) => {
      if (!car || loadingComplete) return;

      carAngle += delta * ROTATION_SPEED;
      progress = ((carAngle % (Math.PI * 2)) / (Math.PI * 2)) * 100;

      const x = Math.cos(carAngle) * CIRCLE_RADIUS;
      const z = Math.sin(carAngle) * CIRCLE_RADIUS;
      
      car.position.x = x;
      car.position.z = z;
      car.rotation.y = -carAngle - Math.PI / 2;

      if (Math.random() > 0.7) {
        const smokeOffset = new THREE.Vector3(
          Math.cos(carAngle + Math.PI) * 0.8,
          0,
          Math.sin(carAngle + Math.PI) * 0.8
        );
        createSmokeParticle(new THREE.Vector3(x + smokeOffset.x, 0.2, z + smokeOffset.z));
      }

      updateProgressRing();

      if (carAngle > Math.PI * 2 && !loadingComplete) {
        loadingComplete = true;
        
        gsap.to(car.scale, {
          x: 0,
          y: 0,
          z: 0,
          duration: 0.8,
          ease: 'power2.in'
        });

        progressStrokes.forEach((stroke, index) => {
          gsap.to(stroke.material, {
            opacity: 0,
            duration: 0.5,
            delay: index * 0.01,
            ease: 'power2.in'
          });
        });

        const timeoutId = window.setTimeout(() => {
          showLogo();
        }, 800);
        timeoutIds.push(timeoutId);
      }
    };

    const clock = new THREE.Clock();
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      
      const delta = clock.getDelta();
      animateCar(delta);
      updateSmoke(delta);
      
      renderer.render(scene, camera);
    };

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    initScene();
    loadCarModel();
    createProgressRing();
    animate();

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      
      timeoutIds.forEach(id => window.clearTimeout(id));
      
      smokeParticles.forEach(smoke => {
        scene.remove(smoke);
        smoke.geometry.dispose();
        (smoke.material as THREE.Material).dispose();
      });
      
      progressStrokes.forEach(stroke => {
        scene.remove(stroke);
        stroke.geometry.dispose();
        (stroke.material as THREE.Material).dispose();
      });

      if (car) {
        scene.remove(car);
        car.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            if (child.material instanceof THREE.Material) {
              child.material.dispose();
            }
          }
        });
      }

      renderer.dispose();
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, [onComplete]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      
      {isComplete && (
        <div
          ref={logoRef}
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            opacity: 0
          }}
        >
          <img
            src="/images/bmw-logo.png"
            alt="BMW Logo"
            style={{
              width: '200px',
              height: '200px',
              filter: `drop-shadow(0 0 30px ${BMW_COLORS.blue})`
            }}
          />
        </div>
      )}
    </div>
  );
}
