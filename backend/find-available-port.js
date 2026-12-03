'use strict';

const net = require('node:net');

const first = Number(process.argv[2]) || 5000;
const last = Number(process.argv[3]) || 5020;

function isAvailable(port) {
  return new Promise(resolve => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, () => probe.close(error => resolve(!error)));
  });
}

(async () => {
  for (let port = first; port <= last; port += 1) {
    if (await isAvailable(port)) {
      process.stdout.write(`${port}\n`);
      return;
    }
  }
  process.exitCode = 1;
})();
