import { thresholds, TARGET_RATE, RAMP_UP, HOLD, RAMP_DOWN } from '../config/config.js';
import { prepareTest } from '../helpers/setup.js';
import { shoppingFlow } from '../flows/shopping.js';

export const options = {
  scenarios: {
    open_model: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 400,
      stages: [
        { target: TARGET_RATE, duration: `${RAMP_UP}s` },
        { target: TARGET_RATE, duration: `${HOLD}s` },
        { target: 0, duration: `${RAMP_DOWN}s` },
      ],
    },
  },
  thresholds,
};

export function setup(){
  return prepareTest();
}

export default function (data){
  shoppingFlow(data);
}