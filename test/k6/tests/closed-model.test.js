import { thresholds, TARGET_VUS, RAMP_UP, HOLD, RAMP_DOWN } from '../config/config.js';
import { prepareTest } from '../helpers/setup.js';
import { shoppingFlow } from '../flows/shopping.js';

export const options = {
  scenarios: {
    closed_model: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: `${RAMP_UP}s`, target: TARGET_VUS },
        { duration: `${HOLD}s`, target: TARGET_VUS },
        { duration: `${RAMP_DOWN}s`, target: 0 },
      ],
      gracefulRampDown: '10s',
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