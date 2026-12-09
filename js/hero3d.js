/* ==========================================================
   La Santiago — Escenas 3D de los héroes (Three.js)
   - Fondo 3D con mapa de profundidad (relieve, iluminación y cámara 3D)
   - data-scene="pizza"   → pizza al molde 3D + brasas + vapor
   - data-scene="embers"  → piezas doradas flotantes + brasas
   ========================================================== */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const canvas = document.querySelector(".hero-canvas");
if (canvas) {
    try {
        init(canvas);
    } catch (error) {
        console.warn("Escena 3D desactivada:", error);
        canvas.closest(".hero")?.classList.add("no-webgl");
    }
}

function init(canvas) {
    const hero = canvas.closest(".hero");
    const mode = canvas.dataset.scene || "embers";
    const bgSrc = canvas.dataset.bg || "";
    const depthSrc = canvas.dataset.depth || "";
    const mood = canvas.dataset.mood || (mode === "pizza" ? "home" : "page");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, 9);

    /* ---------- Luces ---------- */
    scene.add(new THREE.AmbientLight(0xffe2c0, 0.35));
    const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
    key.position.set(-4, 6, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc46b, 1.4);
    rim.position.set(5, 2, -4);
    scene.add(rim);
    const ovenGlow = new THREE.PointLight(0xff6a1f, 18, 14, 1.6);
    ovenGlow.position.set(2.5, -2.5, 3);
    scene.add(ovenGlow);

    /* ---------- Elementos ---------- */
    const glowTexture = makeGlowTexture();
    const onBackdropReady = () => {
        hero?.classList.add("has-3d-bg");
        if (reduceMotion) render(0, 0);
    };
    const backdrop = mood === "home" && bgSrc
        ? createHomeBackdrop({
              bgSrc,
              depthSrc,
              focus: (canvas.dataset.focus || "0.5,0.5").split(",").map(Number),
              cameraZ: camera.position.z,
              fov: camera.fov,
              onReady: onBackdropReady,
          })
        : bgSrc && depthSrc
        ? createPhotoBackdrop({
              bgSrc,
              depthSrc,
              mood,
              cameraZ: camera.position.z,
              fov: camera.fov,
              onReady() {
                  hero?.classList.add("has-3d-bg");
                  if (reduceMotion) render(0, 0);
              },
          })
        : null;
    if (backdrop) scene.add(backdrop.group);

    const embers = mode === "pizza"
        ? createEmbers(180, glowTexture, { size: 0.085, opacity: 0.38 })
        : createEmbers(65, glowTexture, { size: 0.045, opacity: 0.24, xBias: 0.35 });
    scene.add(embers.points);

    // "photo": la fotografía es la protagonista (sin objeto 3D delante)
    const subject = mode === "pizza"
        ? createPizza(glowTexture)
        : { group: new THREE.Group(), layout() {}, update() {} };
    scene.add(subject.group);

    /* ---------- Interacción ---------- */
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    hero.addEventListener("pointermove", (event) => {
        const rect = hero.getBoundingClientRect();
        pointer.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    });
    hero.addEventListener("pointerleave", () => {
        pointer.tx = 0;
        pointer.ty = 0;
    });

    let started = false;
    let viewport = { halfW: 4, halfH: 3, wide: true };
    const resize = () => {
        const { clientWidth: w, clientHeight: h } = hero;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
        viewport = { halfW: halfH * camera.aspect, halfH, wide: camera.aspect > 1.15, width: w, aspect: camera.aspect };
        backdrop?.layout(viewport);
        subject.layout(viewport);
        if (reduceMotion) render(0, 0);
    };
    new ResizeObserver(resize).observe(hero);
    resize();

    let visible = true;
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
    }).observe(hero);

    /* ---------- Bucle ---------- */
    const clock = new THREE.Clock();

    function render(time, delta) {
        const scroll = Math.min(window.scrollY / Math.max(hero.offsetHeight, 1), 1);
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;

        const swayX = reduceMotion ? 0 : Math.sin(time * 0.48) * 0.45;
        const swayY = reduceMotion ? 0 : Math.cos(time * 0.35) * 0.28;
        const swayZ = reduceMotion ? 0 : Math.sin(time * 0.28) * 0.30;

        camera.position.x = pointer.x * 0.95 + swayX;
        camera.position.y = -pointer.y * 0.6 + swayY;
        camera.position.z = 9 - swayZ - scroll * 0.45;
        camera.lookAt(0, 0, 0);

        ovenGlow.intensity = 16 + Math.sin(time * 2.3) * 3 + Math.sin(time * 5.1) * 1.5;

        backdrop?.update(time, delta, pointer, scroll, reduceMotion);
        embers.update(time, delta, viewport);
        subject.update(time, delta, pointer, scroll);
        renderer.render(scene, camera);

        if (!started) {
            started = true;
            canvas.classList.add("is-ready");
        }
    }

    if (reduceMotion) {
        subject.skipIntro?.();
        backdrop?.skipIntro?.();
        render(0, 0);
        return;
    }

    renderer.setAnimationLoop(() => {
        const delta = Math.min(clock.getDelta(), 0.05);
        if (!visible || document.hidden) return;
        render(clock.elapsedTime, delta);
    });
}

/* ==========================================================
   Fondo 3D a partir de la imagen del hero + mapa de profundidad
   ========================================================== */
