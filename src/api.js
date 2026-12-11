export async function api(path, options={}) {
  const response=await fetch('/api/'+path,{credentials:'same-origin',headers:{'content-type':'application/json',...(options.headers||{})},...options});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.error||`요청 실패 (${response.status})`);
  return body;
}
