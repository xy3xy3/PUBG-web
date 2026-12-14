import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import type {OutputPass} from 'three/addons/postprocessing/OutputPass.js'

// GTAOPass still computes and denoises AO in Diffuse mode, but emits only
// the copy draw. Resolve the two existing inputs there instead of multiplying
// the whole framebuffer in a separate blend draw, before bloom and the hands.
export function fieldGrade(ao:GTAOPass,output:OutputPass){
  ao.output=GTAOPass.OUTPUT.Diffuse
  ao.copyMaterial.uniforms.tVisibility={value:ao.gtaoMap}
  ao.copyMaterial.fragmentShader=/* glsl */`
    uniform sampler2D tDiffuse;
    uniform sampler2D tVisibility;
    varying vec2 vUv;

    void main(){
      vec4 scene=texture2D(tDiffuse,vUv);
      float visibility=clamp(texture2D(tVisibility,vUv).r,0.,1.);
      // Screen-space AO cannot separate direct and indirect lighting.
      // Keep the contact shadow on diffuse surfaces; spare bright reflections.
      float light=dot(scene.rgb,vec3(.2126,.7152,.0722));
      float strength=mix(.62,.14,smoothstep(.35,1.2,light));
      gl_FragColor=vec4(scene.rgb*(1.-strength*(1.-visibility)),scene.a);
    }`

  // Display-linear, after ACES and before exactly one output transfer.
  // Fade tint and contrast to zero at both ends, preserving black and white.
  output.material.fragmentShader=output.material.fragmentShader.replace('// color space',`
    float luma=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
    vec3 rgb=mix(vec3(luma),gl_FragColor.rgb,.96);
    vec3 tint=mix(vec3(-.06,0.,.08),vec3(.065,.005,-.07),smoothstep(.12,.68,luma));
    float curve=.17*(luma-.38)+.11*(1.-smoothstep(.0,.2,luma));
    vec2 corner=vUv*(1.-vUv);
    float edge=.035*(1.-smoothstep(.0,.03,corner.x*corner.y));
    gl_FragColor.rgb=rgb+rgb*(1.-rgb)*(tint+curve-edge);
  `)
}