function createPhotoBackdrop({ bgSrc, depthSrc, mood, cameraZ, fov, onReady }) {
    const group = new THREE.Group();
    const backZ = -3.8;
    group.position.set(0, 0, backZ);

    const loader = new THREE.TextureLoader();
    let mapReady = false;
    let depthReady = false;
    let ready = false;
    let imgAspect = 1.5;
    let lastViewport = { aspect: 16 / 9 };

    const uniforms = {
        uMap: { value: null },
        uDepth: { value: null },
        uUvScale: { value: new THREE.Vector2(1, 1) },
        uParallax: { value: new THREE.Vector2(0, 0) },
        uLightDir: { value: new THREE.Vector3(0.3, 0.5, 0.8).normalize() },
        uRelief: { value: mood === "home" ? 2.85 : 3.1 },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uMood: { value: mood === "home" ? 0 : 1 },
    };

    const material = new THREE.ShaderMaterial({
        uniforms,
        transparent: false,
        depthWrite: true,
        vertexShader: /* glsl */ `
            uniform sampler2D uDepth;
            uniform vec2 uUvScale;
            uniform float uRelief;

            varying vec2 vImgUv;
            varying vec2 vScreenUv;
            varying float vDepth;

            void main() {
                vec2 imgUv = (uv - 0.5) * uUvScale + 0.5;
                float depth = texture2D(uDepth, clamp(imgUv, 0.002, 0.998)).r;

                vec3 transformed = position;
                transformed.z += (depth - 0.35) * uRelief;

                vImgUv = imgUv;
                vScreenUv = uv;
                vDepth = depth;

                gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform sampler2D uMap;
            uniform sampler2D uDepth;
            uniform vec2 uParallax;
            uniform vec3 uLightDir;
            uniform float uOpacity;
            uniform float uTime;
            uniform float uMood;

            varying vec2 vImgUv;
            varying vec2 vScreenUv;
            varying float vDepth;

            void main() {
                // Parallax Occlusion Mapping (4 pasos) para reforzar la separación 3D
                vec2 stepUv = uParallax * 0.0075;
                vec2 pUv = vImgUv;
                float curLayer = 1.0;
                for (int i = 0; i < 4; i++) {
                    float dSample = texture2D(uDepth, clamp(pUv, 0.002, 0.998)).r;
                    pUv += stepUv * (dSample - 0.42) * 0.45;
                    curLayer -= 0.25;
                }
                pUv = clamp(pUv, 0.002, 0.998);

                vec3 albedo = texture2D(uMap, pUv).rgb;
                float dCenter = texture2D(uDepth, pUv).r;

                vec2 texel = vec2(1.0 / 512.0, 1.0 / 342.0);
                float dL = texture2D(uDepth, clamp(pUv - vec2(texel.x * 2.5, 0.0), 0.002, 0.998)).r;
                float dR = texture2D(uDepth, clamp(pUv + vec2(texel.x * 2.5, 0.0), 0.002, 0.998)).r;
                float dD = texture2D(uDepth, clamp(pUv - vec2(0.0, texel.y * 2.5), 0.002, 0.998)).r;
                float dU = texture2D(uDepth, clamp(pUv + vec2(0.0, texel.y * 2.5), 0.002, 0.998)).r;
                vec3 normal = normalize(vec3((dL - dR) * 7.5, (dD - dU) * 7.5, 1.0));

                vec3 lightDir = normalize(uLightDir);
                vec3 viewDir = vec3(0.0, 0.0, 1.0);
                vec3 halfVec = normalize(lightDir + viewDir);

                float diff = clamp(dot(normal, lightDir) * 0.55 + 0.45, 0.0, 1.0);
                float spec = pow(max(dot(normal, halfVec), 0.0), 20.0) * (0.22 + 0.24 * dCenter);
                float rim = pow(1.0 - max(normal.z, 0.0), 1.6) * 0.48;
                float depthPop = mix(0.96, 1.06, smoothstep(0.15, 0.85, dCenter));

                vec3 lit = albedo * depthPop * (0.94 + 0.14 * diff) + vec3(1.0, 0.78, 0.52) * (spec + rim) * 0.25;

                // Viñeta cálida editorial para mantener contraste del texto
                if (uMood < 0.5) {
                    float leftMask = mix(0.72, 0.0, smoothstep(0.06, 0.56, vScreenUv.x));
                    float emberSpot = exp(-dot((vScreenUv - vec2(0.74, 0.46)) * vec2(1.15, 1.5), (vScreenUv - vec2(0.74, 0.46)) * vec2(1.15, 1.5)) * 2.5);
                    vec3 darkTint = vec3(0.012, 0.007, 0.006);
                    lit = mix(lit, darkTint, clamp(leftMask, 0.0, 0.76));
                    lit += vec3(0.20, 0.065, 0.015) * emberSpot * (0.75 + 0.25 * sin(uTime * 2.1));
                } else {
                    float rad = length((vScreenUv - 0.5) * vec2(1.1, 1.25));
                    float vig = smoothstep(0.24, 0.94, rad);
                    lit = mix(lit, vec3(0.012, 0.007, 0.005), vig * 0.12);
                }

                vec3 finalColor = mix(vec3(0.012, 0.008, 0.006), lit, uOpacity);
                gl_FragColor = vec4(finalColor, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 220, 148), material);
    mesh.renderOrder = -10;
    group.add(mesh);

    const updateUvScale = () => {
        const planeAspect = lastViewport.aspect || 16 / 9;
        const zoom = 0.88;
        if (planeAspect > imgAspect) {
            uniforms.uUvScale.value.set(zoom, (imgAspect / planeAspect) * zoom);
        } else {
            uniforms.uUvScale.value.set((planeAspect / imgAspect) * zoom, zoom);
        }
    };

    const checkReady = () => {
        if (!mapReady || !depthReady || ready) return;
        ready = true;
        updateUvScale();
        onReady?.();
    };

    loader.load(
        bgSrc,
        (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            if (tex.image?.width && tex.image?.height) {
                imgAspect = tex.image.width / tex.image.height;
            }
            uniforms.uMap.value = tex;
            mapReady = true;
            checkReady();
        },
        undefined,
        (err) => console.warn("No se pudo cargar imagen del hero:", bgSrc, err)
    );

    loader.load(
        depthSrc,
        (tex) => {
            tex.colorSpace = THREE.NoColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            uniforms.uDepth.value = tex;
            depthReady = true;
            checkReady();
        },
        undefined,
        (err) => console.warn("No se pudo cargar mapa de profundidad:", depthSrc, err)
    );

    let fade = 0;

    return {
        group,
        skipIntro() {
            fade = 1;
            uniforms.uOpacity.value = 1;
        },
        layout(viewport) {
            lastViewport = viewport;
            const dist = cameraZ - backZ;
            const halfH = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist;
            const halfW = halfH * viewport.aspect;
            mesh.scale.set(halfW * 2 * 1.36, halfH * 2 * 1.36, 1);
            updateUvScale();
        },
        update(time, delta, pointer, scroll, reduceMotion) {
            if (!ready) return;
            fade = reduceMotion ? 1 : Math.min(fade + delta / 0.95, 1);
            const ease = 1 - Math.pow(1 - fade, 3);
            uniforms.uOpacity.value = ease;
            uniforms.uTime.value = time;

            const orbitX = reduceMotion ? 0 : Math.sin(time * 0.48) * 0.075;
            const orbitY = reduceMotion ? 0 : Math.cos(time * 0.36) * 0.052;

            group.rotation.y = -pointer.x * 0.10 + orbitX;
            group.rotation.x = -pointer.y * 0.07 + orbitY - scroll * 0.08;
            group.position.y = scroll * 1.05;
            group.position.z = backZ + (reduceMotion ? 0 : Math.sin(time * 0.34) * 0.28) + scroll * 0.7;

            uniforms.uParallax.value.set(
                pointer.x * 1.15 + (reduceMotion ? 0 : Math.sin(time * 0.52) * 0.65),
                -pointer.y * 1.15 + (reduceMotion ? 0 : Math.cos(time * 0.41) * 0.48)
            );
            uniforms.uLightDir.value
                .set(
                    0.35 + pointer.x * 0.65 + Math.sin(time * 0.65) * 0.45,
                    0.45 - pointer.y * 0.45 + Math.cos(time * 0.48) * 0.25,
                    0.80
                )
                .normalize();
        },
    };
}

/* ==========================================================
   Fondo del hero de inicio: fotografía cinematográfica
   - Composición editorial: plato a la derecha, texto a la izquierda
   - Relieve 3D (mapa de profundidad propio o generado de la foto)
   - Intro: desenfoque → foco + barrido de luz de horno
   - Vapor procedural, luz que sigue al cursor y Ken Burns lento
   ========================================================== */
function createHomeBackdrop({ bgSrc, depthSrc, focus = [0.5, 0.5], cameraZ, fov, onReady }) {
    const OVERSCAN = 1.36;
    const group = new THREE.Group();
    const backZ = -3.8;
    group.position.set(0, 0, backZ);

    let ready = false;
    let imgAspect = 0.8;
    let lastViewport = { aspect: 16 / 9 };
    let intro = 0;

    const uniforms = {
        uMap: { value: null },
        uDepth: { value: null },
        uDepthTexel: { value: new THREE.Vector2(1 / 128, 1 / 128) },
        uCenter: { value: new THREE.Vector2(0.7, 0.5) },
        uFocus: { value: new THREE.Vector2(0.7, 0.5) },
        uSize: { value: new THREE.Vector2(0.6, 1.2) },
        uOverscan: { value: OVERSCAN },
        uParallax: { value: new THREE.Vector2(0, 0) },
        uLightDir: { value: new THREE.Vector3(0.3, 0.5, 0.8).normalize() },
        uSpot: { value: new THREE.Vector2(0.7, 0.5) },
        uRelief: { value: 1.6 },
        uIntro: { value: 0 },
        uTime: { value: 0 },
        uNarrow: { value: 0 },
        uScroll: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
            uniform sampler2D uDepth;
            uniform vec2 uCenter;
            uniform vec2 uSize;
            uniform float uOverscan;
            uniform float uRelief;

            varying vec2 vScreen;
            varying vec2 vImgUv;

            void main() {
                vec2 screen = (uv - 0.5) * uOverscan + 0.5;
                vec2 imgUv = (screen - uCenter) / uSize + 0.5;
                float depth = texture2D(uDepth, clamp(imgUv, 0.002, 0.998)).r;
                vec3 transformed = position;
                transformed.z += (depth - 0.4) * uRelief;
                vScreen = screen;
                vImgUv = imgUv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform sampler2D uMap;
            uniform sampler2D uDepth;
            uniform vec2 uDepthTexel;
            uniform vec2 uCenter;
            uniform vec2 uFocus;
            uniform vec2 uSize;
            uniform vec2 uParallax;
            uniform vec3 uLightDir;
            uniform vec2 uSpot;
            uniform float uIntro;
            uniform float uTime;
            uniform float uNarrow;
            uniform float uScroll;

            varying vec2 vScreen;
            varying vec2 vImgUv;

            const vec3 INK = vec3(0.016, 0.010, 0.008);

            float hash(vec2 p) {
                return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
            }
            float noise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 u = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                           mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
            }
            float fbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                for (int i = 0; i < 5; i++) {
                    v += a * noise(p);
                    p = p * 2.03 + vec2(1.7, 9.2);
                    a *= 0.5;
                }
                return v;
            }

            void main() {
                float ease = uIntro;
                vec2 s = vScreen;

                /* ---- Vapor: campo de ruido que sube y deforma la imagen (calor) ---- */
                vec2 steamP = vec2(s.x * 3.2, s.y * 2.0 - uTime * 0.11);
                float warp = fbm(steamP + vec2(uTime * 0.03, 0.0));
                float steam = fbm(steamP * 1.4 + warp * 1.6);
                float aboveFood = exp(-pow((s.x - uFocus.x) / 0.22, 2.0))
                                * smoothstep(uFocus.y - 0.2, uFocus.y + 0.12, s.y)
                                * (1.0 - smoothstep(0.75, 1.05, s.y));

                /* ---- Parallax por profundidad ---- */
                vec2 pUv = vImgUv + (warp - 0.5) * 0.004 * aboveFood;
                for (int i = 0; i < 3; i++) {
                    float d = texture2D(uDepth, clamp(pUv, 0.002, 0.998)).r;
                    pUv += uParallax * 0.006 * (d - 0.45);
                }

                /* Desenfoque → foco en la intro (bias de mipmap) */
                float blurBias = (1.0 - ease) * 5.0;
                vec3 albedo = texture(uMap, clamp(pUv, 0.001, 0.999), blurBias).rgb;
                float dC = texture2D(uDepth, clamp(pUv, 0.002, 0.998)).r;

                /* ---- Relieve e iluminación ---- */
                vec2 t = uDepthTexel * 1.5;
                float dL = texture2D(uDepth, clamp(pUv - vec2(t.x, 0.0), 0.002, 0.998)).r;
                float dR = texture2D(uDepth, clamp(pUv + vec2(t.x, 0.0), 0.002, 0.998)).r;
                float dD = texture2D(uDepth, clamp(pUv - vec2(0.0, t.y), 0.002, 0.998)).r;
                float dU = texture2D(uDepth, clamp(pUv + vec2(0.0, t.y), 0.002, 0.998)).r;
                vec3 n = normalize(vec3((dL - dR) * 5.0, (dD - dU) * 5.0, 1.0));
                vec3 l = normalize(uLightDir);
                float diff = clamp(dot(n, l) * 0.5 + 0.5, 0.0, 1.0);
                float spec = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 24.0) * 0.18 * dC;

                vec3 col = albedo * (0.78 + 0.36 * diff) * mix(0.86, 1.1, smoothstep(0.2, 0.8, dC));
                col += vec3(1.0, 0.72, 0.38) * spec;

                /* Gradación cálida y contraste suave */
                float lum = dot(col, vec3(0.299, 0.587, 0.114));
                col = mix(vec3(lum), col, 1.12);
                col *= vec3(1.035, 1.0, 0.97);
                col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);

                /* Luz que sigue al cursor */
                vec2 sd = (s - uSpot) * vec2(1.6, 1.0);
                col += albedo * vec3(0.55, 0.32, 0.12) * exp(-dot(sd, sd) * 9.0) * ease;

                /* Brillo de horno que respira (abajo a la derecha) */
                float flicker = 0.8 + 0.12 * sin(uTime * 2.3) + 0.08 * sin(uTime * 5.7 + 1.3);
                vec2 od = (s - vec2(0.95, 0.05)) * vec2(1.2, 1.6);
                col += vec3(0.30, 0.10, 0.02) * exp(-dot(od, od) * 3.0) * flicker;

                /* Bordes de la foto fundidos con el fondo */
                float edge = smoothstep(0.0, 0.16, vImgUv.x) * smoothstep(1.0, 0.9, vImgUv.x)
                           * smoothstep(0.0, 0.08, vImgUv.y) * smoothstep(1.0, 0.92, vImgUv.y);
                col = mix(INK, col, edge);

                /* Vapor visible */
                float steamAlpha = smoothstep(0.45, 0.85, steam) * aboveFood * 0.22 * ease;
                col += vec3(1.0, 0.93, 0.84) * steamAlpha;

                /* Contraste para el texto: lateral en escritorio, superior en móvil */
                float sideMask = 1.0 - smoothstep(0.18, 0.64, s.x);
                float topMask = smoothstep(0.15, 0.7, s.y);
                float textMask = mix(sideMask * 0.38, topMask * 0.30, uNarrow);
                col = mix(col, INK, textMask);

                /* Viñeta + oscurecido al hacer scroll */
                float vig = smoothstep(0.45, 1.05, length((s - vec2(0.62, 0.5)) * vec2(1.0, 1.25)));
                col = mix(col, INK, vig * 0.16 + uScroll * 0.08);

                /* Intro: barrido de luz cálida de izquierda a derecha */
                float sweepX = mix(-0.3, 1.4, ease);
                float sweep = exp(-pow((s.x - sweepX - (s.y - 0.5) * 0.25) * 5.0, 2.0)) * (1.0 - ease);
                col += vec3(0.55, 0.30, 0.08) * sweep * edge;

                /* Grano fílmico sutil */
                col += (hash(s * 913.7) - 0.5) * 0.006;

                float reveal = smoothstep(0.0, 0.6, ease);
                gl_FragColor = vec4(mix(INK, col, reveal), 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 200, 140), material);
    mesh.renderOrder = -10;
    group.add(mesh);

    /* Encaje de la foto: el plato a la derecha en escritorio, abajo en móvil */
    // focus: punto de la foto (x desde la izquierda, y desde arriba) que se ancla en pantalla
    const imgFocus = new THREE.Vector2(focus[0], 1 - focus[1]);
    let baseSize = new THREE.Vector2(0.6, 1.2);
    let baseCenter = new THREE.Vector2(0.7, 0.5); // dónde cae el foco en pantalla
    const fit = () => {
        const aspect = lastViewport.aspect || 16 / 9;
        const narrow = aspect < 1.15;
        uniforms.uNarrow.value = narrow ? 1 : 0;
        if (!narrow) {
            const cx = 0.72;
            let h = 1.1;
            let w = (h * imgAspect) / aspect;
            const minW = (1.04 - cx) / Math.max(1 - imgFocus.x, 0.05);
            if (w < minW) {
                w = minW;
                h = (w * aspect) / imgAspect;
            }
            baseSize.set(w, h);
            baseCenter.set(cx, 0.5);
        } else {
            let w = Math.max(1.15, 0.52 / Math.max(imgFocus.x, 0.05), 0.52 / Math.max(1 - imgFocus.x, 0.05));
            let h = (w * aspect) / imgAspect;
            if (h < 1.05) {
                h = 1.05;
                w = (h * imgAspect) / aspect;
            }
            baseSize.set(w, h);
            baseCenter.set(0.5, 0.2);
        }
    };

    const makeDepthFromImage = (img) => {
        const w = 128;
        const h = Math.max(8, Math.round(w / imgAspect));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        let data;
        try {
            data = ctx.getImageData(0, 0, w, h).data;
        } catch {
            return null;
        }
        // Lo dorado / iluminado se acerca; lo frío y oscuro se aleja
        const raw = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
            const r = data[i * 4] / 255;
            const g = data[i * 4 + 1] / 255;
            const b = data[i * 4 + 2] / 255;
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const warmth = Math.max(0, r - b);
            const x = (i % w) / w - focus[0];
            const y = Math.floor(i / w) / h - focus[1];
            const dome = 1 - Math.min(1, Math.hypot(x * 1.1, y * 0.95) * 1.6);
            raw[i] = lum * 0.4 + warmth * 0.6 + dome * 0.35;
        }
        // Desenfoque (box blur separable, 2 pasadas)
        const tmp = new Float32Array(w * h);
        const blur = (src, dst, dx, dy, rad) => {
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    let sum = 0;
                    let n = 0;
                    for (let k = -rad; k <= rad; k++) {
                        const xx = Math.min(w - 1, Math.max(0, x + k * dx));
                        const yy = Math.min(h - 1, Math.max(0, y + k * dy));
                        sum += src[yy * w + xx];
                        n++;
                    }
                    dst[y * w + x] = sum / n;
                }
            }
        };
        for (let pass = 0; pass < 2; pass++) {
            blur(raw, tmp, 1, 0, 3);
            blur(tmp, raw, 0, 1, 3);
        }
        let min = Infinity;
        let max = -Infinity;
        for (const v of raw) {
            min = Math.min(min, v);
            max = Math.max(max, v);
        }
        const out = new Uint8Array(w * h * 4);
        for (let i = 0; i < w * h; i++) {
            const v = Math.round(((raw[i] - min) / (max - min || 1)) * 255);
            out.set([v, v, v, 255], i * 4);
        }
        const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
        tex.flipY = true;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        uniforms.uDepthTexel.value.set(1 / w, 1 / h);
        return tex;
    };

    const flatDepth = () => {
        const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, THREE.RGBAFormat);
        tex.needsUpdate = true;
        return tex;
    };

    const finish = () => {
        if (ready || !uniforms.uMap.value || !uniforms.uDepth.value) return;
        ready = true;
        fit();
        onReady?.();
    };

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
        imgAspect = img.naturalWidth / img.naturalHeight || imgAspect;
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        uniforms.uMap.value = tex;
        if (depthSrc) {
            new THREE.TextureLoader().load(
                depthSrc,
                (depth) => {
                    depth.colorSpace = THREE.NoColorSpace;
                    uniforms.uDepth.value = depth;
                    uniforms.uDepthTexel.value.set(1 / depth.image.width, 1 / depth.image.height);
                    finish();
                },
                undefined,
                () => {
                    uniforms.uDepth.value = makeDepthFromImage(img) || flatDepth();
                    finish();
                }
            );
        } else {
            uniforms.uDepth.value = makeDepthFromImage(img) || flatDepth();
            finish();
        }
    };
    img.onerror = (err) => console.warn("No se pudo cargar imagen del hero:", bgSrc, err);
    img.src = bgSrc;

    return {
        group,
        skipIntro() {
            intro = 1;
            uniforms.uIntro.value = 1;
        },
        layout(viewport) {
            lastViewport = viewport;
            const dist = cameraZ - backZ;
            const halfH = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist;
            const halfW = halfH * viewport.aspect;
            mesh.scale.set(halfW * 2 * OVERSCAN, halfH * 2 * OVERSCAN, 1);
            if (ready) fit();
        },
        update(time, delta, pointer, scroll, reduceMotion) {
            if (!ready) return;
            intro = reduceMotion ? 1 : Math.min(intro + delta / 2.6, 1);
            const ease = 1 - Math.pow(1 - intro, 3);
            uniforms.uIntro.value = ease;
            uniforms.uTime.value = time;
            uniforms.uScroll.value = scroll;

            // Dolly de entrada (1.16 → 1) + Ken Burns lento + zoom al hacer scroll
            const kb = reduceMotion ? 0 : Math.sin(time * 0.11) * 0.03;
            const zoom = (1 + (1 - ease) * 0.16 + kb) * (1 + scroll * 0.12);
            uniforms.uSize.value.copy(baseSize).multiplyScalar(zoom);
            const size = uniforms.uSize.value;
            const fx = baseCenter.x + (reduceMotion ? 0 : Math.sin(time * 0.07) * 0.012);
            const fy = baseCenter.y + (reduceMotion ? 0 : Math.cos(time * 0.09) * 0.01) + scroll * 0.05;
            uniforms.uFocus.value.set(fx, fy);
            uniforms.uCenter.value.set(fx - (imgFocus.x - 0.5) * size.x, fy - (imgFocus.y - 0.5) * size.y);

            const orbitX = reduceMotion ? 0 : Math.sin(time * 0.4) * 0.04;
            const orbitY = reduceMotion ? 0 : Math.cos(time * 0.3) * 0.03;
            group.rotation.y = -pointer.x * 0.06 + orbitX;
            group.rotation.x = -pointer.y * 0.045 + orbitY;
            group.position.y = scroll * 0.6;

            uniforms.uParallax.value.set(
                pointer.x * 1.2 + (reduceMotion ? 0 : Math.sin(time * 0.45) * 0.5),
                -pointer.y * 1.2 + (reduceMotion ? 0 : Math.cos(time * 0.37) * 0.4)
            );
            // Reposo: luz sobre el plato; con el cursor la luz lo acompaña
            uniforms.uSpot.value.set(
                baseCenter.x + pointer.x * 0.45 + (reduceMotion ? 0 : Math.sin(time * 0.3) * 0.04),
                baseCenter.y + 0.06 - pointer.y * 0.45
            );
            uniforms.uLightDir.value
                .set(0.35 + pointer.x * 0.5 + Math.sin(time * 0.5) * 0.3, 0.5 - pointer.y * 0.35, 0.8)
                .normalize();
        },
    };
}

/* ==========================================================
   Texturas
   ========================================================== */
function makeGlowTexture() {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/* ==========================================================
   Brasas que suben
   ========================================================== */
function createEmbers(count, texture, { size = 0.14, opacity = 0.9, xBias = 0 } = {}) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);
    const warm = new THREE.Color(0xff7a2e);
    const gold = new THREE.Color(0xffd27a);
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 22;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
        positions[i * 3 + 2] = -2.4 + Math.random() * 5.8;
        speed[i] = 0.25 + Math.random() * 0.9;
        phase[i] = Math.random() * Math.PI * 2;
        tmp.copy(warm).lerp(gold, Math.random());
        colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size,
        map: texture,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);

    return {
        points,
        update(time, delta, viewport) {
            const top = viewport.halfH + 2;
            for (let i = 0; i < count; i++) {
                const ix = i * 3;
                positions[ix + 1] += speed[i] * delta;
                positions[ix] += Math.sin(time * 0.8 + phase[i]) * delta * 0.25;
                if (positions[ix + 1] > top) {
                    positions[ix + 1] = -top;
                    positions[ix] = (Math.random() - 0.5 + xBias) * viewport.halfW * 2.4;
                }
            }
            geometry.attributes.position.needsUpdate = true;
            material.opacity = opacity * (0.83 + Math.sin(time * 3) * 0.17);
        },
    };
}

/* ==========================================================
   Pizza al molde 3D (procedural)
   ========================================================== */
function createPizza(glowTexture) {
    const root = new THREE.Group();
    const tilt = new THREE.Group();
    const spin = new THREE.Group();
    root.add(tilt);
    tilt.add(spin);
    tilt.rotation.x = 0.78;

    const rand = mulberry32(1995);
    const insideDisc = (maxR) => {
        const r = Math.sqrt(rand()) * maxR;
        const a = rand() * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
    };

    /* Molde metálico */
    const panMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.95, roughness: 0.28 });
    const panWall = new THREE.Mesh(new THREE.CylinderGeometry(2.28, 2.16, 0.46, 96, 1, true), panMat);
    panWall.material.side = THREE.DoubleSide;
    panWall.position.y = -0.02;
    const panLip = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.045, 12, 96), panMat);
    panLip.rotation.x = Math.PI / 2;
    panLip.position.y = 0.21;
    const panBottom = new THREE.Mesh(new THREE.CircleGeometry(2.16, 96), panMat);
    panBottom.rotation.x = Math.PI / 2;
    panBottom.position.y = -0.25;
    spin.add(panWall, panLip, panBottom);

    /* Masa gruesa y borde dorado */
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xd99a52, roughness: 0.82 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.14, 2.12, 0.36, 96), doughMat);
    base.position.y = -0.04;
    spin.add(base);

    const crustGeo = new THREE.TorusGeometry(2.0, 0.24, 20, 120);
    const crustPos = crustGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < crustPos.count; i++) {
        v.fromBufferAttribute(crustPos, i);
        const a = Math.atan2(v.y, v.x);
        const bump = 1 + Math.sin(a * 9) * 0.025 + Math.sin(a * 23 + 1.3) * 0.015;
        v.x *= bump;
        v.y *= bump;
        crustPos.setXYZ(i, v.x, v.y, v.z * (1 + Math.sin(a * 13) * 0.12));
    }
    crustGeo.computeVertexNormals();
    const crust = new THREE.Mesh(crustGeo, new THREE.MeshStandardMaterial({ color: 0xc77d36, roughness: 0.7 }));
    crust.rotation.x = Math.PI / 2;
    crust.position.y = 0.16;
    spin.add(crust);

    /* Salsa */
    const sauce = new THREE.Mesh(
        new THREE.CylinderGeometry(1.86, 1.86, 0.05, 96),
        new THREE.MeshStandardMaterial({ color: 0xa8281a, roughness: 0.35 })
    );
    sauce.position.y = 0.16;
    spin.add(sauce);

    const dummy = new THREE.Object3D();

    /* Queso fundido (instanced) */
    const cheeseCount = 90;
    const cheese = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 18, 12),
        new THREE.MeshStandardMaterial({ color: 0xf0bf55, roughness: 0.4, metalness: 0.02 }),
        cheeseCount
    );
    for (let i = 0; i < cheeseCount; i++) {
        const [x, z] = insideDisc(1.72);
        const s = 0.22 + rand() * 0.3;
        dummy.position.set(x, 0.19, z);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(s * (1 + rand() * 0.6), 0.05 + rand() * 0.05, s);
        dummy.updateMatrix();
        cheese.setMatrixAt(i, dummy.matrix);
    }
    spin.add(cheese);

    /* Rodajas de calabresa */
    const pepperoniCount = 11;
    const pepperoni = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.27, 0.27, 0.06, 36),
        new THREE.MeshStandardMaterial({ color: 0x7e1a0f, roughness: 0.5 }),
        pepperoniCount
    );
    const placed = [];
    let tries = 0;
    while (placed.length < pepperoniCount && tries < 400) {
        tries++;
        const [x, z] = insideDisc(1.45);
        if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.6)) continue;
        placed.push([x, z]);
        dummy.position.set(x, 0.25, z);
        dummy.rotation.set((rand() - 0.5) * 0.15, 0, (rand() - 0.5) * 0.15);
        dummy.scale.setScalar(0.85 + rand() * 0.3);
        dummy.updateMatrix();
        pepperoni.setMatrixAt(placed.length - 1, dummy.matrix);
    }
    spin.add(pepperoni);

    /* Aceitunas */
    const oliveCount = 12;
    const olives = new THREE.InstancedMesh(
        new THREE.TorusGeometry(0.085, 0.045, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0x1f1f16, roughness: 0.25, metalness: 0.1 }),
        oliveCount
    );
    for (let i = 0; i < oliveCount; i++) {
        const [x, z] = insideDisc(1.6);
        dummy.position.set(x, 0.27, z);
        dummy.rotation.set(Math.PI / 2, 0, rand() * Math.PI);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        olives.setMatrixAt(i, dummy.matrix);
    }
    spin.add(olives);

    /* Albahaca */
    const basilCount = 7;
    const basil = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 14, 8),
        new THREE.MeshStandardMaterial({ color: 0x3f7d2a, roughness: 0.5 }),
        basilCount
    );
    for (let i = 0; i < basilCount; i++) {
        const [x, z] = insideDisc(1.5);
        dummy.position.set(x, 0.29, z);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(0.2, 0.025, 0.11);
        dummy.updateMatrix();
        basil.setMatrixAt(i, dummy.matrix);
    }
    spin.add(basil);

    /* Orégano */
    const oreganoCount = 160;
    const oregano = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.03, 0.01, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x55602a, roughness: 0.9 }),
        oreganoCount
    );
    for (let i = 0; i < oreganoCount; i++) {
        const [x, z] = insideDisc(1.75);
        dummy.position.set(x, 0.3, z);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.setScalar(0.6 + rand());
        dummy.updateMatrix();
        oregano.setMatrixAt(i, dummy.matrix);
    }
    spin.add(oregano);

    /* Vapor */
    const steam = [];
    for (let i = 0; i < 7; i++) {
        const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glowTexture,
                color: 0xfff4e6,
                transparent: true,
                opacity: 0,
                depthWrite: false,
            })
        );
        sprite.userData = { offset: i / 7, x: (rand() - 0.5) * 2.2, drift: (rand() - 0.5) * 0.6 };
        root.add(sprite);
        steam.push(sprite);
    }

    /* Ingredientes flotando alrededor */
    const floaters = new THREE.Group();
    root.add(floaters);
    const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xd8321f, roughness: 0.25, metalness: 0.05 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c8c32, roughness: 0.45, side: THREE.DoubleSide });
    const oliveMat = olives.material;
    const items = [];
    const addFloater = (mesh, radius, angle, height, speed) => {
        mesh.userData = { radius, angle, height, speed, spinX: rand() * 2, spinY: rand() * 2 };
        floaters.add(mesh);
        items.push(mesh);
    };
    for (let i = 0; i < 3; i++) {
        addFloater(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), tomatoMat), 2.9, i * 2.1, 0.6 - i * 0.6, 0.35);
    }
    for (let i = 0; i < 3; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), leafMat);
        leaf.scale.set(0.28, 0.03, 0.14);
        addFloater(leaf, 3.2, i * 2.1 + 1, -0.4 + i * 0.5, 0.28);
    }
    for (let i = 0; i < 2; i++) {
        addFloater(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.07, 12, 24), oliveMat), 2.7, i * 3.1 + 0.5, 0.2, 0.42);
    }

    let intro = 0;

    return {
        group: root,
        skipIntro() {
            intro = 1;
        },
        layout({ halfW, halfH, wide, width }) {
            if (wide && width >= 1100) {
                const scale = Math.min(0.88, halfW / 5.4);
                root.position.set(halfW * 0.46, -0.2, 0);
                root.userData.scale = scale;
            } else if (width > 768) {
                // Tablet / ventana angosta: la pizza asoma por el borde derecho
                root.position.set(halfW - 0.9, -halfH * 0.3, -1.5);
                root.userData.scale = 0.8;
            } else {
                root.position.set(0, -halfH * 0.7, -1.5);
                root.userData.scale = Math.min(0.8, halfW / 3.4);
            }
            root.userData.baseY = root.position.y;
        },
        update(time, delta, pointer, scroll) {
            intro = Math.min(intro + delta / 1.8, 1);
            const ease = 1 - Math.pow(1 - intro, 4);
            const s = (root.userData.scale || 1) * (0.2 + 0.8 * ease);
            root.scale.setScalar(s);

            spin.rotation.y = time * 0.22 + (1 - ease) * -3 + scroll * 2.5;
            tilt.rotation.x = 0.78 + pointer.y * 0.18 - scroll * 0.35;
            tilt.rotation.z = -pointer.x * 0.15 + Math.sin(time * 0.6) * 0.03;
            root.position.y = (root.userData.baseY || 0) + Math.sin(time * 0.9) * 0.12 + scroll * 1.6;

            items.forEach((m) => {
                const d = m.userData;
                const a = d.angle + time * d.speed;
                m.position.set(Math.cos(a) * d.radius, d.height + Math.sin(time * 1.3 + d.angle) * 0.25, Math.sin(a) * d.radius * 0.6);
                m.rotation.x = time * d.spinX;
                m.rotation.y = time * d.spinY;
            });

            steam.forEach((sprite) => {
                const d = sprite.userData;
                const t = (time * 0.18 + d.offset) % 1;
                sprite.position.set(d.x + Math.sin(time + d.offset * 6) * 0.25 + d.drift * t, 0.6 + t * 3.2, 0.4);
                sprite.scale.setScalar(0.8 + t * 2.2);
                sprite.material.opacity = Math.sin(t * Math.PI) * 0.16 * ease;
            });
        },
    };
}

/* ==========================================================
   Piezas doradas flotantes (Productos / Acerca de)
   ========================================================== */
function createFloaters() {
    const group = new THREE.Group();
    const rand = mulberry32(742);
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.22, flatShading: true });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb8541f, metalness: 0.85, roughness: 0.3, flatShading: true });
    const glass = new THREE.MeshStandardMaterial({ color: 0xf6e7c8, metalness: 0.35, roughness: 0.15, flatShading: true });
    const geometries = [
        new THREE.IcosahedronGeometry(0.55, 0),
        new THREE.OctahedronGeometry(0.5, 0),
        new THREE.TorusGeometry(0.42, 0.14, 12, 32),
        new THREE.DodecahedronGeometry(0.45, 0),
        new THREE.TorusKnotGeometry(0.32, 0.1, 80, 12),
    ];
    const materials = [gold, gold, copper, glass];
    const items = [];

    for (let i = 0; i < 16; i++) {
        const mesh = new THREE.Mesh(geometries[i % geometries.length], materials[i % materials.length]);
        const side = i % 2 === 0 ? -1 : 1;
        mesh.userData = {
            side,
            u: 0.45 + rand() * 0.55,
            v: rand() * 2 - 1,
            z: -3 + rand() * 4,
            s: 0.45 + rand() * 0.75,
            rx: (rand() - 0.5) * 1.2,
            ry: (rand() - 0.5) * 1.2,
            phase: rand() * Math.PI * 2,
        };
        group.add(mesh);
        items.push(mesh);
    }

    let view = { halfW: 5, halfH: 3 };
    let intro = 0;

    return {
        group,
        skipIntro() {
            intro = 1;
        },
        layout(viewport) {
            view = viewport;
        },
        update(time, delta, pointer, scroll) {
            intro = Math.min(intro + delta / 1.6, 1);
            const ease = 1 - Math.pow(1 - intro, 3);
            items.forEach((m) => {
                const d = m.userData;
                const x = d.side * view.halfW * d.u;
                const y = d.v * view.halfH * 0.9 + Math.sin(time * 0.7 + d.phase) * 0.3 + scroll * 2 * d.s;
                m.position.set(x + pointer.x * 0.3 * d.s, y, d.z);
                m.rotation.set(time * d.rx + d.phase, time * d.ry, 0);
                m.scale.setScalar(d.s * ease);
            });
        },
    };
}

/* Aleatorio determinístico para que la escena sea siempre igual */
function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
