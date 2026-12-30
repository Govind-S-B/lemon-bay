// Glimpsed through the surface in the shallows. Work on the water plane so
// refraction, foreshortening and occlusion by rocks all agree.
export const minnows = `
// Each fish follows a different radius with a short delay. The centre
// and the axes drift slowly, so successive visits to the cove differ.
vec2 swim(float age, int i){
  float k=float(i);
  float turn=1.23+.252*age+.112*sin(.612*age)+.037*sin(1.17*age)
             -.259*k+.025*sin(1.28*age+3.4*k);
  vec2 centre=vec2(.157,.119)*sin(vec2(.295,.241)*age);
  vec2 radius=vec2(2.58,1.67)+vec2(.195,.129)*sin(vec2(.275,.296)*age);
  float lateral=i==0?0.:(i==1?.365:-.27);
  vec2 axes=radius+lateral+.037*sin(.67*age+2.95*k);
  vec2 here=axes*vec2(cos(turn),sin(turn));
  here.y-=.174*here.x;
  return centre+here;
}
vec3 shoalOfFish(vec3 water, vec2 q, float depth, float px, vec2 distortion){
  float close=smoothstep(.077,.187,projectionMatrix[1][1])*(1.-smoothstep(.016,.032,px));
  vec2 cove=q-vec2(23.86,-23.86);
  if(close<=0. || depth<.11 || dot(cove,cove)>16.) return water;

  vec2 lead=swim(time,0);
  if(dot(cove-lead,cove-lead)>4.84) return water;
  for(int i=0;i<3;i++){
    float k=float(i);
    vec2 here=i==0?lead:swim(time,i);
    vec2 d=cove-here;
    if(dot(d,d)>.25) continue;
    // A little anticipation steers the snout into each turn.
    vec2 facing=normalize(swim(time+.126,i)-here);
    float span=i==0?.602:(i==1?.483:.526);
    vec2 forward=d+vec2(.047,.036)*distortion;
    vec2 p=vec2(dot(facing,forward),dot(vec2(-facing.y,facing.x),forward))/span;

    // A travelling bend grows into the fork of the tail. The swept
    // pectorals, translucent fan and round head share this centreline.
    float t=.356-p.x;
    float wriggle=8.1*time+3.73*k+.54*sin(3.03*time+1.76*k);
    float bend=t*t*(.081+.042*cos(1.14*time+k))*sin(wriggle-4.47*t);
    float side=p.y-bend, w=abs(side);
    float u=clamp(t/.739,0.,1.);
    float width=.292*sqrt(u*(1.-u))*(1.-.762*u)+.028*u;
    float body=max(w-width,max(-t,t-.738));
    float fork=max(w-.034-.55*(t-.723),max(.692-t,t-.867-.69*w));
    float flare=.163+.019*sin(wriggle*.5);
    float fin=max(abs(t-.236-.878*w)-.063,max(w-flare,.035-w));
    float blur=.015+px/span;
    float fill=1.-smoothstep(-blur,blur,body);
    float fringe=1.-smoothstep(-blur,blur,min(fin,fork));
    float envelope=close*smoothstep(.11,.48,depth)*(.97-.46*smoothstep(.83,2.94,depth));
    float turnLight=.53+.47*sin(.74*time+1.73*facing.y+1.13*k);
    vec3 dark=vec3(.037,.271,.293);
    vec3 gilt=mix(vec3(.723,.926,.795),vec3(.989,.837,.389),turnLight);
    vec3 tint=mix(dark,gilt,.51+.324*turnLight);
    float back=(1.-smoothstep(.023,.116,abs(side-.035)))*(1.-smoothstep(.24,.617,t));
    vec3 ink=mix(dark,tint,back);
    ink+=vec3(.279,.264,.203)*(1.-smoothstep(.0,.027+blur,abs(side+.017)))*(1.-smoothstep(.136,.515,t));
    float eye=1.-smoothstep(.001,.025+blur,length(vec2(t-.111,w-.058)));
    ink=mix(ink,dark,.946*eye);
    vec3 fan=mix(dark,gilt,.056+.089*smoothstep(.76,.97,t));
    water=mix(water,fan,.485*fringe*envelope);
    water=mix(water,ink,.61*fill*envelope);
  }
  return water;
}
`;
