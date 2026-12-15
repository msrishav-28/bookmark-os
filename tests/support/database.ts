import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { readFileSync } from 'node:fs';

export const database=new PGlite({extensions:{vector}});
type Row=Record<string,unknown>;
type Query={text:string;args:unknown[];then:Promise<Row[]>['then']};
function query(strings:TemplateStringsArray,...values:unknown[]):Query {
  const text=strings.reduce((result,part,index)=>result+(index?`$${index}`:'')+part,'');
  return {text,args:values,then(resolve,reject){return database.query<Row>(text,values).then(result=>result.rows).then(resolve,reject);}};
}
query.query=function(text:string,args:unknown[]=[]):Query {
  return {text,args,then(resolve,reject){return database.query<Row>(text,args).then(result=>result.rows).then(resolve,reject);}};
};
query.transaction=async (queries:Query[])=>database.transaction(async tx=>{
  const results:Row[][]=[];
  for(const item of queries) results.push((await tx.query<Row>(item.text,item.args)).rows);
  return results;
});
export const sql=query;
export async function initializeDatabase() {await database.exec(readFileSync('schema.sql','utf8'));}
export async function resetDatabase() {
  // This is a disposable in-memory test database, never a configured service connection.
  await database.exec('TRUNCATE request_limits,ai_cache,jobs,embeddings,resources,tools,hackathons,roles,bookmarks,oauth_states,sessions,users RESTART IDENTITY');
}
