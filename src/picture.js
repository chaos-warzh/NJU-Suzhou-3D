// Turns the scene into the final picture: render targets, bloom, colour grading, quality levels and their governor.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { U, clamp, lerp } from './core.js';
import { S } from './sky.js';
import { setPressed } from './dom.js';

// grass: near and far tufts, and how far they reach. people: how many walk around.
// treeRadius: detailed trees up to this distance. shadowRadius: sharp shadows up to this distance.
export const QUALITY = [
  {
    pixelRatio: 0.7,
    megapixels: 0.75,
    shadowMap: 1024,
    grass: [0, 0, 32],
    treeRadius: 35,
    mirror: false,
    people: 16,
    samples: 0,
    bloom: false,
    shadowRadius: 60,
  },
  {
    pixelRatio: 1,
    megapixels: 1.3,
    shadowMap: 2048,
    grass: [11000, 16000, 32],
    treeRadius: 50,
    mirror: false,
    people: 30,
    samples: 2,
    bloom: true,
    shadowRadius: 75,
  },
  {
    pixelRatio: 1.35,
    megapixels: 2.1,
    shadowMap: 3072,
    grass: [18000, 42000, 46],
    treeRadius: 70,
    mirror: true,
    people: 46,
    samples: 2,
    bloom: true,
    shadowRadius: 90,
  },
  {
    pixelRatio: 2,
    megapixels: 3.2,
    shadowMap: 3072,
    grass: [26000, 80000, 58],
    treeRadius: 95,
    mirror: true,
    people: 60,
    samples: 2,
    bloom: true,
    shadowRadius: 105,
  },
];

function makeBloom() {
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.7, 1.05);
  // half size is enough for a blur
  const setSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => setSize(w / 2, h / 2);
  const filter = bloom.materialHighPassFilter;
  filter.fragmentShader = filter.fragmentShader.replace(
    /vec4 texel = texture2D\( tDiffuse, vUv \);/,
    'vec4 texel = texture2D( tDiffuse, vUv );texel=vec4(min(max(texel.rgb,vec3(0.)),vec3(60.)),1.);',
  );
  filter.needsUpdate = true;
  return bloom;
}

