import assert from 'node:assert/strict';
const base='http://127.0.0.1:43130';
for(const path of ['/','/portal','/student-dashboard','/admin-dashboard']){
  const response=await fetch(base+path);
  assert.equal(response.status,200);
  const html=await response.text();
  const bundle=html.match(/src="([^"]+\.js)"/)?.[1];
  assert.ok(bundle);
  const js=await(await fetch(base+bundle)).text();
  assert.match(js,/Local reviewer prototype only/);
  assert.doesNotMatch(js,/picsum\.photos|guest-token|Cloudinary\.uploader/);
}
assert.equal((await fetch(base+'/api/complaints/my')).status,401);
assert.equal((await fetch(base+'/api/does-not-exist')).status,404);
console.log('6 built preview HTTP smoke cases passed');
