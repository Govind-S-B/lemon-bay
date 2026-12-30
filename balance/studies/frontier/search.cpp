// Legal tiles throughout. One four-cell band, eight five-cell bands.
// Proposed sponsorship and lunch are independent. Production normalized to
// the level-one tower. Non-tower revenue is deliberately approximate for search.
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
using namespace std;

struct RNG {
  uint64_t state = 0xabcde1937ULL;
  inline uint32_t next() {
    state ^= state<<13;
    state ^= state>>7;
    state ^= state<<17;
    return state>>32;
  }
  inline int operator()(int n) { return ((uint64_t)n*next())>>32; }
  double unit() { return (1.+next())/4294967297.; }
} rng;
const char* names[] = {"press","news","pizza","coffee","market","factory","tower"};
constexpr int sizes[] = {3,3,4,4,4,5,5,1};
constexpr double base[] = {1./3/5500,1.8/5500,8./5500,40./5500,200./5500,28000./26/5500,0.,0.};
constexpr int T=6,E=7;
struct Cell {
  int8_t k,offset;
  int w() const { return sizes[k]; }
};
struct Row {
  Cell cells[44];
  int n = 0;
  int width=5, left=0, y=0;
  void push(int k) { cells[n++] = {int8_t(k),int8_t(rng(width-sizes[k]+1))}; }
  void shuffle() { for(int i=1;i<n;i++) swap(cells[i],cells[rng(i+1)]); }
  int pick() const { return rng(n); }
  int sum(int a, int b) const {int total=0;for(;a<b;a++)total+=cells[a].w(); return total;}
  void check() const {
    assert(sum(0,n)==44-left);
    for(int i=0;i<n;i++)
      assert(cells[i].offset >=0 && cells[i].offset + cells[i].w() <= width);
  }
  void adjust(Cell& c) const {if (c.offset+c.w()>width) c.offset = width-c.w();}
  void replace(int start, int len, const Cell* p, int cnt) {
    assert(n-len+cnt<=44);
    memmove(cells+start+cnt, cells+start+len, (n-start-len)*sizeof(Cell));
    n=n-len+cnt;
    for(int i=0;i<cnt;i++){cells[start+i]=p[i];adjust(cells[start+i]);}
  }
};
struct Box {int x,y,k;};
bool flexible=false;
struct Layout {
  Row r[9];
  Layout()=default;
  Layout(int nt,int narrow) {
    int y=0;
    int t[9]={};
    for(int i=0;i<9;i++) {
      auto &a=r[i];
      a.width = i==narrow ? 4 : 5;
      a.left = i==0 ? 4 : 0;
      a.y = y;
      y+=a.width;
    }
    for(int i=0;i<nt;) {
      int j=rng(9);
      if(j==narrow || t[j]==8)continue;
      t[j]++;i++;
    }
    for(int j=0;j<9;j++) {
      auto &a=r[j]; int z=44-a.left;
      for(int i=0;i<t[j];i++) {a.push(T);z-=5;}
      while(z>=3) {int k=rng(1+(z>=4 ? (a.width==5&&z>=5?5:4):1));a.push(k); z-=sizes[k];}
      while(z-->0) a.push(E);
      a.shuffle(); a.check();
    }
  }
  int boxes(Box* boxes) const {
    int n=0;
    for(const auto &a:r) {
      int x=a.left;
      for(int i=0;i<a.n;i++) {
        const Cell c=a.cells[i];
        if(c.k!=E)boxes[n++]={x,a.y+c.offset,c.k};
        x+=c.w();
      }
    }
    return n;
  }
  int towers() const {
    int n=0;
    for (const auto& a:r) for(int i=0;i<a.n;i++) n+=(a.cells[i].k==T);
    return n;
  }
  void save(FILE* out,double score) const {
    Box box[200];int count=boxes(box);
    fprintf(out,"%d %.8f %d\n",towers(),score,count);
    for(int i=0;i<count;i++)fprintf(out,"%d %d %d\n",box[i].k,box[i].x,box[i].y);
  }
  bool mutate(int& u,int& v) {
    u = rng(9);v=rng(8);if(v>=u)v++;
    auto &a=r[u],&b=r[v];
    int i=a.pick(),j=b.pick();
    auto &c=a.cells[i],&d=b.cells[j];
    int m=rng(100);
    if(m<16) {
      if (c.k==d.k || c.w()!=d.w() || d.w()>a.width || c.w()>b.width) return false;
      swap(c.k,d.k);
    } else if(m<33) {
      int z=a.pick();
      if(c.k==a.cells[z].k && c.offset==a.cells[z].offset)return false;
      swap(c,a.cells[z]);
    } else if(m<42) {
      if(c.w()==a.width || c.k==E)return false;
      c.offset=(c.offset+1+rng(a.width-c.w()))%(a.width-c.w()+1);
    } else if(m<61) {
      if(c.w()>4 || c.k==E)return false;
      auto k = c.w()==3 ? rng(2) : 2+rng(3);
      if(c.k==k)return false;
      c.k=k;
    } else if(m<83) {
      // Partition one interval differently, retaining all towers.
      int n=min(a.n-i, 1+rng(4)); int t=0;
      int size=0; Row blk; blk.width=a.width;
      for(int z=i;z<i+n;z++){ if(a.cells[z].k==T) t++; size+=a.cells[z].w(); }
      if(flexible&&a.width==5&&rng(2)) {
        int newCount=t+(rng(2)?1:-1);
        if(newCount<0 || newCount*5>size)return false;
        t=newCount;
      } else if(size==t*5)return false;
      while(t--){blk.push(T);size-=5;}
      while(size>=3&&rng(100)>3){int k=rng(2+(size>=4?3:0)+(size>=5 && a.width==5?1:0));blk.push(k);size-=sizes[k];}
      while(size-->0)blk.push(E);
      blk.shuffle();
      a.replace(i,n,blk.cells,blk.n);
    } else if(m<97) {
      // Matching intervals in arbitrary bands exchange places.
      int na=1, nb=1, wa=c.w(), wb=d.w();
      int minw=1+rng(9);
      while(wa!=wb||wa<minw) {
        if(wa<=wb){if(i+na==a.n)return false;wa+=a.cells[i+na++].w();}
        else {if(j+nb==b.n)return false;wb+=b.cells[j+nb++].w();}
      }
      if(b.width==4)for(int x=i;x<i+na;x++)if(a.cells[x].w()>4)return false;
      if(a.width==4)for(int x=j;x<j+nb;x++)if(b.cells[x].w()>4)return false;
      Row temp;
      temp.n=na;memcpy(temp.cells,a.cells+i,sizeof(Cell)*na);
      a.replace(i,na,b.cells+j,nb); b.replace(j,nb,temp.cells,na);
    } else {
      if(a.width!=b.width||a.left!=b.left) return false;
      swap(a.cells,b.cells);swap(a.n,b.n);
    }
    return true;
  }
};
alignas(64) double worth[7][32][32];
void init() {
  for(int n=0;n<=6;n++)for(int p=0;p<32;p++)for(int c=0;c<32;c++)
    worth[n][p][c] = (0.6 + 0.4*pow(1.5,n))*(1.25-0.25*pow(.65,p)*pow(.75,c));
}
inline bool near(const Box&a,const Box&b) {
  const int dx=max(0,max(b.x-a.x-5,a.x-b.x-sizes[b.k]));
  const int dy=max(0,max(b.y-a.y-5,a.y-b.y-sizes[b.k]));
  return dx*dx+dy*dy<=25;
}
struct Compiled {
  Box tower[9], other[15];
  int nt,no;
  double support;
  void load(const Row&a){
    nt=no=0;support=0;
    int x=a.left;
    for(int i=0;i<a.n;i++){
      Cell c=a.cells[i];
      if(c.k==T)tower[nt++]={x,a.y+c.offset,c.k};
      else if(c.k!=E){other[no++]={x,a.y+c.offset,c.k};support+=base[c.k];}
      x+=c.w();
    }
  }
};
struct Cache {
  Compiled row[9];
  double score[9];
  double eval(int i) const {
    double result=row[i].support;
    for(int t=0;t<row[i].nt;t++){
      const auto &a=row[i].tower[t];
      unsigned mask=0;int p=0,c=0;
      for(int j=max(i-2,0);j<=min(i+2,8);j++){
        const auto &b=row[j];
        for(int z=0;z<b.no;z++){
          auto &s=b.other[z];
          if(near(a,s)){
            mask |= 1u<<s.k;
            p+=s.k==2;c+=s.k==3;
          }
        }
      }
      result+=worth[__builtin_popcount(mask)][p][c];
    }
    return result;
  }
  double init(const Layout&l) {
    for(int i=0;i<9;i++)row[i].load(l.r[i]);
    double s=0;for(int i=0;i<9;i++)s+=score[i]=eval(i);
    return s;
  }
};
#ifndef FRONTIER_LIB
int main(int argc,char** argv) {
  if(argc<5){fprintf(stderr,"usage: search towers rounds moves seed\n");return 1;}
  int t=atoi(argv[1]),rounds=atoi(argv[2]),n=atoi(argv[3]);
  rng.state=strtoull(argv[4],nullptr,10); init();
  Layout best, peaks[65]; double high=-1, frontier[65]={};
  flexible=t==0;
  for(int r=0;r<rounds;r++) {
    bool polish = r>=9 && (r%2);
    Layout current = polish ? best : Layout(flexible?(44+r%9):t,(r*5)%9);
    Cache cache;
    double s=cache.init(current);
    for(int k=0;k<n;k++){
      double temp=(polish?.50:3.)*exp(-5.75*k/n);
      Layout next = current;
      int u,v;
      while(!next.mutate(u,v)) {}
      Cache cp=cache;
      cp.row[u].load(next.r[u]);cp.row[v].load(next.r[v]);
      double delta=0;
      for(int j=0;j<9;j++) if(abs(j-u)<=2 ||abs(j-v)<=2)
        delta+=(cp.score[j]=cp.eval(j))-cache.score[j];
      if(delta>=0||rng.unit()<exp(delta/temp)){
        current=next;cache=cp;s+=delta;
        if(s>high){high=s;best=current;}
        if(flexible&&s>=225) {
          int nt=current.towers();
          if(s>frontier[nt]){frontier[nt]=s;peaks[nt]=current;}
        }
      }
    }
    for(auto &a:best.r)a.check();
    fprintf(stderr,"%d [%d] %.3f\n",t,r+1,high);
  }
  if(flexible){
    for(int i=44;i<=52;i++)if(frontier[i]>0){
      char path[80]; snprintf(path,sizeof path,"work/%d.mix",i);
      FILE* f=fopen(path,"w");assert(f);peaks[i].save(f,frontier[i]);fclose(f);
    }
  } else best.save(stdout,high);
}
#endif
