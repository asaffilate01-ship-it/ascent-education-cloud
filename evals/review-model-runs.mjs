import {readFileSync} from 'node:fs';
import {compareModelRuns,benchmarkVersion} from './model-comparison.mjs';
try{
 const file=process.argv[2];if(!file||process.argv.length!==3)throw Error('Usage: node evals/review-model-runs.mjs <reviewed-synthetic-results.json>');
 const report=compareModelRuns(JSON.parse(readFileSync(file,'utf8')));
 console.log(JSON.stringify({suiteVersion:benchmarkVersion,notice:'Offline comparison; no deployment approval or automatic model routing.',models:report},null,2));
}catch(e){console.error(e instanceof Error?e.message:'Invalid benchmark report');process.exitCode=1;}
