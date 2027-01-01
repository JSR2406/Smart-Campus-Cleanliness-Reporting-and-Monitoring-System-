import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Always isolated, fictional-only, no provider or disk upload.
process.env.DATABASE_URL='sqlite::memory:';
process.env.JWT_SECRET=randomBytes(48).toString('base64url');
const {createApp}=await import('../server/app.js');
const {sequelize}=await import('../server/config/database.js');
const {User,Complaint,Assignment,Proof}=await import('../server/models/index.js');
const {ISSUER,AUDIENCE}=await import('../server/middleware/auth.js');

let server:any,base:string;
const password='Synthetic-Reviewer-Passphrase!';
const tokens:Record<string,string>={}, ids:Record<string,number>={};
const post=(path:string,body:any,role?:string,method='POST')=>request(path,role,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
async function request(path:string,role?:string,options:RequestInit={}){
  return fetch(base+path,{...options,headers:{...(options.headers||{}),...(role?{Authorization:`Bearer ${tokens[role]}`}:{})}});
}
let aReport:number,bReport:number;
before(async()=>{
  await sequelize.sync();
  server=createApp().listen(0,'127.0.0.1');
  await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
  base=`http://127.0.0.1:${server.address().port}`;
  // Public registration for two fictional students. Operator roles seeded directly only in test DB.
  for(const name of ['studentA','studentB']){
    const r=await post('/api/auth/register',{name,email:`${name.toLowerCase()}@example.org`,password});
    assert.equal(r.status,201);const data=await r.json();assert.equal(data.user.role,'student');assert.ok(!('password' in data.user));tokens[name]=data.token;ids[name]=data.user.id;
  }
  for(const [name,role] of [['staffA','staff'],['staffB','staff'],['admin','admin']]){
    const user=await User.create({name,email:`${name.toLowerCase()}@example.org`,password:await bcrypt.hash(password,10),role});
    ids[name]=user.id;
    const r=await post('/api/auth/login',{email:`${name.toLowerCase()}@example.org`,password});
    assert.equal(r.status,200);tokens[name]=(await r.json()).token;
  }
});
after(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await sequelize.close()});

