import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/early-access.mjs';

const valid = {formType:'early-access', fullName:'Example Founder', email:'founder@example.com', company:'Example Startup', website:'https://example.com', companyFax:''};
function response() {
  return {headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(data){this.data=data;return this;}};
}
async function request(body=valid, method='POST', contentType='application/json') {
  const res=response();
  await handler({body,method,headers:{'content-type':contentType}},res);
  return res;
}
process.env.AGM_REGISTRATION_URL='https://script.google.com/macros/s/test/exec';
process.env.REGISTRATION_SECRET='test-only-placeholder-not-a-credential';

test('successful acceptance forwards only approved fields and server secret',async()=>{
  globalThis.fetch=async (url,options)=>{
    assert.equal(url,process.env.AGM_REGISTRATION_URL);
    const data=JSON.parse(options.body);
    assert.equal(data.secret,process.env.REGISTRATION_SECRET);
    assert.equal(data.email,valid.email);
    assert.equal(data.formType,'early-access');
    assert.equal(data.companyFax,undefined);
    assert.equal(data.extra,undefined);
    return new Response(JSON.stringify({success:true}), {status:200});
  };
  const res=await request({...valid,secret:'attacker',extra:'ignored'});
  assert.equal(res.code,200);
  assert.deepEqual(res.data,{ok:true});
});
test('rejects invalid input without calling Apps Script',async()=>{
  globalThis.fetch=()=>{throw new Error('must not fetch')};
  for(const body of [{...valid,email:'invalid'}, {...valid,fullName:' '}, {...valid,company:'=1+1'}, {...valid,companyFax:'spam'}, {...valid,website:'javascript:alert(1)'}, {...valid,company:'<img>'}]){
    assert.equal((await request(body)).code,400);
  }
  assert.equal((await request(valid,'GET')).code,405);
  assert.equal((await request(valid,'POST','text/plain')).code,415);
});
test('application failure is not reported as success',async()=>{
  globalThis.fetch=async()=>new Response(JSON.stringify({success:false,error:'Duplicate or unauthorized'}),{status:200});
  const res=await request();
  assert.equal(res.code,502);
  assert.equal(res.data.ok,false);
});
test('network failure is not reported as success',async()=>{
  globalThis.fetch=async()=>{throw new Error('offline')};
  assert.equal((await request()).code,502);
});
test('missing secret fails closed',async()=>{
  const saved=process.env.REGISTRATION_SECRET;
  delete process.env.REGISTRATION_SECRET;
  assert.equal((await request()).code,503);
  process.env.REGISTRATION_SECRET=saved;
});
