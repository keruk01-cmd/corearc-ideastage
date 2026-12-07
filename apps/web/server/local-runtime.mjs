// Server-only local adapter. Never imported by the browser or hosted Worker bundle.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
export function readLocalKey(file){
 const bytes=fs.readFileSync(file);const text=bytes[0]===255&&bytes[1]===254?bytes.toString('utf16le'):bytes.toString('utf8');
 const keys=[...new Set(text.match(/sk-[A-Za-z0-9_-]{20,}/g)||[])];
 if(keys.length!==1)throw Error('키 파일에 API 비밀 키가 정확히 한 개 있어야 합니다. 로그인 ID·비밀번호는 사용하지 않습니다.');return keys[0];
}
export function localDatabase(file){fs.mkdirSync(path.dirname(file),{recursive:true});const db=new DatabaseSync(file);db.exec('CREATE TABLE IF NOT EXISTS ai_budget (id INTEGER PRIMARY KEY, used INTEGER NOT NULL DEFAULT 0, busy_until INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS ai_requests (id TEXT PRIMARY KEY,user_id TEXT NOT NULL,status TEXT NOT NULL,created_at INTEGER NOT NULL,model TEXT,input_tokens INTEGER,output_tokens INTEGER);');return {prepare(sql){const s=db.prepare(sql);return {bind(...values){return {async first(){return s.get(...values)||null;},async run(){return s.run(...values);}};},async run(){return s.run();}};},close:()=>db.close()};}
