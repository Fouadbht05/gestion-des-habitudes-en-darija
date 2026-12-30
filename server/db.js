const{DatabaseSync}=require("node:sqlite"),fs=require("node:fs"),path=require("node:path");
module.exports=dir=>{
 if(dir!==":memory:")fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const db=new DatabaseSync(dir===":memory:"?dir:path.join(dir,"awaydi.db"));
 db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,pass TEXT NOT NULL,until INTEGER NOT NULL DEFAULT 0,premium_from INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS docs(user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,k TEXT NOT NULL,v TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(user,k));
 CREATE TABLE IF NOT EXISTS uses(id INTEGER PRIMARY KEY,user TEXT,kind TEXT NOT NULL,at INTEGER NOT NULL,paid INTEGER NOT NULL,counted INTEGER NOT NULL DEFAULT 1,usd REAL NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS uses_user ON uses(user,at);CREATE INDEX IF NOT EXISTS uses_at ON uses(at);
 CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY,user TEXT,plan TEXT NOT NULL,amount INTEGER NOT NULL,status TEXT NOT NULL,at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS codes(user TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,code TEXT NOT NULL,expires INTEGER NOT NULL,tries INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,sub TEXT NOT NULL,tz TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sent(endpoint TEXT NOT NULL,k TEXT NOT NULL,day TEXT NOT NULL,PRIMARY KEY(endpoint,k,day));`);
 const cache=new Map(),q=s=>{if(!cache.has(s))cache.set(s,db.prepare(s));return cache.get(s)};
 return{get:(s,...a)=>q(s).get(...a),all:(s,...a)=>q(s).all(...a),run:(s,...a)=>q(s).run(...a),
  tx(f){db.exec("BEGIN IMMEDIATE");try{const r=f();db.exec("COMMIT");return r}catch(e){db.exec("ROLLBACK");throw e}},close:()=>db.close()}};
