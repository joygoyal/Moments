import {PGlite} from '@electric-sql/pglite'
import {createAccounts,diaryBucket} from '../accounts.js'
import assert from 'node:assert/strict'
const db=new PGlite()
const run=async(q,p)=>(await db.query(q,p)).rows
const store=await createAccounts(run,fn=>db.transaction(tx=>fn(async(q,p)=>(await tx.query(q,p)).rows)),()=>db.close())
try{
 assert.deepEqual(await run('SELECT * FROM our_diary_accounts',[]),[])
 assert.throws(()=>diaryBucket({},'unscoped'),/Invalid diary identity/)
 const a=await store.register({username:'alice',name:'Alice',password:'12345678'})
 const b=await store.register({username:'bobby',name:'Bob',password:'98765432'})
 const c=await store.register({username:'carol',name:'Carol',password:'abcdefgh'})
 const token=await store.invite(a)
 await store.joinDiary(b,token)
 await assert.rejects(store.joinDiary(c,token),e=>e.status===410)
 await store.nameDiary(a,'Our story')
 assert.equal((await store.view(b)).diary.name,'Our story')
 assert.equal(await store.authenticate('alice','wrong'),null)
 assert.equal(await store.authenticate('alice','12345678'),a)
 const raw=await store.session(a)
 assert.equal((await store.user(raw)).id,a)
 await store.logout(raw)
 assert.equal(await store.user(raw),null)
 console.log('PASS: PostgreSQL accounts schema, credentials, invite, name, sessions, separate schema')
}finally{await store.close()}
