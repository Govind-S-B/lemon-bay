// Reuse the fixed-field geometry generator. Rank the plots by the gain
// from sorting the expected sponsor population into the best locations.
#define FRONTIER_LIB
#include "../frontier/search.cpp"

constexpr double lunchBoost=0.25;
double sponsorP=.4, perType=1.5;
double probability[32][32], cap[66], gain[14];
void prepare(int n) {
  // cap[k] = E[min(k, number of sponsored Towers)] for n Towers.
  double pmf[66]={1};
  for(int i=0;i<n;i++)for(int k=i+1;k>=0;k--)
    pmf[k]=(1-sponsorP)*pmf[k]+(k?sponsorP*pmf[k-1]:0);
  for(int k=0;k<=n+1;k++)for(int j=0;j<=n;j++)cap[k]+=min(k,j)*pmf[j];
  for(int i=0;i<32;i++)for(int j=0;j<32;j++)probability[i][j]=1-pow(.65,i)*pow(.75,j);
  for(int i=0;i<14;i++)gain[i]=(pow(perType,i/2)-1)*(1+lunchBoost*(i%2));
}
double limited(double x) {
  int k=(int)x;
  return cap[k]+(cap[k+1]-cap[k])*(x-k);
}
struct Model {
  Compiled row[9];
  double bins[9][14], baseRate[9];
  void update(int i) {
    baseRate[i]=row[i].support;
    fill_n(bins[i],14,0.);
    for(int t=0;t<row[i].nt;t++) {
      auto &a=row[i].tower[t];
      unsigned mask=0;
      int p=0,c=0;
      for(int j=max(0,i-2);j<=min(8,i+2);j++)for(int z=0;z<row[j].no;z++) {
        auto &s=row[j].other[z];
        if(!near(a,s))continue;
        mask|=1u<<s.k;
        p+=s.k==2;c+=s.k==3;
      }
      int d=2*__builtin_popcount(mask);
      double q=probability[p][c];
      bins[i][d]+=1-q;bins[i][d+1]+=q;
      baseRate[i]+=1+lunchBoost*q;
    }
  }
  // Group sizes are fractional means. Replacing random set sizes by their means
  // keeps the search cheap; the final trial code evaluates the joint rolls.
  double score() const {
    double s=0,cumulative=0,prev=0;
    for(double x:baseRate)s+=x;
    for(int i=13;i>=2;i--) {
      for(const auto& r:bins)cumulative+=r[i];
      double curr=limited(cumulative);
      s+=(curr-prev)*gain[i];prev=curr;
    }
    return s;
  }
};
int main(int argc,char** argv) {
  if(argc<5)return 1;
  int t=atoi(argv[1]),rounds=atoi(argv[2]),n=atoi(argv[3]);
  rng.state=strtoull(argv[4],nullptr,10);
  if(argc>6){sponsorP=atof(argv[5]);perType=atof(argv[6]);}
  prepare(t);
  Layout best;
  double high=-1;
  for(int r=0;r<rounds;r++) {
    bool polish=r>=9 && (r%2);
    Layout current=polish ? best : Layout(t,(r*5)%9);
    Model cache;
    for(int j=0;j<9;j++)cache.row[j].load(current.r[j]);
    for(int j=0;j<9;j++)cache.update(j);
    double s=cache.score();
    if(s>high)high=s,best=current;
    for(int k=0;k<n;k++){
      double temp=(polish?.65:3.5)*exp(-6.*k/n);
      Layout next=current;
      int u,v;
      while(!next.mutate(u,v)) {}
      Model cp=cache;
      cp.row[u].load(next.r[u]);cp.row[v].load(next.r[v]);
      for(int j=0;j<9;j++)if(abs(j-u)<=2||abs(j-v)<=2)cp.update(j);
      double ss=cp.score();
      if(ss>=s||rng.unit()<exp((ss-s)/temp)){
        current=next;cache=cp;s=ss;
        if(s>high)high=s,best=current;
      }
    }
    for(auto &a:best.r)a.check();
  }
  Box box[200];int count=best.boxes(box);
  fprintf(stderr,"%d Towers, adaptive geometry search %.4f base towers\n",t,high);
  printf("%d %.8f %d\n",t,high,count);
  for(int i=0;i<count;i++)printf("%d %d %d\n",box[i].k,box[i].x,box[i].y);
  return 0;
}
