import { windField } from './studies/wind.js';

// Sample at the pollen, not the stem base. A butterfly resting there has
// the same world-space anchor, even when the daisy leans over a slope.
export const flowerWind =
  windField +
  `
  vec3 nod(vec2 centre, float tick) {
    float nearField=smoothstep(.047,.113,projectionMatrix[1].y);
    if(nearField==0.) return vec3(0.);
    vec4 habit;
    vec4 gust=meadowWind(centre,tick-.18,habit);
    float phase=dot(centre,vec2(-.81,.54))+tick*1.51;
    float sway=.073*(gust.r-.26)+.017*gust.b
              +.018*sin(phase+.63*sin(centre.x+tick*.34)+.56*habit.g);
    return vec3(.707,-.17,-.707)*(sway*nearField);
  }
`;