test('public registration cannot elevate role, invalid credentials denied',async()=>{
  assert.equal((await post('/api/auth/register',{name:'Example',email:'privilege@example.org',password,role:'admin'})).status,422);
  assert.equal((await post('/api/auth/register',{name:'Example',email:'short@example.org',password:'short'})).status,422);
  assert.equal((await post('/api/auth/login',{email:'studentA@example.org',password:'wrong'})).status,401);
});
test('token must be signed, unexpired and identify an actual account',async()=>{
  assert.equal((await request('/api/complaints/my')).status,401);
  for(const token of ['guest-token',jwt.sign({},process.env.JWT_SECRET!,{subject:'999999',expiresIn:'1m',issuer:ISSUER,audience:AUDIENCE}),
    jwt.sign({},process.env.JWT_SECRET!,{subject:String(ids.studentA),expiresIn:-5,issuer:ISSUER,audience:AUDIENCE}),
    jwt.sign({role:'admin'},process.env.JWT_SECRET!,{subject:String(ids.studentA),issuer:ISSUER,audience:AUDIENCE})]){
    assert.equal((await fetch(base+'/api/complaints/my',{headers:{Authorization:`Bearer ${token}`}})).status,401);
  }
  const me=await request('/api/auth/me','studentA');assert.equal(me.status,200);assert.equal((await me.json()).role,'student');
});
test('role boundaries and invalid complaint fields',async()=>{
  assert.equal((await request('/api/complaints/all','studentA')).status,403);
  assert.equal((await request('/api/complaints/analytics','staffA')).status,403);
  for(const input of [
    {description:'Example',location:'Example',user_id:ids.studentB},
    {description:'Example',location:'Example',status:'Completed'},
    {description:'',location:'Example'},
    {description:'x'.repeat(1001),location:'Example'},
    {description:'Example',location:'x'.repeat(161)},
    {description:'Example',location:'Example',image_url:'https://example.org/photo'}
  ]) assert.equal((await post('/api/complaints/create',input,'studentA')).status,422);
});
test('two fictional students create and read only own text reports',async()=>{
  for(const role of ['studentA','studentB']){
    const r=await post('/api/complaints/create',{description:`Synthetic issue ${role}`,location:'Example washroom'},role);
    assert.equal(r.status,201);const data=await r.json();assert.equal(data.status,'Pending');assert.equal(data.priority,'HIGH');assert.equal(data.image_url,null);assert.ok(!('user_id' in data));
    if(role==='studentA')aReport=data.id;else bReport=data.id;
  }
  const form=new FormData();form.append('description','Text-only fixture');form.append('location','__proto__');
  assert.equal((await request('/api/complaints/create','studentA',{method:'POST',body:form})).status,201);
  for(const [role,expected] of ([['studentA',2],['studentB',1]] as const)){
    const r=await request('/api/complaints/my',role);assert.equal(r.status,200);const rows=await r.json();assert.equal(rows.length,expected);
    assert.ok(rows.every((x:any)=>!x.description.includes(role==='studentA'?'studentB':'studentA')));
    assert.equal(r.headers.get('cache-control'),'no-store');
  }
  const admin=await (await request('/api/complaints/all','admin')).json();assert.equal(admin.length,3);
  assert.ok(admin.every((r:any)=>!r.User&&!r.image_url));
});
test('no upload bytes reach storage and no placeholder evidence',async()=>{
  const form=new FormData();form.append('description','Fictional photo attempt');form.append('location','Example');form.append('image',new Blob(['not-an-image'],{type:'image/png'}),'synthetic.png');
  assert.equal((await request('/api/complaints/create','studentA',{method:'POST',body:form})).status,422);
  assert.equal(await Complaint.count(),3);
  assert.equal(await Proof.count(),0);
  assert.equal((await request('/uploads/synthetic.png')).status,404);
});
test('assignment requires admin and target staff; duplicate or invalid transitions fail',async()=>{
  assert.equal((await post('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffA},'studentA')).status,403);
  assert.equal((await post('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.studentB},'admin')).status,422);
  assert.equal((await post('/api/complaints/status/'+aReport,{status:'Closed'},'admin','PATCH')).status,409);
  assert.equal((await post('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffA},'admin')).status,200);
  assert.equal((await post('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffB},'admin')).status,409);
  assert.equal(await Assignment.count(),1);
  assert.equal((await (await request('/api/complaints/staff-tasks','staffB')).json()).length,0);
  assert.equal((await (await request('/api/complaints/staff-tasks','staffA')).json())[0].id,aReport);
});
test('only assigned staff moves status and admin closes staff-reported completion',async()=>{
  assert.equal((await post('/api/complaints/status/'+aReport,{status:'In Progress'},'staffB','PATCH')).status,404);
  assert.equal((await post('/api/complaints/status/'+aReport,{status:'Completed'},'staffA','PATCH')).status,409);
  assert.equal((await post('/api/complaints/status/'+aReport,{status:'In Progress'},'staffA','PATCH')).status,200);
  assert.equal((await post('/api/complaints/upload-proof',{complaint_id:aReport},'staffB')).status,404);
  assert.equal((await post('/api/complaints/upload-proof',{complaint_id:aReport},'staffA')).status,503);
  const form=new FormData();form.append('complaint_id',String(aReport));form.append('image',new Blob(['fake'],{type:'image/jpeg'}),'fixture.jpg');
  assert.equal((await request('/api/complaints/upload-proof','staffA',{method:'POST',body:form})).status,422);
  assert.equal((await Complaint.findByPk(aReport))!.status,'In Progress');
  assert.equal(await Proof.count(),0);
  const emptyAnalytics=await (await request('/api/complaints/analytics','admin')).json();assert.equal(emptyAnalytics.avgSLA_hours,null);assert.equal(emptyAnalytics.avgRating,null);
  assert.equal((await post('/api/complaints/status/'+aReport,{status:'Completed'},'staffA','PATCH')).status,200);
  assert.equal((await post('/api/complaints/status/'+aReport,{status:'Closed'},'staffA','PATCH')).status,409);
  const close=await post('/api/complaints/status/'+aReport,{status:'Closed'},'admin','PATCH');assert.equal(close.status,200);
  assert.equal((await close.json()).completion_evidence,'not_independently_verified');
  assert.equal((await Complaint.findByPk(bReport))!.status,'Pending');
});
test('feedback owner-only, closed only, bounded and single submission',async()=>{
  assert.equal((await post('/api/complaints/feedback',{complaint_id:aReport,rating:5},'studentB')).status,404);
  assert.equal((await post('/api/complaints/feedback',{complaint_id:bReport,rating:5},'studentB')).status,404);
  assert.equal((await post('/api/complaints/feedback',{complaint_id:aReport,rating:6},'studentA')).status,422);
  assert.equal((await post('/api/complaints/feedback',{complaint_id:aReport,rating:4,comment:'x'.repeat(501)},'studentA')).status,422);
  assert.equal((await post('/api/complaints/feedback',{complaint_id:aReport,rating:4,comment:'Fictional feedback'},'studentA')).status,201);
  assert.equal((await post('/api/complaints/feedback',{complaint_id:aReport,rating:5},'studentA')).status,409);
  const analytics=await (await request('/api/complaints/analytics','admin')).json();assert.equal(analytics.completed,1);assert.equal(analytics.avgRating,4);assert.equal(analytics.totalFeedback,1);assert.equal(analytics.byLocation['__proto__'],1);
});
test('current database role wins over stale or forged token claim; deleted account denied',async()=>{
  const forged=jwt.sign({role:'admin'},process.env.JWT_SECRET!,{subject:String(ids.studentA),expiresIn:'1m',issuer:ISSUER,audience:AUDIENCE});
  assert.equal((await fetch(base+'/api/complaints/all',{headers:{Authorization:`Bearer ${forged}`}})).status,403);
  await User.update({role:'student'},{where:{id:ids.staffB}});
  assert.equal((await request('/api/complaints/staff-tasks','staffB')).status,403);
  await User.destroy({where:{id:ids.staffB}});
  assert.equal((await request('/api/auth/me','staffB')).status,401);
});
test('oversized JSON fails without echoing payload',async()=>{
  const r=await post('/api/complaints/create',{description:'private-marker'.repeat(2500),location:'Synthetic'},'studentA');
  assert.equal(r.status,413);assert.ok(!(await r.text()).includes('private-marker'));
});
