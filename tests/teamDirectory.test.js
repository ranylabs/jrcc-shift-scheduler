import test from 'node:test';
import assert from 'node:assert/strict';
import { createTeamStore } from '../src/services/teamStore.js';
import { teamIdentity, teamOrder, visibleTeam } from '../src/engine/teamDirectory.js';
import { createInitialState, scheduleReducer } from '../src/state/scheduleState.js';
import { generateSchedule } from '../src/engine/generator.js';
import { applyRosterToHistory } from '../src/state/historyState.js';

const people = [
  { id:'a',name:'אלפא',order:0,active:true,role:'אחראי',targetShifts:10,maxMorningShifts:10,maxNightShifts:10,email:'PRIVATE@example.test' },
  { id:'b',name:'ביתא',order:1,active:true,role:'מפעיל',targetShifts:10,maxMorningShifts:10,maxNightShifts:10 }
];
function setup({rejectProjection=false}={}) {
  let rows=new Map(people.map(person=>['employees/'+person.id,structuredClone(person)]));
  rows.set('schedules/2028-04',{schedule:{12:{a:'M',b:'N'}},scheduleMeta:{12:{a:'manual',b:'generated'}},dayEvents:{12:{label:'תרגיל'}}});
  rows.set('calendarProfiles/a',{email:'PRIVATE@example.test',role:'admin'});
  const snap=(key)=>({id:key.split('/').pop(),exists:()=>rows.has(key),data:()=>structuredClone(rows.get(key))});
  const snapshot=()=>({docs:[...rows.keys()].filter(key=>key.startsWith('employees/')).map(snap)});
  const watchers=new Set();
  const sdk={collection:(_,name)=>name,doc:(_,collection,id)=>collection+'/'+id,getDocs:async()=>snapshot(),onSnapshot:(_,callback)=>{watchers.add(callback);callback(snapshot());return()=>watchers.delete(callback);},runTransaction:async(_,work)=>{
    const staged=[];const result=await work({get:async key=>snap(key),set:(key,value)=>{if(rejectProjection&&key.startsWith('calendarDirectory/'))throw new Error('projection denied');staged.push([key,structuredClone(value)]);}});
    rows=new Map([...rows,...staged]);watchers.forEach(callback=>callback(snapshot()));return result;
  }};
  return {repo:createTeamStore({},sdk),get:key=>structuredClone(rows.get(key))};
}

