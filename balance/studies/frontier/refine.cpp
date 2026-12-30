// Escape the initial bands. Keep each square on a legal tile and allow
// two-dimensional translations, cascades, rotations and partner swaps.
#define FRONTIER_LIB
#include "search.cpp"
constexpr int N=200, WALL=201;
using Links=uint64_t;
Links contact(int k){return 1ULL<<(8*k);}
double value(Links l){
  int distinct=__builtin_popcountll((l+0x7f7f7f7f7f7fULL)&0x808080808080ULL);
  return worth[distinct][(l>>16)&255][(l>>24)&255];
}
struct Board {
  int nt=0,n=0;
  uint8_t cells[44][44]={};
  Box pos[N]={};
  int m=0, idx[N];
  Box saved[N];
  bool touched[N]={};
  Links links[64]={};
  void stamp(Box p,int id){
    int w=sizes[p.k];
    for(int i=0;i<w;i++)memset(&cells[p.y+i][p.x],id,w);
  }
  double load() {
    int count;double score;
    assert(scanf("%d%lf%d",&nt,&score,&count)==3);
    int t=0;n=nt;
    for(int y=0;y<4;y++)for(int x=0;x<4;x++)cells[y][x]=WALL;
    for(int i=0;i<count;i++){
      Box p;assert(scanf("%d%d%d",&p.k,&p.x,&p.y)==3);
      int b=p.k==T?t++:n++;
      pos[b]=p;stamp(p,b+1);
    }
    assert(t==nt);
    for(int j=0;j<nt;j++)links[j]=survey(j);
    assert(abs(full()-score)<1e-4);
    return score;
  }
  void save(double score) const {
    printf("%d %.8f %d\n",nt,score,n);
    for(int j=0;j<n;j++)printf("%d %d %d\n",pos[j].k,pos[j].x,pos[j].y);
  }
  Links survey(int j) const {
    Links l=0;
    for(int k=nt;k<n;k++)if(near(pos[j],pos[k]))l+=contact(pos[k].k);
    return l;
  }
  double full()const {
    double s=0;
    for(int j=0;j<nt;j++)s+=value(survey(j));
    for(int j=nt;j<n;j++)s+=base[pos[j].k];
    return s;
  }
  void erase(int i) {
    if(touched[i]) {
      if(pos[i].k!=E)stamp(pos[i],0);
    } else {
      saved[m]=pos[i];idx[m++]=i;touched[i]=true;
      if(pos[i].k!=E)stamp(pos[i],0);
    }
    pos[i].k=E;
  }
  bool fits(Box p) const {
    int w=sizes[p.k];
    if(p.x<0||p.y<0||p.x+w>44||p.y+w>44)return false;
    for(int y=p.y;y<p.y+w;y++)for(int x=p.x;x<p.x+w;x++)if(cells[y][x])return false;
    return true;
  }
  bool put(int i,Box p) {
    if(!fits(p))return false;
    pos[i]=p;stamp(p,i+1);return true;
  }
  void undo(){
    for(int a=0;a<m;a++)if(pos[idx[a]].k!=E)stamp(pos[idx[a]],0);
    for(int a=0;a<m;a++){
      int i=idx[a];pos[i]=saved[a];touched[i]=false;
      if(pos[i].k!=E)stamp(pos[i],i+1);
    }
    m=0;
  }
  bool push(int i,int dx,int dy){
    Box p=pos[i];
    int w=sizes[p.k];
    p.x+=dx;p.y+=dy;
    if(p.x<0||p.y<0||p.x+w>44||p.y+w>44)return false;
    erase(i);
    for(int t=0;t<w;t++){
      int v=cells[p.y+(dy==1?w-1:dy?0:t)][p.x+(dx==1?w-1:dx?0:t)];
      if(v && (v==WALL || !push(v-1,dx,dy)))return false;
    }
    pos[i]=p;stamp(p,i+1);return true;
  }
  bool resize(int i,int kind) {
    Box p=pos[i];
    if(p.k==kind)return false;
    erase(i);
    const int padding=sizes[p.k]-sizes[kind];
    if(padding!=0) {
      int d=abs(padding)+1;
      int start=rng(d*d);
      for(int r=0;r<d*d;r++){
        int j=(start+r)%(d*d);
        Box q={p.x+(padding<0?-1:1)*(j%d),p.y+(padding<0?-1:1)*(j/d),kind};
        if(put(i,q))return true;
      }
      return false;
    }
    p.k=kind;
    return put(i,p);
  }
  bool change(){
    const int choice=rng(100);
    int i=rng(n),j=nt+rng(n-nt);
    if(choice<30){
      int d=rng(4);
      return push(i,(d==0)-(d==1),(d==2)-(d==3));
    }
    if(choice<55){
      if(rng(3)==0) i=nt+rng(n-nt);
      Box a=pos[i],b=pos[j];
      if(a.k==b.k)return false;
      erase(i);erase(j);
      int d=sizes[a.k]-sizes[b.k];
      int u=rng(abs(d)+1)*(d<0?-1:1),v=rng(abs(d)+1)*(d<0?-1:1);
      return put(i,{b.x-u,b.y-v,a.k})&&put(j,{a.x+u,a.y+v,b.k});
    }
    if(choice<70){
      int k=pos[j].k;
      int kind=rng(6);
      if(rng(3)==0){
        if(k<=1)kind=1-k;
        else if(k<=4)kind=2+rng(3);
      }
      return resize(j,kind);
    }
    if(choice<80){
      int d=rng(4);
      Box p=pos[j];erase(j);
      int len=1+rng(7);
      p.x+=len*((d==0)-(d==1));p.y+=len*((d==2)-(d==3));
      if(rng(2))p.k=rng(6);
      return put(j,p);
    }
    if(choice<91) {
      // Relocate a support to a newly opened cavity, or insert one.
      bool add=rng(3)!=0;
      if(add && n+1<N){j=n;pos[j]={0,0,E};} else add=false;
      Box p=pos[j];erase(j);
      for(int k=0;k<6;k++){
        int x=rng(42),y=rng(42);if(cells[y][x])continue;
        int kind=(!add && !rng(2)) ? p.k : rng(6);
        if(put(j,{x,y,kind}))return true;
      }
      return false;
    }
    if(choice<93){
      if(n<=nt+6)return false;
      erase(j);return true;
    }
    // Reflect one compact cluster inside its bounding rectangle.
    int x0=pos[i].x,y0=pos[i].y,x1=x0+sizes[pos[i].k],y1=y0+sizes[pos[i].k];
    int X=x0+rng(11)+4,Y=y0+rng(11)+4;
    for(int r=0;r<n;r++) {
      Box p=pos[r];
      if(p.x>=x0&&p.x<=X&&p.y>=y0&&p.y<=Y) {
        x1=max(x1,p.x+sizes[p.k]);y1=max(y1,p.y+sizes[p.k]);erase(r);
      }
    }
    if(m<2)return false;
    int flags=rng(3)+1;
    for(int k=0;k<m;k++) {
      Box a=saved[k];
      if(flags&1)a.x=x0+x1-a.x-sizes[a.k];
      if(flags&2)a.y=y0+y1-a.y-sizes[a.k];
      if(!put(idx[k],a))return false;
    }
    return true;
  }
  double accept(double temp){
    if(!change()){undo();return 0.;}
    // Only a dedicated mutation can add or remove a shop.
    const bool add=m==1&&idx[0]==n, del=m==1&&pos[idx[0]].k==E;
    Links next[64];
    double delta=0.;
    if(add)n++;
    for(int a=0;a<m;a++) delta+=base[pos[idx[a]].k]-base[saved[a].k];
    for(int i=0;i<nt;i++){
      Links l=links[i];
      if(touched[i])l=survey(i);
      else for(int a=0;a<m;a++) {
        if(idx[a]<nt)continue;
        const Box before=saved[a],after=pos[idx[a]];
        if(before.k!=E&&near(pos[i],before)) l-=contact(before.k);
        if(after.k!=E&&near(pos[i],after)) l+=contact(after.k);
      }
      next[i]=l;
      if(l!=links[i])delta+=value(l)-value(links[i]);
    }
    if(delta<0 && rng.unit()>=exp(delta/temp)){
      if(add)n--;
      undo();return 0.;
    }
    copy(next,next+nt,links);
    if(del){
      int j=idx[0];n--;
      if(j!=n){pos[j]=pos[n];stamp(pos[j],j+1);}
    }
    for(int a=0;a<m;a++)touched[idx[a]]=false;
    m=0;
    return delta;
  }
};
int main(int argc,char**argv){
  if(argc<4){fprintf(stderr,"usage: refine rounds moves seed < incoming\n");return 1;}
  init();int rounds=atoi(argv[1]),steps=atoi(argv[2]);
  rng.state=strtoull(argv[3],nullptr,10);
  Board best;
  double high=best.load();
  for(int r=0;r<rounds;r++) {
    Board b=best;
    double s=high;
    const double t[]={.15,.6,.035,.32,1.1};
    double temp=t[r%5],dec=exp(-5./steps);
    for(int k=0;k<steps;k++){
      s+=b.accept(temp);temp*=dec;
      if(s>high+1e-9){best=b;high=s;}
    }
    assert(abs(b.full()-s)<1e-5);
    assert(abs(best.full()-high)<1e-5);
    fprintf(stderr,"refine %d [%d]: %.3f\n",best.nt,r+1,high);
  }
  best.save(high);
}
