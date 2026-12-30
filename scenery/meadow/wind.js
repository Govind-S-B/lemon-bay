// One front moves across the slope. The silky leaf, heavy crown and
// nodding seed use different recovery times at the same fixed root.
export const windField = `
  uniform sampler2D grain;
  vec4 meadowWind(vec2 root,float tick,out vec4 habit) {
    vec2 q=vec2(root.x-root.y,-root.x-root.y)*.70710678;
    habit=textureLod(grain,q*vec2(.014,.018),0.)-.5;
    vec2 flow=vec2(q.x+.38*q.y+habit.a*4.3-tick*2.27,q.y+habit.b*.58);
    vec4 wind=textureLod(grain,flow*vec2(.017,.0068),0.)-.5;
    wind.r=smoothstep(-.14,.46,wind.a+.27*wind.b);
    return wind;
  }
`;
