const MAX = 10 * 1024 * 1024;

export default {
 async fetch(req, env) {
  const url = new URL(req.url);
  const cors = {
   "Access-Control-Allow-Origin": "*",
   "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
   "Access-Control-Allow-Headers": "Content-Type,X-File-Name"
  };
  const json = (data,status=200) =>
   new Response(JSON.stringify(data),{
    status,headers:{...cors,"Content-Type":"application/json"}
   });

  if(req.method==="OPTIONS")
   return new Response(null,{headers:cors});

  if(url.pathname==="/api/files" && req.method==="GET"){
   const listed=await env.FILES.list({limit:100});
   return json({files:listed.objects.map(o=>({
    key:o.key,name:o.customMetadata?.originalName||o.key,
    size:o.size
   }))});
  }

  if(url.pathname==="/api/upload" && req.method==="POST"){
   const name=decodeURIComponent(req.headers.get("X-File-Name")||"");
   const size=Number(req.headers.get("Content-Length")||0);
   if(!name || name.length>180 || /[/\\\x00-\x1f]/.test(name))
    return json({error:"잘못된 파일 이름"},400);
   if(!size || size>MAX)
    return json({error:"파일 크기 제한 초과"},413);

   const key=crypto.randomUUID();
   await env.FILES.put(key,req.body,{
    httpMetadata:{contentType:"application/octet-stream"},
    customMetadata:{originalName:name}
   });
   return json({message:"업로드 완료",key});
  }

  if(url.pathname.startsWith("/api/download/") && req.method==="GET"){
   const key=url.pathname.slice("/api/download/".length);
   if(!/^[0-9a-f-]{36}$/i.test(key))
    return json({error:"잘못된 파일 주소"},400);
   const obj=await env.FILES.get(key);
   if(!obj)return json({error:"파일 없음"},404);
   const name=obj.customMetadata?.originalName||"download.bin";
   return new Response(obj.body,{
    headers:{
     ...cors,
     "Content-Type":"application/octet-stream",
     "Content-Disposition":`attachment; filename="download.bin"; filename*=UTF-8''${encodeURIComponent(name)}`,
     "X-Content-Type-Options":"nosniff"
    }
   });
  }
  return json({error:"Not Found"},404);
 }
};
