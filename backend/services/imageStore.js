import {Readable} from "node:stream";
import {GoogleAuth} from "google-auth-library";

/** Private files in Google Cloud Storage. Only the server can read them, so every picture passes our own access check. */
export function bucketStore(bucket,{token,fetcher=fetch}={}){
  const auth=token?null:new GoogleAuth({scopes:["https://www.googleapis.com/auth/devstorage.read_write"]});
  const call=async(path,options={})=>fetcher("https://storage.googleapis.com/"+path,{...options,signal:AbortSignal.timeout(30000),
    headers:{...options.headers,Authorization:"Bearer "+(token?await token():await auth.getAccessToken())}});
  const file=name=>"storage/v1/b/"+encodeURIComponent(bucket)+"/o/"+encodeURIComponent(name);
  return {
    async save(name,body,type){
      const r=await call("upload/storage/v1/b/"+encodeURIComponent(bucket)+"/o?uploadType=media&name="+encodeURIComponent(name),{method:"POST",headers:{"Content-Type":type},body});
      if(!r.ok)throw new Error("Image store answered "+r.status);
    },
    async read(name){
      const r=await call(file(name)+"?alt=media");
      if(r.status===404)return null;
      if(!r.ok)throw new Error("Image store answered "+r.status);
      return Readable.fromWeb(r.body);
    },
    async remove(name){
      const r=await call(file(name),{method:"DELETE"});
      if(!r.ok&&r.status!==404)throw new Error("Image store answered "+r.status);
    }
  };
}