test('editing source identity publishes only public fields atomically and preserves accounts and assignments',async()=>{
  const s=setup(),schedule=s.get('schedules/2028-04'),profile=s.get('calendarProfiles/a');
  await s.repo.save({id:'a',name:'שם מעודכן'});
  assert.deepEqual(s.get('calendarDirectory/a'),{id:'a',name:'שם מעודכן',order:0,active:true,removedAt:null});
  assert.equal(s.get('employees/a').email,'PRIVATE@example.test');assert.equal(s.get('employees/a').targetShifts,10);
  assert.deepEqual(s.get('schedules/2028-04'),schedule);assert.deepEqual(s.get('calendarProfiles/a'),profile);
});
test('projection failure rolls back the source edit instead of leaving unmatched roster data',async()=>{
  const s=setup({rejectProjection:true}),before=s.get('employees/a');
  await assert.rejects(()=>s.repo.save({id:'a',name:'unsaved'}),/denied/);assert.deepEqual(s.get('employees/a'),before);
});
test('deactivation and reactivation retain the identity, contacts and all schedule history',async()=>{
  const s=setup(),schedule=s.get('schedules/2028-04');
  await s.repo.save({id:'a',active:false});assert.equal(s.get('employees/a').active,false);assert.equal(s.get('calendarDirectory/a').active,false);
  await s.repo.save({id:'a',active:true});assert.equal(s.get('employees/a').active,true);assert.equal(s.get('employees/a').email,'PRIVATE@example.test');assert.deepEqual(s.get('schedules/2028-04'),schedule);
});
test('ordering swaps stable IDs in both records and live roster listeners receive the new order',async()=>{
  const s=setup(),seen=[];const stop=s.repo.subscribe(people=>seen.push(people.map(person=>person.id)));
  await s.repo.move('b',-1);assert.deepEqual((await s.repo.load()).map(person=>person.id),['b','a']);assert.equal(s.get('calendarDirectory/b').order,0);assert.equal(s.get('calendarDirectory/a').order,1);
  assert.deepEqual(seen.at(-1),['b','a']);stop();
});
test('new source employees receive a stable ID and order, without creating a calendar login',async()=>{
  const s=setup();await s.repo.save({id:'c',name:'חדש',role:'מפעיל',create:true});
  assert.equal(s.get('employees/c').order,2);assert.equal(s.get('calendarDirectory/c').active,true);assert.equal(s.get('calendarProfiles/c'),undefined);
  await assert.rejects(()=>s.repo.save({id:'c',name:'Duplicate',create:true}),/כבר קיים/);
});
test('roster refresh, adding and deactivating never mutate assignment or imported-availability references',()=>{
  const state={...createInitialState('2028-04'),employees:people,schedule:{12:{a:'M'}},scheduleMeta:{12:{a:'manual'}},availabilityImport:{byDate:{'2028-04-12':{a:['N']}}}};
  for(const action of [{type:'SET_EMPLOYEES',payload:[{...people[0],name:'Renamed',active:false},people[1]]},{type:'ADD_EMPLOYEE',payload:{id:'c',name:'New'}},{type:'DELETE_EMPLOYEE',payload:'a'}]){
    const next=scheduleReducer(state,action);assert.equal(next.schedule,state.schedule);assert.equal(next.scheduleMeta,state.scheduleMeta);assert.equal(next.availabilityImport,state.availabilityImport);
  }
});
test('inactive staff stay visible with historical reports or shifts; generator adds no new shifts for them',()=>{
  const inactive={...people[0],active:false};const state={...createInitialState('2028-04'),employees:[inactive,people[1]],schedule:{12:{a:'M'}},scheduleMeta:{12:{a:'manual'}}};
  assert.equal(visibleTeam([inactive],{},null).length,0);assert.equal(visibleTeam([inactive],state.schedule,null).length,1);
  assert.equal(visibleTeam([inactive],{}, {byDate:{'2028-04-13':{a:['N']}}}).length,1);
  const generated=generateSchedule(state);assert.equal(generated.schedule[12].a,'M');
  assert.equal(Object.values(generated.schedule).filter(day=>['M','N'].includes(day.a)).length,1);
});
test('public identity rejects invalid order/IDs and deterministic ordering does not mutate its input',()=>{
  assert.throws(()=>teamIdentity({...people[0],order:-1}));assert.throws(()=>teamIdentity({...people[0],id:'bad/path'}));
  const input=[people[1],people[0]];assert.deepEqual(teamOrder(input).map(person=>person.id),['a','b']);assert.equal(input[0].id,'b');
});

test('switching to stored months and undo/redo keep the current canonical roster while preserving old shifts',()=>{
  const old={...createInitialState('2028-03'),employees:people,schedule:{3:{a:'M'}},scheduleMeta:{3:{a:'manual'}}};
  const roster=[{...people[0],name:'שם עדכני',active:false,order:1},{...people[1],order:0}];
  const history=applyRosterToHistory({past:[old],present:old,future:[old]},roster,scheduleReducer);
  for(const entry of [...history.past,history.present,...history.future]){
    assert.deepEqual(entry.employees.map(person=>person.id),['b','a']);
    assert.equal(entry.employees[1].name,'שם עדכני');assert.equal(entry.employees[1].active,false);
    assert.equal(entry.schedule,old.schedule);assert.equal(entry.scheduleMeta,old.scheduleMeta);
  }
});
