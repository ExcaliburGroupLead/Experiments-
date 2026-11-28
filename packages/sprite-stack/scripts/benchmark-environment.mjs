import os from 'node:os';

// Runtime facts are observations; optional operator notes are not verified facts.
export function collectBenchmarkEnvironment({host=os,env=process.env}={}) {
  return {
    detectedHost: {
      platform:host.platform(), release:host.release(), arch:host.arch(),
      cpuModel:host.cpus()[0]?.model ?? null,
      logicalCpus:host.cpus().length, memoryBytes:host.totalmem(),
    },
    harness: {browserEngine:'chromium',headless:true,cpuThrottleConfiguredByHarness:false},
    unknowns: {deploymentType:'unknown',physicalDevice:'unknown',gpuAcceleration:'unknown',externalCpuThrottling:'unknown',hostContention:'unknown'},
    operatorSupplied: {
      provenance:'Unverified operator-provided notes, not runtime detection',
      environment:env.BENCHMARK_ENVIRONMENT || null,
      device:env.BENCHMARK_DEVICE || null,
      throttling:env.BENCHMARK_THROTTLING || null,
    },
    coverage:'Desktop and mobile-size viewports in headless Chromium; does not establish physical mobile-device validation',
  };
}
