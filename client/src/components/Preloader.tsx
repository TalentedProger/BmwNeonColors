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

enum QualityLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high'
}

interface QualitySettings {
  particlesPerSmoke: number;
  smokeEmissionChance: number;
  pixelRatio: number;
  shadowsEnabled: boolean;
}

const QUALITY_PRESETS: Record<QualityLevel, QualitySettings> = {
  [QualityLevel.HIGH]: {
    particlesPerSmoke: 50,
    smokeEmissionChance: 0.6,
    pixelRatio: 2,
    shadowsEnabled: true
  },
  [QualityLevel.MEDIUM]: {
    particlesPerSmoke: 35,
    smokeEmissionChance: 0.4,
    pixelRatio: 1.5,
    shadowsEnabled: false
  },
  [QualityLevel.LOW]: {
    particlesPerSmoke: 20,
    smokeEmissionChance: 0.25,
    pixelRatio: 1,
    shadowsEnabled: false
  }
};

interface PreloaderProps {
  onComplete?: () => void;
}

export default function Preloader({ onComplete }: PreloaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const driftSoundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    driftSoundRef.current = new Audio('/sounds/hit.mp3');
    driftSoundRef.current.loop = true;
    driftSoundRef.current.volume = 0.3;
    
    let audioStarted = false;
    
    const enableAudio = () => {
      if (driftSoundRef.current && !audioStarted) {
        driftSoundRef.current.play().catch(e => console.log('Audio blocked:', e));
        audioStarted = true;
        setAudioReady(true);
        document.removeEventListener('click', enableAudio);
        document.removeEventListener('keydown', enableAudio);
        document.removeEventListener('touchstart', enableAudio);
      }
    };
    
    document.addEventListener('click', enableAudio);
    document.addEventListener('keydown', enableAudio);
    document.addEventListener('touchstart', enableAudio);

    let animationFrameId: number;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let renderer: THREE.WebGLRenderer;
    let car: THREE.Group | null = null;
    let carWheels: THREE.Object3D[] = [];
    let smokeParticles: THREE.Points[] = [];
    let progressStrokes: THREE.Mesh[] = [];
    let carSpotlight: THREE.SpotLight | null = null;
    let carPointLight: THREE.PointLight | null = null;
    const timeoutIds: number[] = [];
    let soundStarted = false;
    
    const CIRCLE_RADIUS = 4;
    const NUM_STROKES = 36;
    const ROTATION_SPEED = -0.8;
    let carAngle = 0;
    let wheelRotation = 0;
    let progress = 0;
    let loadingComplete = false;
    let currentCameraView = 0;
    
    let currentQuality = QualityLevel.HIGH;
    let qualitySettings = QUALITY_PRESETS[currentQuality];
    let frameCount = 0;
    let lastFPSCheck = performance.now();
    let currentFPS = 60;
    
    const cameraViews = [
      { position: [0, 12, 0.01], lookAt: [0, 0, 0], name: 'Top-Down' },
      { position: [0, 8, 12], lookAt: [0, 0, 0], name: 'Angled' },
      { position: [8, 3, 8], lookAt: [0, 0, 0], name: 'Side Angle' },
      { position: [0, 2, 10], lookAt: [0, 0, 0], name: 'Close-Up' }
    ];

    const initScene = () => {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(BMW_COLORS.background);

      camera = new THREE.PerspectiveCamera(
        45,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
      );
      camera.position.set(0, 12, 0.01);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, qualitySettings.pixelRatio));
      containerRef.current?.appendChild(renderer.domElement);

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
      scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
      directionalLight.position.set(5, 10, 5);
      scene.add(directionalLight);

      const rimLight = new THREE.DirectionalLight(BMW_COLORS.blue, 0.3);
      rimLight.position.set(-5, 3, -5);
      scene.add(rimLight);

      carSpotlight = new THREE.SpotLight(BMW_COLORS.blue, 1.5);
      carSpotlight.angle = Math.PI / 6;
      carSpotlight.penumbra = 0.3;
      carSpotlight.decay = 2;
      carSpotlight.distance = 20;
      carSpotlight.position.set(0, 5, 0);
      carSpotlight.target.position.set(0, 0, 0);
      scene.add(carSpotlight);
      scene.add(carSpotlight.target);

      carPointLight = new THREE.PointLight(BMW_COLORS.red, 0.8, 10);
      carPointLight.position.set(0, 1, 0);
      scene.add(carPointLight);
    };

    const switchCameraView = () => {
      currentCameraView = (currentCameraView + 1) % cameraViews.length;
      const view = cameraViews[currentCameraView];
      
      gsap.to(camera.position, {
        x: view.position[0],
        y: view.position[1],
        z: view.position[2],
        duration: 1.5,
        ease: 'power2.inOut',
        onUpdate: () => {
          camera.lookAt(view.lookAt[0], view.lookAt[1], view.lookAt[2]);
        }
      });
    };

    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'c') {
        switchCameraView();
      }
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
              
              if (child.name && (
                child.name.toLowerCase().includes('wheel') ||
                child.name.toLowerCase().includes('tire') ||
                child.name.toLowerCase().includes('rim')
              )) {
                carWheels.push(child);
              }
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

    const createSmokeParticle = (position: THREE.Vector3, carVelocity: THREE.Vector3) => {
      const particleCount = qualitySettings.particlesPerSmoke;
      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(particleCount * 3);
      const sizes = new Float32Array(particleCount);
      const velocities = new Float32Array(particleCount * 3);
      const alphas = new Float32Array(particleCount);
      const colors = new Float32Array(particleCount * 3);

      for (let i = 0; i < particleCount; i++) {
        const angle = (Math.random() - 0.5) * Math.PI * 0.5;
        const radius = Math.random() * 0.4;
        
        positions[i * 3] = position.x + Math.cos(angle) * radius;
        positions[i * 3 + 1] = position.y + Math.random() * 0.15;
        positions[i * 3 + 2] = position.z + Math.sin(angle) * radius;
        
        sizes[i] = Math.random() * 0.3 + 0.2;
        
        const spreadX = (Math.random() - 0.5) * 1.2;
        const spreadZ = (Math.random() - 0.5) * 1.2;
        const lateralDrift = -carVelocity.x * 0.3;
        const lateralDriftZ = -carVelocity.z * 0.3;
        
        velocities[i * 3] = lateralDrift + spreadX;
        velocities[i * 3 + 1] = Math.random() * 1.5 + 0.8;
        velocities[i * 3 + 2] = lateralDriftZ + spreadZ;
        
        alphas[i] = 1.0;
        
        const grayValue = 0.8 + Math.random() * 0.2;
        colors[i * 3] = grayValue;
        colors[i * 3 + 1] = grayValue;
        colors[i * 3 + 2] = grayValue;
      }

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const material = new THREE.PointsMaterial({
        size: 1.2,
        transparent: true,
        opacity: 0.7,
        blending: THREE.NormalBlending,
        depthWrite: false,
        sizeAttenuation: true,
        vertexColors: true,
        map: createSmokeTexture()
      });

      const smoke = new THREE.Points(geometry, material);
      smoke.userData.lifetime = 2.5;
      smoke.userData.maxLifetime = 2.5;
      smoke.userData.velocities = velocities;
      smoke.userData.initialSizes = new Float32Array(sizes);
      smoke.userData.turbulence = Math.random() * Math.PI * 2;
      smoke.userData.rotationSpeed = (Math.random() - 0.5) * 0.5;
      
      scene.add(smoke);
      smokeParticles.push(smoke);
    };

    const createSmokeTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
      gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.7)');
      gradient.addColorStop(0.6, 'rgba(200, 200, 200, 0.3)');
      gradient.addColorStop(1, 'rgba(150, 150, 150, 0)');
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      
      const texture = new THREE.CanvasTexture(canvas);
      texture.needsUpdate = true;
      return texture;
    };

    const updateSmoke = (delta: number) => {
      const time = clock.getElapsedTime();
      
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const smoke = smokeParticles[i];
        if (!smoke || !smoke.userData) continue;
        
        smoke.userData.lifetime -= delta;

        if (smoke.userData.lifetime <= 0) {
          scene.remove(smoke);
          smoke.geometry.dispose();
          (smoke.material as THREE.Material).dispose();
          smokeParticles.splice(i, 1);
        } else {
          if (!smoke.geometry.attributes.position || !smoke.userData.velocities || !smoke.userData.initialSizes) {
            continue;
          }
          
          const positions = smoke.geometry.attributes.position.array as Float32Array;
          const sizes = smoke.geometry.attributes.size.array as Float32Array;
          const alphas = smoke.geometry.attributes.alpha?.array as Float32Array;
          const velocities = smoke.userData.velocities;
          const initialSizes = smoke.userData.initialSizes;
          const age = 1 - (smoke.userData.lifetime / smoke.userData.maxLifetime);
          
          smoke.rotation.y += smoke.userData.rotationSpeed * delta;
          
          for (let j = 0; j < positions.length / 3; j++) {
            const idx = j * 3;
            
            const turbulenceX = Math.sin(time * 1.5 + smoke.userData.turbulence + j * 0.3) * 0.5;
            const turbulenceZ = Math.cos(time * 1.5 + smoke.userData.turbulence + j * 0.4) * 0.5;
            const turbulenceY = Math.sin(time * 0.8 + j * 0.2) * 0.2;
            
            const velocityDecay = Math.pow(1 - age, 1.5);
            const drag = 0.95;
            
            velocities[idx] *= drag;
            velocities[idx + 1] *= drag;
            velocities[idx + 2] *= drag;
            
            positions[idx] += (velocities[idx] + turbulenceX) * delta;
            positions[idx + 1] += (velocities[idx + 1] + turbulenceY) * delta;
            positions[idx + 2] += (velocities[idx + 2] + turbulenceZ) * delta;
            
            const expansionFactor = 1 + age * 4;
            sizes[j] = initialSizes[j] * expansionFactor;
            
            if (alphas) {
              const fadeStart = 0.6;
              if (age > fadeStart) {
                alphas[j] = Math.pow(1 - (age - fadeStart) / (1 - fadeStart), 2);
              }
            }
          }
          
          smoke.geometry.attributes.position.needsUpdate = true;
          smoke.geometry.attributes.size.needsUpdate = true;
          if (smoke.geometry.attributes.alpha) {
            smoke.geometry.attributes.alpha.needsUpdate = true;
          }
          
          const fadeOut = Math.pow(smoke.userData.lifetime / smoke.userData.maxLifetime, 2);
          (smoke.material as THREE.PointsMaterial).opacity = fadeOut * 0.7;
        }
      }
    };

    const createProgressRing = () => {
      const strokeRadius = CIRCLE_RADIUS + 1.5;
      for (let i = 0; i < NUM_STROKES; i++) {
        const angle = (i / NUM_STROKES) * Math.PI * 2;
        const strokeGeometry = new THREE.BoxGeometry(0.12, 0.6, 0.05);
        const strokeMaterial = new THREE.MeshBasicMaterial({
          color: BMW_COLORS.blue,
          transparent: true,
          opacity: 0
        });
        const stroke = new THREE.Mesh(strokeGeometry, strokeMaterial);

        stroke.position.x = Math.cos(angle) * strokeRadius;
        stroke.position.z = Math.sin(angle) * strokeRadius;
        stroke.position.y = 0;
        stroke.rotation.y = -angle + Math.PI / 2;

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

      if (!soundStarted && driftSoundRef.current && driftSoundRef.current.paused) {
        const playPromise = driftSoundRef.current.play();
        if (playPromise !== undefined) {
          playPromise.then(() => {
            soundStarted = true;
          }).catch(e => {
            console.log('Waiting for user interaction to play audio');
          });
        }
      }

      const prevAngle = carAngle;
      carAngle += delta * ROTATION_SPEED;
      progress = ((Math.abs(carAngle) % (Math.PI * 2)) / (Math.PI * 2)) * 100;

      const x = Math.cos(carAngle) * CIRCLE_RADIUS;
      const z = Math.sin(carAngle) * CIRCLE_RADIUS;
      
      const prevX = Math.cos(prevAngle) * CIRCLE_RADIUS;
      const prevZ = Math.sin(prevAngle) * CIRCLE_RADIUS;
      const carVelocity = new THREE.Vector3(x - prevX, 0, z - prevZ);
      
      car.position.x = x;
      car.position.z = z;
      car.rotation.y = Math.atan2(carVelocity.x, carVelocity.z);

      const distanceTraveled = Math.abs(carAngle) * CIRCLE_RADIUS;
      const wheelRadius = 0.3;
      wheelRotation = distanceTraveled / wheelRadius;
      
      carWheels.forEach(wheel => {
        wheel.rotation.x = wheelRotation;
      });

      if (carSpotlight && carPointLight) {
        carSpotlight.position.set(x, 5, z);
        carSpotlight.target.position.set(x, 0, z);
        carSpotlight.target.updateMatrixWorld();
        
        carPointLight.position.set(x, 1, z);
      }

      if (Math.random() < qualitySettings.smokeEmissionChance) {
        const smokeOffset = new THREE.Vector3(
          Math.cos(carAngle + Math.PI) * 0.6,
          0,
          Math.sin(carAngle + Math.PI) * 0.6
        );
        createSmokeParticle(new THREE.Vector3(x + smokeOffset.x, 0.1, z + smokeOffset.z), carVelocity);
      }

      updateProgressRing();

      if (Math.abs(carAngle) > Math.PI * 2 && !loadingComplete) {
        loadingComplete = true;
        
        if (driftSoundRef.current) {
          driftSoundRef.current.pause();
          driftSoundRef.current.currentTime = 0;
        }
        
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

    const adjustQuality = (newQuality: QualityLevel) => {
      if (newQuality === currentQuality) return;
      
      console.log(`Adjusting quality from ${currentQuality} to ${newQuality}`);
      currentQuality = newQuality;
      qualitySettings = QUALITY_PRESETS[currentQuality];
      
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, qualitySettings.pixelRatio));
    };

    const monitorPerformance = () => {
      frameCount++;
      const now = performance.now();
      
      if (now - lastFPSCheck >= 2000) {
        currentFPS = (frameCount / (now - lastFPSCheck)) * 1000;
        frameCount = 0;
        lastFPSCheck = now;
        
        if (currentFPS < 30 && currentQuality !== QualityLevel.LOW) {
          adjustQuality(currentQuality === QualityLevel.HIGH ? QualityLevel.MEDIUM : QualityLevel.LOW);
        } else if (currentFPS < 45 && currentQuality === QualityLevel.HIGH) {
          adjustQuality(QualityLevel.MEDIUM);
        }
      }
    };

    const clock = new THREE.Clock();
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      
      const delta = clock.getDelta();
      animateCar(delta);
      updateSmoke(delta);
      monitorPerformance();
      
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
    window.addEventListener('keypress', handleKeyPress);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keypress', handleKeyPress);
      cancelAnimationFrame(animationFrameId);
      
      document.removeEventListener('click', enableAudio);
      document.removeEventListener('keydown', enableAudio);
      document.removeEventListener('touchstart', enableAudio);
      
      if (driftSoundRef.current) {
        driftSoundRef.current.pause();
        driftSoundRef.current = null;
      }
      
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
