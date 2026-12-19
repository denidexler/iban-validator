// IBAN validator byte loop -> WebAssembly (embedded base64 in main.mjs).
// Build: clang --target=wasm32 -O3 -flto -nostdlib -Wl,--no-entry
//   -Wl,--export=solve -Wl,--import-memory -Wl,-z,stack-size=1024
//   -Wl,--strip-all -Wl,--gc-sections -o solve.wasm solve.c
// acc kept mod 97 after every pair (magic multiply, exact x<1e6).
// Clean LLDD header goes straight to a body loop with no pos checks;
// other lines use the general loop. Caller places '\n' sentinel at
// in[n], output at in+n+64 or later for lookahead reads.
typedef unsigned char u8;
#include "tables.h"
static const unsigned char MUL[36]={10,10,10,10,10,10,10,10,10,10,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100};
static inline int mod97(int x){return x-((int)(((unsigned long long)x*172961ULL)>>24))*97;}
int solve(const u8* in,int n,u8* out,int cap){
 int o=0;const u8* p=in;const u8* end=in+n;
 while(p<end){
  int pos=0,bad=0,h0=-1,h1=-1,h2=-1,h3=-1,acc=0;
  while(*p==32)p++;
  {int a=VAL[p[0]],b2=VAL[p[1]],c=VAL[p[2]],d2=VAL[p[3]];
   if(a>=10&&b2>=10&&c>=0&&c<10&&d2>=0&&d2<10){
    h0=a;h1=b2;h2=c;h3=d2;pos=4;p+=4;
    for(;;){while(*p==32)p++;
     u8 b=*p++;int v=VAL[b];
     if(v>=0){
      int v2=VAL[*p];
      if(v2>=0){int m2=MUL[v2];acc=mod97(acc*(MUL[v]*m2)+(v*m2+v2));pos+=2;p++;
       int v3=VAL[*p];
       if(v3>=0){int v4=VAL[p[1]];
        if(v4>=0){int m4=MUL[v4];acc=mod97(acc*(MUL[v3]*m4)+(v3*m4+v4));pos+=2;p+=2;}}
       continue;}
      acc=mod97(acc*MUL[v]+v);pos++;
     }else if(b==10)break;
     else{bad=1;pos++;}
    }
    goto line_done;
   }}
  for(;;){while(*p==32)p++;
   u8 b=*p++;int v=VAL[b];
   if(v>=0){
    if(pos>=4){
     int v2=VAL[*p];
     if(v2>=0){int m2=MUL[v2];acc=mod97(acc*(MUL[v]*m2)+(v*m2+v2));pos+=2;p++;continue;}
     acc=mod97(acc*MUL[v]+v);pos++;
    }
    else if(pos==0){h0=v;if(v<10)bad=1;pos=1;}
    else if(pos==1){h1=v;if(v<10)bad=1;pos=2;}
    else if(pos==2){h2=v;if(v>=10)bad=1;pos=3;}
    else{h3=v;if(v>=10)bad=1;pos=4;}
   }else if(b==10)break;
   else{bad=1;pos++;}
  }
  line_done:
  if(o+11>cap)return -1;
  int ok=0;
  if(!bad&&pos>=15&&pos<=34&&h0>=10&&h1>=10){int r=mod97(acc*10000+(h0*100+h1));r=mod97(r*100+h2*10+h3);ok=(r==1);}
  unsigned cc=(h0>=10&&h1>=10)?(unsigned)(h0+55)|((unsigned)(h1+55)<<8):0x5858u;
  if(ok){unsigned long long w=cc|0x44494c415620ULL<<16;__builtin_memcpy(out+o,&w,8);out[o+8]=10;o+=9;}
  else{unsigned long long w=cc|0x4c41564e4920ULL<<16;__builtin_memcpy(out+o,&w,8);unsigned t=0x0a44494cu;__builtin_memcpy(out+o+7,&t,4);o+=11;}
 }
 return o;
}

// v4: clean-header body loop, pair unroll x2.
