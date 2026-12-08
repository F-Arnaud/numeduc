const http=require('http'),fs=require('fs'),path=require('path');
const root=process.argv[2];const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.xml':'application/xml','.txt':'text/plain'};
http.createServer((req,res)=>{const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/contact'&&req.method==='POST'){let b='';req.on('data',d=>b+=d);req.on('end',()=>{const p=new URLSearchParams(b);console.log('POST',[...p]);res.writeHead(303,{Location:'/contact?status='+(p.get('consentement')==='oui'?'success':'error')});res.end();});return;}
 let f=u.pathname==='/'?'/index.html':u.pathname;let fp=path.join(root,f);
 if(!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){if(fs.existsSync(fp+'.html'))fp+='.html';else{res.writeHead(404,{'content-type':types['.html']});return res.end(fs.readFileSync(path.join(root,'404.html')));}}
 res.writeHead(200,{'content-type':types[path.extname(fp)]||'application/octet-stream'});res.end(fs.readFileSync(fp));}).listen(8088,()=>console.log('up'));