// sp: sun on the screen, sc: its colour, ray: strength of the light shafts, ex: exposure, asp: aspect ratio
const makeGrading = () =>
  new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      sp: { value: new THREE.Vector3() },
      ex: { value: 1 },
      ray: { value: 0 },
      time: U.time,
      night: U.night,
      asp: { value: 1 },
      sc: { value: new THREE.Color() },
    },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 sp,sc;uniform float ex,ray,time,night,asp;
   vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
   void main(){vec3 c=texture2D(tDiffuse,u).rgb;if(ray>.01){vec2 d=(sp.xy-u)/13.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);vec2 p=u+d*j;float s=0.;for(int i=0;i<13;i++){vec3 k=textureLod(tDiffuse,clamp(p,0.,1.),0.).rgb;float l=dot(k,vec3(.33));s+=smoothstep(.75,2.2,l)*(1.-float(i)/15.);p+=d;}float f=length((sp.xy-u)*vec2(asp,1.));c+=sc*s/13.*ray*.32*smoothstep(1.3,0.,f);}
    c=aces(c*ex);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.97);c=mix(c*vec3(.99,1.,1.015),c*vec3(1.035,1.,.965),smoothstep(.05,.7,l));vec2 v=u-.5;c*=1.-dot(v,v)*.5;c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5)-.5)/170.;gl_FragColor=vec4(c,1.);}`,
  });

const freshGovernor = () => ({ samples: 0, good: 0, cap: 1, stuck: 0, hold: 0, previous: 0, off: false });

/** automatic: the governor may also choose a lower quality level. */
export function makePicture({ renderer, scene, camera, sky, grass }, { level, automatic }) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = makeBloom();
  composer.addPass(bloom);
  const grading = makeGrading();
  composer.addPass(grading);

  let scale = 1;
  let economy = false;
  let governor = freshGovernor();

  // The canvas keeps its size while the governor works: resizing it wipes it, which showed as a black flash.
  // Only the internal picture is scaled.
  let canvasSize = '';
  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    const quality = QUALITY[level];
    const fullRatio = Math.min(
      devicePixelRatio || 1,
      quality.pixelRatio,
      Math.sqrt((quality.megapixels * 1e6) / (w * h)),
    );
    const ratio = fullRatio * scale;
    const samples = quality.samples && (ratio > 1.45 || economy) ? 2 : quality.samples;
    for (const t of [composer.renderTarget1, composer.renderTarget2])
      if (t.samples != samples) {
        t.samples = samples;
        t.dispose();
      }
    const key = [w, h, fullRatio].join();
    if (key != canvasSize) {
      canvasSize = key;
      renderer.setPixelRatio(fullRatio);
      renderer.setSize(w, h, false);
    }
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    grading.uniforms.asp.value = w / h;
  }

  function setLevel(n) {
    level = n;
    const quality = QUALITY[n];
    const { shadow } = sky.sun;
    shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
    if (shadow.map) {
      shadow.map.dispose();
      shadow.map = null;
    }
    grass.set(...quality.grass);
    bloom.enabled = quality.bloom;
    resize();
    setPressed('qu', n);
  }

  /** The player picks a level: the governor starts again and no longer changes it. */
  function chooseLevel(n) {
    automatic = false;
    scale = 1;
    economy = false;
    governor = freshGovernor();
    setLevel(n);
  }

  function setScale(value) {
    scale = value;
    resize();
  }

  // Holds the frame rate by adjusting the internal resolution a little at a time, for every quality level.
  function govern(fps) {
    const g = governor;
    if (++g.samples < 2 || g.off) return;
    if (fps < 56) tooSlow(g, fps);
    else fastEnough(g, fps);
  }

  function tooSlow(g, fps) {
    g.good = 0;
    if (g.hold) {
      // the last step up was too much: stay below it
      g.cap = Math.max(0.5, scale * 0.94);
      g.hold = 0;
    }
    if (g.previous && fps < g.previous * 1.03) g.stuck++;
    else g.stuck = 0;
    g.previous = fps;
    if (g.stuck <= 2 && scale > 0.56) {
      setScale(Math.max(0.55, scale * clamp(Math.sqrt(fps / 58), 0.8, 0.95)));
    } else if (automatic && level > 0) {
      Object.assign(g, { samples: 0, stuck: 0, previous: 0, cap: 1 });
      scale = 1;
      setLevel(level - 1);
    } else if (!economy) {
      economy = true;
      Object.assign(g, { stuck: 0, previous: 0 });
      setScale(Math.max(scale, 0.75));
    } else if (g.stuck > 2) {
      // fewer pixels do not help on this device, so give it a decent picture
      g.off = true;
      setScale(0.8);
    }
  }

  function fastEnough(g, fps) {
    g.previous = 0;
    g.stuck = 0;
    if (g.hold && ++g.hold > 6) g.hold = 0;
    if (fps > 57 && scale < g.cap && ++g.good > 4) {
      g.good = 0;
      g.hold = 1;
      setScale(Math.min(g.cap, scale * 1.06));
    }
  }

  const sunOnScreen = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();
  function grade(overcast) {
    const night = U.night.value;
    const u = grading.uniforms;
    sunOnScreen.copy(U.sun.value).multiplyScalar(1000).add(camera.position).project(camera);
    u.sp.value.copy(sunOnScreen).multiplyScalar(0.5).addScalar(0.5);
    const facingSun = camera.getWorldDirection(viewDirection).dot(U.sun.value);
    u.ray.value = QUALITY[level].bloom ? clamp(facingSun * 2) * (1 - night) * (1 - overcast) : 0;
    u.sc.value.copy(S.sun);
    u.ex.value = lerp(1.55, 2.1, night);
    bloom.strength = lerp(0.16, 0.5, night);
  }

  /** One sharper picture on its own canvas; the running game keeps its size. */
  function takePhoto() {
    const w = innerWidth;
    const h = innerHeight;
    const ratio = Math.min(2, 2560 / w, Math.max(1, devicePixelRatio || 1) * 1.5);
    const photo = document.createElement('canvas');
    try {
      composer.setPixelRatio(ratio);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      renderer.shadowMap.needsUpdate = true;
      composer.render();
      photo.width = renderer.domElement.width;
      photo.height = renderer.domElement.height;
      photo.getContext('2d').drawImage(renderer.domElement, 0, 0);
    } finally {
      canvasSize = '';
      resize();
    }
    composer.render();
    return photo;
  }

  addEventListener('resize', resize);
  setLevel(level);

  return {
    composer,
    setLevel,
    chooseLevel,
    govern,
    grade,
    takePhoto,
    render() {
      renderer.info.reset();
      composer.render();
    },
    get level() {
      return level;
    },
    get quality() {
      return QUALITY[level];
    },
    get economy() {
      return economy;
    },
    get scale() {
      return scale;
    },
  };
}
