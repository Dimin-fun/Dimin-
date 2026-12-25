import { DoubleSide, MeshStandardMaterial, Vector2 } from "three";

// Use the identical plant-space displacement for wood, leaves and flowing points.
export const wind = `
    float h=max(mvPosition.y,0.)*.19;
    float bend=h*h;
    float nearHand=1.-smoothstep(.15,1.9,distance(uPointer,mvPosition.xy));
    mvPosition.x+=bend*(.064*sin(uTime*.92+mvPosition.y*.36)+.025*sin(uTime*1.56));
    mvPosition.xy+=.11*nearHand*uInfluence*(mvPosition.xy-uPointer)*h;
    mvPosition.z+=bend*.056*sin(uTime*.78+mvPosition.x*.82);
`;
export function treeUniforms() {
  return {
    uGrowth: { value: 0 },
    uTime: { value: 0 },
    uPointer: { value: new Vector2(8, 8) },
    uInfluence: { value: 0 },
  };
}

/** Keep Three's standard PBR lighting. Bend in plant space after instancing so every
 * attached petiole follows exactly the same displacement as its parent.
 * @param {ReturnType<typeof treeUniforms>} uniforms @param {boolean} leaf */
export function botanicalMaterial(uniforms, leaf) {
  const material = new MeshStandardMaterial({
    roughness: 0.87,
    metalness: 0,
    vertexColors: !leaf,
    side: DoubleSide,
  });
  material.customProgramCacheKey = () => (leaf ? "dimin-blade" : "dimin-wood");
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `
  uniform float uGrowth, uTime, uInfluence;
  uniform vec2 uPointer;
  ${leaf ? "attribute vec3 leafTiming; varying vec2 vBlade;" : "attribute vec3 centerLine; attribute vec2 growth;"}
  ` +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          leaf
            ? `
    vBlade=uv;
    float unfold=smoothstep(leafTiming.x,leafTiming.y,uGrowth);
    float angle=(1.-unfold)*.97+sin(uTime*1.74+leafTiming.z)*.053*uv.y;
    vec3 transformed=position;
    transformed.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xz;
    transformed.z+=uv.y*uv.y*(.37*(1.-unfold)+.034*sin(uTime*1.65+leafTiming.z));
    transformed.x*=.32+.68*unfold;
    transformed*=unfold;
  `
            : `
    float spread=smoothstep(growth.x-growth.y,growth.x,uGrowth);
    vec3 transformed=mix(centerLine,position,spread);
  `,
        )
        .replace(
          "#include <project_vertex>",
          `
    vec4 mvPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     mvPosition=instanceMatrix*mvPosition;
    #endif
    ${wind}
    mvPosition=modelViewMatrix*mvPosition;
    gl_Position=projectionMatrix*mvPosition;
  `,
        );
    if (leaf)
      shader.fragmentShader =
        "varying vec2 vBlade;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    float d=abs(vBlade.x),t=vBlade.y;
    float mid=1.-smoothstep(.009,.023+fwidth(d)*.45,d);
    float ribs=8.5*t-1.65*d*(1.-.36*d)+.29*vBlade.x;
    float fw=fwidth(ribs);
    float veins=(1.-smoothstep(.012,.025+fw*.46,abs(fract(ribs)-.5)))*(1.-smoothstep(.07,.34,fw));
    float rim=smoothstep(.91,1.,d);
    diffuseColor.rgb*=.63+.46*t+.12*d;
    diffuseColor.rgb+=vec3(.23,.29,.094)*(.76*mid+.29*veins*(1.-d)+.15*rim);
   `,
        );
  };
  return material;
}
