import test from 'node:test';
import assert from 'node:assert/strict';
import {collectBenchmarkEnvironment} from '../scripts/benchmark-environment.mjs';
const host={platform:()=> 'darwin',release:()=> 'test-release',arch:()=> 'arm64',cpus:()=> [{model:'test-cpu'},{model:'test-cpu'}],totalmem:()=> 123456};
test('benchmark metadata detects host without asserting cloud, hardware or throttle state',()=>{
 const result=collectBenchmarkEnvironment({host,env:{}});
 assert.deepEqual(result.detectedHost,{platform:'darwin',release:'test-release',arch:'arm64',cpuModel:'test-cpu',logicalCpus:2,memoryBytes:123456});
 assert.equal(result.unknowns.physicalDevice,'unknown');assert.equal(result.unknowns.externalCpuThrottling,'unknown');assert.equal(result.unknowns.gpuAcceleration,'unknown');assert.equal(result.unknowns.deploymentType,'unknown');
 assert.equal(result.harness.cpuThrottleConfiguredByHarness,false);assert.equal(result.operatorSupplied.environment,null);
});
test('operator notes remain separate and do not override unknown or detected facts',()=>{
 const result=collectBenchmarkEnvironment({host,env:{BENCHMARK_ENVIRONMENT:'office',BENCHMARK_DEVICE:'laptop',BENCHMARK_THROTTLING:'battery saver'}});
 assert.equal(result.operatorSupplied.environment,'office');assert.equal(result.operatorSupplied.device,'laptop');assert.equal(result.operatorSupplied.throttling,'battery saver');assert.equal(result.unknowns.externalCpuThrottling,'unknown');assert.equal(result.detectedHost.platform,'darwin');
});
test('missing CPU metadata is explicit null',()=>{assert.equal(collectBenchmarkEnvironment({host:{...host,cpus:()=>[]},env:{}}).detectedHost.cpuModel,null)});
