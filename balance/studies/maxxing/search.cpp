// Simulated annealing on a subset of valid fields at the 64 large-plot cap.
// Every row can have a different 4-wide horizontal gap, and likewise columns.
// Small shops may use any legal integral 3x3 or 4x4 space the gaps leave.
#include <algorithm>
#include <array>
#include <bit>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <vector>
using namespace std;
using Mask = uint64_t;
using Bytes = array<uint8_t,8>;
uint64_t seed;
uint32_t nextRand() {
  seed ^= seed >> 12;
  seed ^= seed << 25;
  seed ^= seed >> 27;
  return (seed * 2685821657736338717ULL) >> 32;
}
int pick(int n) { return uint64_t(nextRand()) * n >> 32; }
double unit() { return nextRand() * (1.0/4294967296.0); }

struct Box {
  int x, y, size;
  bool collides(Box b) const {
    return x < b.x+b.size && b.x < x+size && y < b.y+b.size && b.y < y+size;
  }
  bool near(Box b) const {
    int dx = max(0,max(b.x-x-size,x-b.x-b.size)), dy = max(0,max(b.y-y-size,y-b.y-b.size));
    return dx*dx + dy*dy <= 25;
  }
};
struct Small { Box b; int k; };
struct Field {
  Bytes row{}, col{};
  Mask factories = 0;
  Small stalls[36]{};
  int n = 0;
  double score = 0;
  Box box(int i) const {
    int x = i%8, y = i/8;
    return {5*x + 4*(x>=row[y]), 5*y + 4*(y>=col[x]), 5};
  }
  bool valid() const {
    if (row[0] && col[0]) return false;
    // Only diagonally adjacent marks could overlap.
    for (int i=0; i<55; i++) if (i%8!=7)
      if (box(i).collides(box(i+9)) || box(i+1).collides(box(i+8))) return false;
    return true;
  }
  void print() const {
    cout << "{\"score\":" << score << ",\"large\":[";
    for(int i=0; i<64; i++){
      Box b = box(i);
      if(i) cout << ',';
      cout << '[' << (6-((factories>>i)&1)) << ',' << b.x << ',' << b.y << ']';
    }
    cout << "],\"small\":[";
    for(int i=0;i<n;i++){
      if (i) cout << ',';
      auto s = stalls[i];
      cout << '[' << s.k << ',' << s.b.x << ',' << s.b.y << ']';
    }
    cout << "]}" << endl;
  }
};
double tower[7][32][32], factory[32][32][32];
void init() {
  for (int p=0; p<32; p++) for (int c=0; c<32; c++){
    double lunch = 1 + .25*(1 - pow(.65,p)*pow(.75,c));
    for(int d=0;d<=6;d++) tower[d][p][c] = lunch * (.6+.4*pow(1.5,d));
    for(int m=0;m<32;m++) factory[m][p][c] = lunch*(28000./26/5500)*(m ? 1+.2*(1-.8*pow(.7,m)) : 1);
  }
}
struct Slot {
  Box b;
  Mask near;
  vector<int> overlaps;
  int k=-1;
};
struct Board {
  vector<Slot> slots;
  Mask reach[64]{}, counts[64]{};
  double rates[64]{}, total=0;
  int large[64]{};
  Mask factories;
  void bump(Mask affected,int k,int d) {
    Mask delta = Mask(d) << (8*k);
    for(;affected;affected &= affected-1) counts[countr_zero(affected)] += delta;
  }
  double value(int i) const {
    Mask w = counts[i];
    int p=(w>>16)&255, c=(w>>24)&255;
    if ((factories>>i)&1) return factory[(w>>32)&255][p][c];
    int n = popcount((w+0x7f7f7f7f7f7fULL)&0x808080808080ULL);
    return tower[n][p][c];
  }
  Board(const Field& f, int nf): factories(f.factories) {
    Mask rows[44]{15,15,15,15};
    for (int i=0; i<64; i++) {
      auto b = f.box(i);
      for (int y=b.y;y<b.y+5;y++) rows[y] |= 31ULL<<b.x;
      for(int j=0;j<64;j++) if (i!=j && b.near(f.box(j))) reach[i] |= 1ULL<<j;
    }
    while(popcount(factories)<nf) factories |= 1ULL<<pick(64);
    while(popcount(factories)>nf) factories &= ~(factories&-factories);
    int k=0, t=nf;
    for (int i=0; i<64; i++){
      if ((factories>>i)&1) { bump(reach[i],5,1); large[k++]=i; }
      else large[t++]=i;
    }
    slots.reserve(180);
    for(int s : {4,3}) for (int y=0;y<=44-s;y++) {
      Mask busy=0;
      for (int z=y;z<y+s;z++) busy |= rows[z];
      Mask mask=busy;
      for(int p=1;p<s;p++) mask |= busy>>p;
      Mask left=((1ULL<<(45-s))-1)&~mask;
      for(;left;left &= left-1) {
        Box b{countr_zero(left),y,s};
        Mask r=0;
        for(int i=0;i<64;i++) if (b.near(f.box(i))) r|=1ULL<<i;
        Slot a{b,r,{}};
        for(int j=0;j<f.n;j++) if(f.stalls[j].b.x==b.x && f.stalls[j].b.y==b.y && f.stalls[j].b.size==s) {
          a.k=f.stalls[j].k;
          bump(r,a.k,1);
        }
        slots.push_back(a);
      }
    }
    for(auto &a:slots)
      for(int i=0;i<int(slots.size());i++) if(a.b.collides(slots[i].b)) a.overlaps.push_back(i);
    for(int i=0;i<64;i++) total += rates[i] = value(i);
  }
  void save(Field& f) const {
    f.factories = factories;
    f.score = total;
    f.n=0;
    for (auto &a:slots) if(a.k>=0) f.stalls[f.n++]={a.b,a.k};
  }
  bool accept(Mask changed,double temp) {
    double delta=0;
    for(Mask m=changed;m;m&=m-1) {
      int i=countr_zero(m);
      delta += value(i)-rates[i];
    }
    if (delta < 0 && (delta < -18*temp || unit() > exp(delta/temp))) return false;
    for(;changed;changed&=changed-1) {
      int i=countr_zero(changed);
      rates[i]=value(i);
    }
    total += delta;
    return true;
  }
  void improve(Field& f,int nf,int iterations,bool warm) {
    save(f);
    const double t0=warm?.32:1.7, decay=pow(.012/t0, 1./iterations);
    double temp=t0;
    for (int j=0;j<iterations;j++,temp*=decay) {
      if(pick(12)==0 && !slots.empty()) {
        auto &a=slots[pick(slots.size())];
        if (a.k<0) continue;
        auto &b=slots[pick(slots.size())];
        if (b.k<0 || a.k==b.k || a.b.size!=b.b.size) continue;
        auto exchange = [&]() {
          bump(a.near,a.k,-1); bump(b.near,b.k,-1);
          swap(a.k,b.k);
          bump(a.near,a.k,1); bump(b.near,b.k,1);
        };
        exchange();
        if(!accept(a.near|b.near,temp)) exchange();
      } else if(nf && pick(9)==0){
        int a=pick(nf), b=nf+pick(64-nf), i=large[a], l=large[b];
        Mask sites=(1ULL<<i)|(1ULL<<l);
        factories ^= sites;
        bump(reach[i],5,-1); bump(reach[l],5,1);
        if (accept(sites|reach[i]|reach[l],temp)) swap(large[a],large[b]);
        else { factories ^= sites; bump(reach[i],5,1); bump(reach[l],5,-1); }
      } else if (!slots.empty()) {
        auto &a=slots[pick(slots.size())];
        int k=a.b.size==3?pick(2):2+pick(3);
        if(a.k==k) continue;
        int blocked[9], n=0;
        Mask touched=a.near;
        for(int i:a.overlaps) if (slots[i].k>=0) {
          blocked[n++]=i;
          touched |= slots[i].near;
          bump(slots[i].near,slots[i].k,-1);
        }
        bump(a.near,k,1);
        if(accept(touched,temp)) {
          for(int i=0;i<n;i++) slots[blocked[i]].k=-1;
          a.k=k;
        } else {
          bump(a.near,k,-1);
          for(int i=0;i<n;i++) {
            auto &other=slots[blocked[i]];
            bump(other.near,other.k,1);
          }
        }
      }
      if (total > f.score+1e-9) save(f);
    }
  }
};

