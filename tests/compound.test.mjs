import {test} from 'node:test';
import assert from 'node:assert/strict';
import math from '../js/compound-math.js';
const {project} = math;

const base = {initial:10000,monthly:500,years:30,frequency:12,rate:8,increase:0,inflation:3};
const last = opts => project({...base,...opts}).at(-1);
const near = (a,b) => assert.ok(Math.abs(a-b)<0.00001, a+' vs '+b);
test('month-end payments agree with annuity formula',()=>{
    const r=0.08/12, power=(1+r)**360;
    near(last().balance,10000*power+500*(power-1)/r);
    near(last().real,last().balance/1.03**30);
    assert.equal(last().paid,190000);
});
test('waiting five years starts the original plan later',()=>{
    near(project(base)[25].balance,548914.9569178441);
});
test('annual deposits step up after month twelve',()=>{
    near(last({years:2,rate:0,increase:10}).balance,22600);
});
test('lump sum for each frequency',()=>{
    for(const frequency of [1,2,4,12,365]) near(last({frequency,monthly:0}).balance,10000*(1+.08/frequency)**(30*frequency));
});
test('loss, zero and inflation',()=>{
    near(last({rate:-10,years:1,frequency:1,monthly:0}).gain,-1000);
    near(last({initial:0,monthly:0}).balance,0);
    near(last({frequency:1,rate:3,monthly:0}).real,10000);
});
test('reject invalid inputs',()=>{
    for(const opts of [{years:0},{years:1.5},{initial:-1},{rate:NaN},{monthly:Infinity},{frequency:3}]) assert.throws(()=>last(opts),RangeError);
});
test('default plan has 31 annual rows, including year zero',()=>{
    const rows = project(base);
    assert.equal(rows.length,31);
    assert.deepEqual(rows[0],{year:0,paid:10000,balance:10000,gain:0,real:10000});
    assert.equal(rows.at(-1).balance.toFixed(2),"854537.02");
});
test('all supported frequencies stay finite at extreme valid inputs',()=>{
    for(const frequency of [1,2,4,12,365]) {
        for(const rate of [-50,0,50]) {
            const row = last({initial:1e9,monthly:1e7,years:80,rate,frequency,increase:20,inflation:30});
            for(const key of ['balance','paid','gain','real']) assert.ok(Number.isFinite(row[key]));
            assert.ok(row.balance>=0);
            assert.ok(row.paid>0);
        }
    }
});
