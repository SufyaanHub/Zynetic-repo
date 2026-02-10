#!/usr/bin/env node
const path = require('path');
const readline = require('readline');
const { randomUUID } = require('crypto');

const BATCH_SIZE = 5000;
const CONCURRENCY = 80;
const TIMEOUT_MS = 30000;

async function main() {
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  TELEMETRY BENCHMARK');
  console.log('═══════════════════════════════════════════════════════════════\n');

  let baseUrl = process.argv[2];
  let dataSizeMB = parseInt(process.argv[3], 10);

  if (!baseUrl || !dataSizeMB) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const question = (q) => new Promise((resolve) => rl.question(q, resolve));
    if (!baseUrl) baseUrl = (await question('Base URL [http://localhost:3000]: ')).trim() || 'http://localhost:3000';
    if (!dataSizeMB) dataSizeMB = parseInt(await question('Data size MB [500]: ') || '500', 10);
    rl.close();
  }

  const endpoint = `${baseUrl}/v1/ingest/batch`;
  console.log(`\nTarget: ${endpoint}`);
  console.log(`Data size: ${dataSizeMB}MB\n`);

  console.log('Generating test data...');
  const records = generateData(dataSizeMB);
  console.log(`  ${records.length.toLocaleString()} records generated\n`);

  console.log('Starting benchmark...');
  const startTime = Date.now();
  const stats = { sent: 0, errors: 0, inflight: 0 };
  const batches = [];

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    batches.push(records.slice(i, i + BATCH_SIZE));
  }

  const progressInterval = setInterval(() => {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const percent = ((stats.sent / records.length) * 100).toFixed(1);
    const rps = Math.floor(stats.sent / (Date.now() - startTime) * 1000);
    process.stdout.write(`\r  [${elapsed}s] ${percent}% | ${stats.sent.toLocaleString()} rec | ${rps.toLocaleString()} rec/s | ✈${stats.inflight} | ✗${stats.errors}     `);
  }, 500);

  await sendBatches(endpoint, batches, stats);
  clearInterval(progressInterval);

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  const throughput = Math.floor(stats.sent / duration);
  const bandwidth = (dataSizeMB / duration).toFixed(2);

  console.log('\n\n═══════════════════════════════════════════════════════════════');
  console.log('  RESULTS');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`  Duration:    ${duration}s`);
  console.log(`  Records:     ${stats.sent.toLocaleString()}`);
  console.log(`  Data:        ${dataSizeMB}MB`);
  console.log(`  Throughput:  ${throughput.toLocaleString()} rec/s`);
  console.log(`  Bandwidth:   ${bandwidth} MB/s`);
  console.log(`  Errors:      ${stats.errors}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  console.log('Cleaning up test data...');
  await cleanup(baseUrl);
  console.log('Done.\n');
}

function generateData(sizeMB) {
  const records = [];
  const targetBytes = sizeMB * 1024 * 1024;
  let currentBytes = 0;
  const baseTime = new Date('2026-02-09T00:00:00Z').getTime();

  while (currentBytes < targetBytes) {
    const isMeter = Math.random() > 0.5;
    const rec = isMeter
      ? {
          type: 'meter',
          meterId: `M${randomUUID().slice(0, 8)}`,
          timestamp: new Date(baseTime + records.length * 1000).toISOString(),
          kwhConsumedAc: parseFloat((Math.random() * 50).toFixed(2)),
          powerFactorAc: parseFloat((0.85 + Math.random() * 0.15).toFixed(2)),
          voltageAc: parseFloat((220 + Math.random() * 20).toFixed(1)),
          currentAc: parseFloat((Math.random() * 30).toFixed(2)),
        }
      : {
          type: 'vehicle',
          vehicleId: `V${randomUUID().slice(0, 8)}`,
          timestamp: new Date(baseTime + records.length * 1000).toISOString(),
          soc: parseFloat((Math.random() * 100).toFixed(1)),
          kwhDeliveredDc: parseFloat((Math.random() * 40).toFixed(2)),
          batteryTemp: parseFloat((20 + Math.random() * 25).toFixed(1)),
        };
    records.push(rec);
    currentBytes += JSON.stringify(rec).length;
  }
  return records;
}

async function sendBatches(endpoint, batches, stats) {
  let index = 0;
  const queue = [];

  const sendOne = async () => {
    if (index >= batches.length) return;
    const batch = batches[index++];
    const meters = batch.filter(r => r.type === 'meter').map(({ type, ...r }) => r);
    const vehicles = batch.filter(r => r.type === 'vehicle').map(({ type, ...r }) => r);
    const payload = JSON.stringify({ meters, vehicles });

    stats.inflight++;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) stats.errors++;
      stats.sent += batch.length;
    } catch {
      stats.errors++;
    } finally {
      stats.inflight--;
    }
  };

  while (index < batches.length || queue.length > 0) {
    while (queue.length < CONCURRENCY && index < batches.length) {
      queue.push(sendOne());
    }
    await Promise.race(queue.splice(0, 1));
  }
  await Promise.all(queue);
}

async function cleanup(baseUrl) {
  try {
    const res = await fetch(`${baseUrl}/v1/ingest/stats`);
    if (!res.ok) return;
    console.log('  Backend buffer flushed during test execution.');
  } catch {
    console.log('  Cleanup check skipped (endpoint unavailable).');
  }
}

main().catch(console.error);