Field randomShape() {
  Field f;
  do {
    f.row.fill(1+pick(7)); f.col.fill(1+pick(7));
    f.row[0]=0;
    int n=pick(10);
    for(int k=0;k<n;k++) (pick(2)?f.row:f.col)[1+pick(7)]=1+pick(7);
    if(pick(2)) swap(f.row,f.col);
  } while(!f.valid());
  return f;
}
Field mutate(const Field& parent) {
  for(int j=0;j<60;j++){
    Field f=parent;
    int n=pick(5)?1:2+pick(3);
    while(n-->0) {
      auto &g=pick(2)?f.row:f.col;
      int i=pick(8), len=pick(4)?1:1+pick(8-i);
      int val=pick(3)?(pick(20)?1+pick(7):pick(9)):g[pick(8)];
      for(int k=i;k<i+len;k++) g[k]=val;
    }
    if((f.row!=parent.row || f.col!=parent.col) && f.valid()) return f;
  }
  return randomShape();
}
int main(int argc,char**argv){
  if (argc!=4) return 1;
  init();
  int nf=atoi(argv[1]),steps=atoi(argv[2]);
  seed=strtoull(argv[3],nullptr,10);
  if (nf<0 || nf>4 || steps<1 || !seed) return 1;
  cout.precision(13);
  Field winner;
  for(int run=0;run<steps;run++){
    vector<Field> elite;
    for (int i=0;i<210;i++){
      Field f;
      int n=elite.size();
      if (i<18 || pick(30)==0) f=randomShape();
      else if (pick(6)==0) f=elite[pick(n)];
      else if (pick(5)==0) {
        const auto &a=elite[pick(n)], &b=elite[pick(n)];
        f=a;
        int first=pick(8), last=first+1+pick(8-first);
        bool rows=pick(2);
        for(int j=first;j<last;j++) (rows?f.row:f.col)[j]=(rows?b.row:b.col)[j];
        if (!f.valid()) f=mutate(a);
      } else f=mutate(elite[pick(n)]);
      Board board(f,nf);
      board.improve(f,nf,i<18?2500:1500,f.n>8 && pick(3));
      if(f.score>winner.score+1e-7) { winner=f; winner.print(); }
      for(auto it=elite.begin();it!=elite.end();it++) if(it->row==f.row && it->col==f.col){
        if(it->score>=f.score) f.score=-1;
        else elite.erase(it);
        break;
      }
      if(f.score>0) {
        elite.push_back(f);
        sort(elite.begin(),elite.end(),[](const Field&a,const Field&b){return a.score>b.score;});
        if (elite.size()>12) elite.pop_back();
      }
    }
  }
}
