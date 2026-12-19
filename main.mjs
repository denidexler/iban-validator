import{readdirSync,openSync,readSync,writeSync,closeSync}from'node:fs';
const e=process.env,I=e.MAKEFUN_INPUT_DIR||'/input',O=e.MAKEFUN_OUTPUT_DIR||'/output';
let pages=256,mem=new WebAssembly.Memory({initial:pages}),buf=new Uint8Array(mem.buffer),solve;
for(const name of readdirSync(I)){
 if(!name.endsWith('.in'))continue;
 const fd=openSync(I+'/'+name,'r');
 let size=readSync(fd,buf,8192,buf.length-8192-2097152,0);
 while(size===buf.length-8192-2097152){mem.grow(pages);pages*=2;buf=new Uint8Array(mem.buffer);const more=readSync(fd,buf,8192+size,buf.length-8192-size-2097152,size);if(!more)break;size+=more;}
 closeSync(fd);
 buf[8192+size]=10;
 if(!solve)solve=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from('AGFzbQEAAAABCQFgBH9/f38BfwIPAQNlbnYGbWVtb3J5AgABAwIBAAcJAQVzb2x2ZQAACvoIAfcIAgx/AX4CQCABQQFODQBBAA8LIAAgAWohBEEAIQUDQCAAIgFBAWohACABLQAAIgZBIEYNAAJAAkACQAJAIAYsAICIgIAAIgdBCkgNACAALQAALACAiICAACIIQQpIDQAgAEEBai0AACIGQVBqQf8BcUEJSw0AIABBAmotAAAiAEFQakH/AXFBCkkNAQtBfyEJQQAhCkF/IQtBfyEIQX8hB0EAIQxBACENDAELIAAsAICIgIAAIQkgBiwAgIiAgAAhC0EEIQYgAUEEaiEAQQAhCkEAIQwDQCAGIQ0DQCAAIgFBAWohACABLQAAIgZBIEYNAAJAAkAgBiwAgIiAgAAiDkEASA0AIAAtAAAsAICIgIAAIgZBAEgNASAKIA4tAICKgIAAbCAOaiAGLQCAioCAAGwgBmoiAKxCoccKfkIYiKdBn39sIABqIQogAUECaiEAIA1BAmohBiABLQACLACAiICAACIOQQBIDQMgAS0AAywAgIiAgAAiD0EASA0DIAogDi0AgIqAgABsIA5qIA8tAICKgIAAbCAPaiIArEKhxwp+QhiIp0Gff2wgAGohCiABQQRqIQAgDUEEaiEGDAMLIAZBCkYNBEEBIQwgDUEBaiENDAELCyAKIA4tAICKgIAAbCAOaiIBrEKhxwp+QhiIp0Gff2wgAWohCiANQQFqIQYMAAsLA0AgASIAQQFqIQEgAC0AACIGQSBGDQACQAJAIAYsAICIgIAAIg5BAEgNAAJAIA1BBEgNACABLQAALACAiICAACIGQQBIDQIgCiAOLQCAioCAAGwgDmogBi0AgIqAgABsIAZqIgGsQqHHCn5CGIinQZ9/bCABaiEKIABBAmohASANQQJqIQ0MAwsCQCANDQBBASENQQEgDCAGQVBqQf8BcUEKSRshDCAOIQcMAwsCQAJAAkAgDUF/ag4CAAECC0EBIAwgBkFQakH/AXFBCkkbIQxBAiENIA4hCAwEC0EBIAwgBkFGakH/AXFB9gFJGyEMQQMhDSAOIQsMAwtBASAMIAZBRmpB/wFxQfYBSRshDEEEIQ0gDiEJDAILAkAgBkEKRw0AIAEhAAwDC0EBIQwgDUEBaiENDAELIAogDi0AgIqAgABsIA5qIgCsQqHHCn5CGIinQZ9/bCAAaiEKIA1BAWohDQwACwsCQCAFQQtqIg4gA0wNAEF/DwtBASEGAkAgDA0AIA1BcWpBE0sNACAHQQpIDQAgCEEKSA0AIAtBCmwgCWogCCAKQZDOAGxqIAdB5ABsaiIBrEKhxwp+QhiIp0Gff2wgAWpB5ABsaiIBrEKhxwp+QhiIp0Gff2wgAWpBAUchBgtC2LABIRACQCAHQQpIDQAgCEEKSA0AIAdBN2ogCEEIdEGA7gBqcq0hEAsgAiAFaiEBAkACQCAGDQAgAUEIakEKOgAAIAEgEEKAgICxlYjTpMQAhDcAACAFQQlqIQUMAQsgASAQQoCAgMnkydWgzACENwAAIAFBzJKR0gA2AAcgDiEFCyAAIARJDQALIAULC6wCAQBBgAgLpAL///////////////////////////////////////////////////////////////8AAQIDBAUGBwgJ/////////woLDA0ODxAREhMUFRYXGBkaGxwdHh8gISIj////////CgsMDQ4PEBESExQVFhcYGRobHB0eHyAhIiP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////CgoKCgoKCgoKCmRkZGRkZGRkZGRkZGRkZGRkZGRkZGRkZGRk','base64')),{env:{memory:mem}}).exports.solve;
 const outPtr=8192+size+64;
 let o=solve(8192,size,outPtr,buf.length-outPtr);
 while(o<0){mem.grow(pages);pages*=2;buf=new Uint8Array(mem.buffer);o=solve(8192,size,outPtr,buf.length-outPtr);}
 const ofd=openSync(O+'/'+name.slice(0,-3)+'.out','w');
 writeSync(ofd,buf,outPtr,o);closeSync(ofd);
}
