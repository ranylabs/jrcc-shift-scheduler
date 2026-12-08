import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentWritePayload, hasAvailabilityWrite } from '../src/services/scheduleWrite.js';
import { markScheduleDirty, clearScheduleDirty } from '../src/state/scheduleState.js';

test('ordinary queued/retried assignment saves preserve a newer automatic cloud import', () => {
  const dirtyToken=markScheduleDirty('2028-10'), current={schedule:{12:{a:'M'}},scheduleMeta:{},dayEvents:{},availabilityImport:{byDate:{}},dirtyToken};
  const write=assignmentWritePayload(current), cloud={availabilityImport:{byDate:{'2028-10-12':{a:['N']}}}};
  assert.equal('availabilityImport' in write,false);
  assert.deepEqual({...cloud,...write}.availabilityImport,cloud.availabilityImport);
  assert.deepEqual(write.schedule,current.schedule);clearScheduleDirty('2028-10',dirtyToken);
});
test('pending explicit import plus shift edit retains both write intentions in either order', () => {
  for(const scopes of [['availability','schedule'],['schedule','availability']]){
    const month='2028-11';let token;
    for(const scope of scopes)token=markScheduleDirty(month,scope);
    assert.ok(token.startsWith('schedule:'));assert.ok(hasAvailabilityWrite(token));
    const value={schedule:{1:{a:'N'}},scheduleMeta:{},dayEvents:{},availabilityImport:{byDate:{}},dirtyToken:token};
    assert.deepEqual(assignmentWritePayload(value).availabilityImport,value.availabilityImport);clearScheduleDirty(month,token);
  }
});
test('explicit history restore keeps both namespaces; availability-only imports keep their existing narrow path', () => {
  const month='2028-12';let token=markScheduleDirty(month,'all');assert.ok(hasAvailabilityWrite(token));clearScheduleDirty(month,token);
  token=markScheduleDirty(month,'availability');assert.ok(token.startsWith('availability:'));clearScheduleDirty(month,token);
});
