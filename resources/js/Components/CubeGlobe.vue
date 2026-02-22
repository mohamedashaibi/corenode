<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import * as THREE from 'three';

const container = ref(null);

const CUBE_SIZE = 0.12;
const RADIUS = 2.2;
const SEGMENTS = 32;
const RINGS = 20;
const AUTO_SPIN = 0.15;
const MOUSE_INFLUENCE = 0.4;
const MOUSE_LERP = 0.06;
const PIXEL_SCALE = 0.5;

let scene, camera, renderer, globeGroup, frameId;
let mouseX = 0, mouseY = 0;
let currentRotX = 0, currentRotY = 0;
let autoY = 0;
let resizeHandler = null;

function buildCubeGlobe() {
    const count = SEGMENTS * (RINGS + 1);
    const geometry = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
    const material = new THREE.MeshPhongMaterial({
        color: 0x14b8a6,
        emissive: 0x0d5c54,
        emissiveIntensity: 0.35,
        specular: 0x2dd4bf,
        shininess: 20,
        transparent: true,
        opacity: 0.92,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3(1, 1, 1);
    let i = 0;
    for (let ring = 0; ring <= RINGS; ring++) {
        const phi = (ring / RINGS) * Math.PI;
        for (let seg = 0; seg < SEGMENTS; seg++) {
            const theta = (seg / SEGMENTS) * Math.PI * 2;
            position.set(
                RADIUS * Math.sin(phi) * Math.cos(theta),
                RADIUS * Math.cos(phi),
                RADIUS * Math.sin(phi) * Math.sin(theta)
            );
            matrix.compose(position, new THREE.Quaternion(), scale);
            mesh.setMatrixAt(i, matrix);
            i++;
        }
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
}

function onMouseMove(e) {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = 1 - (e.clientY / window.innerHeight) * 2;
}

function init() {
    if (!container.value) return;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(28, container.value.clientWidth / container.value.clientHeight, 0.1, 100);
    camera.position.z = 8;

    const w = container.value.clientWidth;
    const h = container.value.clientHeight;
    const renderW = Math.max(1, Math.floor(w * PIXEL_SCALE));
    const renderH = Math.max(1, Math.floor(h * PIXEL_SCALE));

    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setSize(renderW, renderH);
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    container.value.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xb8e8e4, 0.6);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 0.7);
    key.position.set(4, 6, 5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x99f6e4, 0.25);
    fill.position.set(-4, 2, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0x5eead4, 0.15);
    rim.position.set(0, -2, -2);
    scene.add(rim);

    globeGroup = new THREE.Group();
    globeGroup.add(buildCubeGlobe());
    scene.add(globeGroup);

    resizeHandler = () => {
        if (!container.value || !camera || !renderer) return;
        const cw = container.value.clientWidth;
        const ch = container.value.clientHeight;
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(Math.max(1, Math.floor(cw * PIXEL_SCALE)), Math.max(1, Math.floor(ch * PIXEL_SCALE)));
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('resize', resizeHandler);

    function animate() {
        frameId = requestAnimationFrame(animate);
        const dt = 0.016;
        autoY += AUTO_SPIN * dt;
        currentRotX += (mouseY * MOUSE_INFLUENCE - currentRotX) * MOUSE_LERP;
        currentRotY += (mouseX * MOUSE_INFLUENCE - currentRotY) * MOUSE_LERP;
        globeGroup.rotation.x = currentRotX;
        globeGroup.rotation.y = autoY + currentRotY;
        renderer.render(scene, camera);
    }
    animate();
}

function dispose() {
    if (frameId) cancelAnimationFrame(frameId);
    window.removeEventListener('mousemove', onMouseMove);
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    if (!container.value || !renderer) return;
    if (renderer.domElement?.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    renderer.dispose();
    scene?.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
        }
    });
    scene = camera = renderer = globeGroup = null;
}

onMounted(() => {
    init();
});

onUnmounted(() => {
    dispose();
});
</script>

<template>
    <div ref="container" class="cube-globe absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true" />
</template>

<style scoped>
.cube-globe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.5;
    filter: blur(10px) saturate(1.1) brightness(1.05);
    mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, black 0%, transparent 72%);
    -webkit-mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, black 0%, transparent 72%);
}
.cube-globe :deep(canvas) {
    position: absolute !important;
    top: 0 !important;
    left: 0 !important;
    width: 100% !important;
    height: 100% !important;
    display: block;
    object-fit: cover;
    image-rendering: pixelated;
    image-rendering: crisp-edges;
}
</style>
