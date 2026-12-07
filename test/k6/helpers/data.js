import { SharedArray } from 'k6/data';
import exec from 'k6/execution';

export const searchTerms = new SharedArray('searchTerms', () =>
  JSON.parse(open('../fixtures/search-terms.json'))
);

export function pick(list){
  return list[Math.floor(Math.random() * list.length)];
}

export function uniqueEmail(){
  const rnd = Math.floor(Math.random() * 100000);
  return `user_${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}_${rnd}@perf.local`;
}

export function safeJson(res){
  try {
    return res.json();
  } catch (e) {
    return {};
  }
}